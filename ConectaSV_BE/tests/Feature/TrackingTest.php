<?php

namespace Tests\Feature;

use App\Models\Application;
use App\Models\ApplicationState;
use App\Models\Career;
use App\Models\Company;
use App\Models\CompanyRole;
use App\Models\OfferType;
use App\Models\Sector;
use App\Models\Tag;
use App\Models\User;
use App\Models\UserRole;
use App\Support\CompanyPermission as P;
use Database\Seeders\CareerSeeder;
use Database\Seeders\CatalogSeeder;
use Database\Seeders\StudyAreaSeeder;
use Database\Seeders\TagCategorySeeder;
use Database\Seeders\TagSeeder;
use Database\Seeders\UniversitySeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

/**
 * Seguimiento, parte 1: tipo de seguimiento en las ofertas de servicio social, estado
 * "Finalizado" (ocupa cupo) y la pestaña Seguimiento de empresa y estudiante con sus permisos.
 */
class TrackingTest extends TestCase
{
    use RefreshDatabase;

    private Company $company;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([
            CatalogSeeder::class, UniversitySeeder::class, StudyAreaSeeder::class,
            TagCategorySeeder::class, TagSeeder::class, CareerSeeder::class,
        ]);
        Notification::fake();

        [$this->company, $this->owner] = $this->makeCompany('ACME');
    }

    // ── Ayudantes ────────────────────────────────────────────────

    private function makeUser(string $role, string $email, string $name = 'Persona'): User
    {
        return User::create([
            'role_id' => UserRole::where('name', $role)->firstOrFail()->id,
            'first_name' => $name, 'first_surname' => 'Prueba',
            'email' => $email, 'password' => 'secreto123',
        ]);
    }

    /** @return array{Company, User} */
    private function makeCompany(string $name): array
    {
        $company = Company::create(['sector_id' => Sector::first()->id, 'name' => $name, 'contact_number' => '22901234', 'status' => Company::APPROVED]);
        $user = $this->makeUser(UserRole::COMPANY, strtolower($name).'@empresa.sv', 'Dueño');
        $company->members()->create(['user_id' => $user->id, 'company_role_id' => CompanyRole::where('name', CompanyRole::OWNER)->firstOrFail()->id]);

        return [$company, $user];
    }

    private function member(string $email, array $permissions): User
    {
        $user = $this->makeUser(UserRole::COMPANY, $email);
        $this->company->members()->create([
            'user_id' => $user->id,
            'company_role_id' => CompanyRole::where('name', CompanyRole::MEMBER)->firstOrFail()->id,
            'team_role_id' => $this->company->teamRoles()->create(['name' => 'Rol '.$email, 'permissions' => P::normalize($permissions)])->id,
        ]);

        return $user;
    }

    private function as(User $user): self
    {
        $this->app['auth']->forgetGuards();

        return $this->withToken($user->createToken('api')->plainTextToken);
    }

    private function socialServiceData(array $overrides = []): array
    {
        return array_merge([
            'title' => 'Servicio social en la biblioteca',
            'description' => 'Apoyo en la digitalización del catálogo.',
            'offer_type_id' => OfferType::idOf(OfferType::SOCIAL_SERVICE),
            'modality' => 'remoto',
            'total_hours' => 300,
            'tracking_type' => 'time_log',
            'start_date' => today()->addMonth()->toDateString(),
            'end_date' => today()->addMonths(8)->toDateString(),
            'application_deadline' => today()->addWeeks(2)->toDateString(),
            'slots' => 2,
            'tags' => Tag::orderBy('id')->take(3)->pluck('id')->all(),
            'publish' => true,
        ], $overrides);
    }

    private function offer(array $overrides = [], ?User $owner = null): int
    {
        return $this->as($owner ?? $this->owner)->postJson('/api/company/offers', $this->socialServiceData($overrides))
            ->assertCreated()->json('data.id');
    }

    private function student(string $email = 'ana@ues.edu.sv'): User
    {
        $user = $this->makeUser(UserRole::STUDENT, $email, 'Ana');
        $career = Career::first();
        $user->studentProfile()->create([
            'university_id' => $career->university_id, 'career_id' => $career->id, 'student_code' => strtoupper(substr(md5($email), 0, 7)),
        ]);

        return $user;
    }

    /** Postula y la empresa lo selecciona. Devuelve el id de la postulación. */
    private function selected(User $student, int $offerId): int
    {
        $id = $this->as($student)->postJson('/api/student/applications', ['offer_id' => $offerId])->assertCreated()->json('data.id');
        $this->as($this->owner)->patchJson("/api/company/applications/{$id}/status", ['state' => 'selected'])->assertOk();

        return $id;
    }

    // ── Tipo de seguimiento en la oferta ─────────────────────────

    public function test_social_service_offer_requires_tracking_type(): void
    {
        $this->as($this->owner)->postJson('/api/company/offers', $this->socialServiceData(['tracking_type' => null]))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['tracking_type' => 'Elige cómo se dará seguimiento al servicio social.']);

        $this->as($this->owner)->postJson('/api/company/offers', $this->socialServiceData(['tracking_type' => 'otro']))
            ->assertJsonValidationErrors('tracking_type');

        $this->as($this->owner)->postJson('/api/company/offers', $this->socialServiceData(['tracking_type' => 'deliverables']))
            ->assertCreated()
            ->assertJsonPath('data.tracking_type', 'deliverables')
            ->assertJsonPath('data.tracking_locked', false);
    }

    public function test_other_offer_types_have_no_tracking_type(): void
    {
        $this->as($this->owner)->postJson('/api/company/offers', $this->socialServiceData([
            'offer_type_id' => OfferType::idOf(OfferType::INTERNSHIP),
            'tracking_type' => 'deliverables',
        ]))->assertCreated()->assertJsonPath('data.tracking_type', null);
    }

    public function test_tracking_type_is_locked_once_someone_is_selected(): void
    {
        $offerId = $this->offer();
        $data = $this->socialServiceData(['tracking_type' => 'deliverables', 'publish' => false]);

        // Sin seleccionados se puede cambiar.
        $this->as($this->owner)->putJson("/api/company/offers/{$offerId}", $data)
            ->assertOk()->assertJsonPath('data.tracking_type', 'deliverables');

        $this->selected($this->student(), $offerId);

        $this->as($this->owner)->putJson("/api/company/offers/{$offerId}", [...$data, 'tracking_type' => 'time_log'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['tracking_type' => 'Ya hay estudiantes seleccionados en esta oferta: el tipo de seguimiento no se puede cambiar.']);

        // Editar lo demás sí se puede (con el mismo tipo).
        $this->as($this->owner)->putJson("/api/company/offers/{$offerId}", [...$data, 'title' => 'Biblioteca digital'])
            ->assertOk()
            ->assertJsonPath('data.title', 'Biblioteca digital')
            ->assertJsonPath('data.tracking_locked', true);
    }

    public function test_finished_students_still_use_a_slot(): void
    {
        $offerId = $this->offer(['slots' => 2]);
        $ana = $this->student();
        $applicationId = $this->selected($ana, $offerId);
        Application::whereKey($applicationId)->update(['application_state_id' => ApplicationState::idOf(ApplicationState::FINISHED)]);

        $this->as($this->owner)->getJson("/api/company/offers/{$offerId}")
            ->assertJsonPath('data.remaining_slots', 1);

        $this->as($ana)->getJson('/api/student/applications')->assertJsonPath('data.0.state', 'finished');
        $this->as($ana)->getJson('/api/student/tracking')->assertJsonPath('data.0.state', 'finished');
    }

    // ── Pestaña Seguimiento de la empresa ────────────────────────

    public function test_company_lists_social_service_projects_including_drafts(): void
    {
        $published = $this->offer();
        $draft = $this->offer(['title' => 'Borrador SS', 'tracking_type' => 'deliverables', 'publish' => false]);
        $this->offer(['offer_type_id' => OfferType::idOf(OfferType::JOB), 'hours_per_week' => 40, 'title' => 'Empleo']);
        [, $otherOwner] = $this->makeCompany('Otra');
        $this->offer(['title' => 'De otra empresa'], $otherOwner);

        $this->selected($this->student(), $published);

        $response = $this->as($this->owner)->getJson('/api/company/tracking')->assertOk()->assertJsonCount(2, 'data');
        $projects = collect($response->json('data'))->keyBy('id');

        $this->assertSame('draft', $projects[$draft]['status']);
        $this->assertSame('deliverables', $projects[$draft]['tracking_type']);
        $this->assertSame(1, $projects[$published]['students_count']);
        $this->assertSame(0, $projects[$published]['finished_count']);
        $this->assertArrayNotHasKey('students', $projects[$published]);
    }

    public function test_company_sees_project_detail_with_selected_students(): void
    {
        $offerId = $this->offer(['slots' => 3]);
        $this->selected($this->student('ana@ues.edu.sv'), $offerId);
        // Una postulación sin decidir no es parte del seguimiento.
        $this->as($this->student('beto@ues.edu.sv'))->postJson('/api/student/applications', ['offer_id' => $offerId])->assertCreated();

        $this->as($this->owner)->getJson("/api/company/tracking/{$offerId}")
            ->assertOk()
            ->assertJsonCount(1, 'data.students')
            ->assertJsonPath('data.students.0.state', 'selected')
            ->assertJsonPath('data.students.0.email', 'ana@ues.edu.sv')
            ->assertJsonPath('data.total_hours', 300);
    }

    public function test_project_detail_only_for_own_social_service_offers(): void
    {
        $job = $this->offer(['offer_type_id' => OfferType::idOf(OfferType::JOB), 'hours_per_week' => 40]);
        [, $otherOwner] = $this->makeCompany('Otra');
        $foreign = $this->offer([], $otherOwner);

        $this->as($this->owner)->getJson("/api/company/tracking/{$job}")->assertNotFound();
        $this->as($this->owner)->getJson("/api/company/tracking/{$foreign}")->assertNotFound();
    }

    public function test_tracking_requires_view_permission(): void
    {
        $offerId = $this->offer();
        $without = $this->member('sin@empresa.sv', [P::APPLICATIONS_VIEW]);
        $viewer = $this->member('ver@empresa.sv', [P::TRACKING_VIEW]);

        $this->as($without)->getJson('/api/company/tracking')->assertForbidden();
        $this->as($without)->getJson("/api/company/tracking/{$offerId}")->assertForbidden();
        $this->as($viewer)->getJson('/api/company/tracking')->assertOk()->assertJsonCount(1, 'data');
    }

    public function test_tracking_permissions_require_view(): void
    {
        $this->assertSame(
            [P::TRACKING_VIEW, P::TRACKING_VALIDATE],
            P::normalize([P::TRACKING_VALIDATE]),
        );
    }

    // ── Pestaña Seguimiento del estudiante ───────────────────────

    public function test_student_sees_only_social_services_where_selected(): void
    {
        $ana = $this->student();
        $selectedIn = $this->offer(['title' => 'Biblioteca']);
        $pendingIn = $this->offer(['title' => 'Museo']);
        $job = $this->offer(['offer_type_id' => OfferType::idOf(OfferType::JOB), 'hours_per_week' => 40, 'title' => 'Empleo']);

        $this->selected($ana, $selectedIn);
        $this->selected($ana, $job);
        $this->as($ana)->postJson('/api/student/applications', ['offer_id' => $pendingIn])->assertCreated();

        $this->as($ana)->getJson('/api/student/tracking')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.state', 'selected')
            ->assertJsonPath('data.0.offer.title', 'Biblioteca')
            ->assertJsonPath('data.0.offer.tracking_type', 'time_log')
            ->assertJsonPath('data.0.offer.company.name', 'ACME');

        $this->as($this->owner)->getJson('/api/student/tracking')->assertForbidden();
    }
}
