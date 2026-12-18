<?php

namespace Tests\Feature;

use App\Models\Career;
use App\Models\Company;
use App\Models\CompanyRole;
use App\Models\Offer;
use App\Models\OfferStatus;
use App\Models\OfferType;
use App\Models\Sector;
use App\Models\Tag;
use App\Models\User;
use App\Models\UserRole;
use Database\Seeders\CareerSeeder;
use Database\Seeders\CatalogSeeder;
use Database\Seeders\StudyAreaSeeder;
use Database\Seeders\TagCategorySeeder;
use Database\Seeders\TagSeeder;
use Database\Seeders\UniversitySeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use App\Support\CompanyPermission;
use Tests\TestCase;

/** Ofertas: la empresa las crea y publica; el estudiante las ve en Explorar con su compatibilidad. */
class OfferTest extends TestCase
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

        [$this->company, $this->owner] = $this->makeCompany('ACME', Company::APPROVED);
    }

    private function makeUser(string $role, string $email): User
    {
        return User::create([
            'role_id' => UserRole::where('name', $role)->firstOrFail()->id,
            'first_name' => 'Persona', 'first_surname' => 'Prueba',
            'email' => $email, 'password' => 'secreto123',
        ]);
    }

    /** @return array{Company, User} */
    private function makeCompany(string $name, string $status, string $role = CompanyRole::OWNER): array
    {
        $company = Company::create(['sector_id' => Sector::first()->id, 'name' => $name, 'contact_number' => '22901234', 'status' => $status]);
        $user = $this->makeUser(UserRole::COMPANY, strtolower($name).'@empresa.sv');
        $company->members()->create(['user_id' => $user->id, 'company_role_id' => CompanyRole::where('name', $role)->firstOrFail()->id]);

        return [$company, $user];
    }

    private function as(User $user): self
    {
        // Sanctum recuerda al usuario entre peticiones del mismo test; se olvida para cambiar de usuario.
        $this->app['auth']->forgetGuards();

        return $this->withToken($user->createToken('api')->plainTextToken);
    }

    private function payload(array $overrides = []): array
    {
        return array_merge([
            'title' => 'Desarrollador Junior',
            'description' => 'Apoyo en el desarrollo de aplicaciones web.',
            'offer_type_id' => OfferType::idOf(OfferType::JOB),
            'modality' => 'hibrido',
            'department' => 'San Salvador',
            'municipality' => 'San Salvador Centro',
            'salary' => 650,
            'hours_per_week' => 40,
            'start_date' => today()->addMonth()->toDateString(),
            'application_deadline' => today()->addWeeks(2)->toDateString(),
            'slots' => 2,
            'tags' => Tag::orderBy('id')->take(4)->pluck('id')->all(),
        ], $overrides);
    }

    private function student(array $tagIds = [], array $interestNames = [], string $email = 'ana@ues.edu.sv'): User
    {
        $user = $this->makeUser(UserRole::STUDENT, $email);
        $career = Career::first();
        $profile = $user->studentProfile()->create([
            'university_id' => $career->university_id, 'career_id' => $career->id, 'student_code' => strtoupper(substr(md5($email), 0, 7)),
        ]);
        $profile->tags()->sync($tagIds);
        $profile->interests()->sync(array_map(fn ($n) => OfferType::idOf($n), $interestNames));

        return $user;
    }

    // ── Empresa ──────────────────────────────────────────────────

    public function test_creates_a_draft_by_default_and_saves_who_created_it(): void
    {
        $this->as($this->owner)->postJson('/api/company/offers', $this->payload())
            ->assertCreated()
            ->assertJsonPath('data.status', 'draft')
            ->assertJsonPath('data.created_by', 'Persona Prueba')
            ->assertJsonPath('data.tags.0.id', Tag::orderBy('id')->first()->id);
    }

    public function test_publish_requires_an_approved_company_but_drafts_are_allowed(): void
    {
        [, $pendingOwner] = $this->makeCompany('Pendiente', Company::PENDING);

        $this->as($pendingOwner)->postJson('/api/company/offers', $this->payload(['publish' => true]))
            ->assertForbidden();

        $id = $this->as($pendingOwner)->postJson('/api/company/offers', $this->payload())
            ->assertCreated()
            ->json('data.id');

        $this->as($pendingOwner)->patchJson("/api/company/offers/{$id}/status", ['action' => 'publish'])
            ->assertForbidden();
    }

    public function test_rules_depend_on_the_offer_type(): void
    {
        // Empleo sin horas por semana.
        $this->as($this->owner)->postJson('/api/company/offers', $this->payload(['hours_per_week' => null]))
            ->assertUnprocessable()->assertJsonValidationErrors(['hours_per_week']);

        // Práctica: total de horas y fecha de fin obligatorios.
        $this->as($this->owner)->postJson('/api/company/offers', $this->payload(['offer_type_id' => OfferType::idOf(OfferType::INTERNSHIP)]))
            ->assertUnprocessable()->assertJsonValidationErrors(['total_hours', 'end_date']);

        // Servicio social: el salario se ignora y el tipo de seguimiento es obligatorio.
        $social = [
            'offer_type_id' => OfferType::idOf(OfferType::SOCIAL_SERVICE),
            'total_hours' => 500,
            'end_date' => today()->addMonths(7)->toDateString(),
            'salary' => 300,
        ];
        $this->as($this->owner)->postJson('/api/company/offers', $this->payload($social))
            ->assertUnprocessable()->assertJsonValidationErrors(['tracking_type']);
        $this->as($this->owner)->postJson('/api/company/offers', $this->payload([...$social, 'tracking_type' => 'time_log']))
            ->assertCreated()->assertJsonPath('data.salary', null)->assertJsonPath('data.total_hours', 500);

        // Remoto: sin ubicación. Presencial: departamento obligatorio.
        $this->as($this->owner)->postJson('/api/company/offers', $this->payload(['modality' => 'remoto']))
            ->assertCreated()->assertJsonPath('data.department', null)->assertJsonPath('data.municipality', null);
        $this->as($this->owner)->postJson('/api/company/offers', $this->payload(['modality' => 'presencial', 'department' => null]))
            ->assertUnprocessable()->assertJsonValidationErrors(['department']);
    }

    public function test_validates_dates_slots_and_tags(): void
    {
        $this->as($this->owner)->postJson('/api/company/offers', $this->payload([
            'application_deadline' => today()->subDay()->toDateString(),
            'slots' => 0,
            'tags' => [],
        ]))->assertUnprocessable()->assertJsonValidationErrors(['application_deadline', 'slots', 'tags']);

        // La fecha límite no puede ser después del inicio.
        $this->as($this->owner)->postJson('/api/company/offers', $this->payload([
            'application_deadline' => today()->addMonths(2)->toDateString(),
        ]))->assertUnprocessable()->assertJsonValidationErrors(['application_deadline']);
    }

    public function test_dates_must_be_well_formed_and_within_a_reasonable_horizon(): void
    {
        // Inicio a más de un año.
        $this->as($this->owner)->postJson('/api/company/offers', $this->payload([
            'start_date' => today()->addYear()->addDay()->toDateString(),
        ]))->assertUnprocessable()->assertJsonValidationErrors(['start_date']);

        // Periodo de más de 3 años.
        $this->as($this->owner)->postJson('/api/company/offers', $this->payload([
            'end_date' => today()->addMonth()->addYears(3)->addDay()->toDateString(),
        ]))->assertUnprocessable()->assertJsonValidationErrors(['end_date']);

        // Año de 5 cifras (error de dedo).
        $this->as($this->owner)->postJson('/api/company/offers', $this->payload([
            'end_date' => '20271-01-01',
        ]))->assertUnprocessable()->assertJsonValidationErrors(['end_date']);

        $this->as($this->owner)->postJson('/api/company/offers', $this->payload([
            'end_date' => today()->addMonth()->addYears(3)->toDateString(),
        ]))->assertCreated();
    }

    public function test_a_finished_call_cannot_be_edited_or_reopened(): void
    {
        $id = $this->as($this->owner)->postJson('/api/company/offers', $this->payload(['publish' => true]))->json('data.id');
        $this->as($this->owner)->patchJson("/api/company/offers/{$id}/status", ['action' => 'close'])->assertOk();

        // Cerrada pero sin vencer: es la misma convocatoria, se edita y se reabre.
        $this->as($this->owner)->putJson("/api/company/offers/{$id}", $this->payload(['slots' => 3]))->assertOk();

        // Vencida: la convocatoria terminó; se duplica en vez de editarla o reabrirla.
        Offer::whereKey($id)->update(['application_deadline' => today()->subDay()]);
        $this->as($this->owner)->putJson("/api/company/offers/{$id}", $this->payload())->assertStatus(409);
        $this->as($this->owner)->patchJson("/api/company/offers/{$id}/status", ['action' => 'reopen'])
            ->assertUnprocessable()->assertJsonPath('message', fn ($m) => str_contains($m, 'Duplícala'));
    }

    public function test_lifecycle_publish_close_reopen_and_delete_only_drafts(): void
    {
        $id = $this->as($this->owner)->postJson('/api/company/offers', $this->payload())->json('data.id');

        $this->as($this->owner)->patchJson("/api/company/offers/{$id}/status", ['action' => 'close'])->assertStatus(409);
        $this->as($this->owner)->patchJson("/api/company/offers/{$id}/status", ['action' => 'publish'])
            ->assertOk()->assertJsonPath('data.status', 'published');
        $this->as($this->owner)->deleteJson("/api/company/offers/{$id}")->assertStatus(409);
        $this->as($this->owner)->patchJson("/api/company/offers/{$id}/status", ['action' => 'close'])
            ->assertOk()->assertJsonPath('data.status', 'closed');
        $this->as($this->owner)->patchJson("/api/company/offers/{$id}/status", ['action' => 'reopen'])
            ->assertOk()->assertJsonPath('data.status', 'published');

        $draft = $this->as($this->owner)->postJson('/api/company/offers', $this->payload())->json('data.id');
        $this->as($this->owner)->deleteJson("/api/company/offers/{$draft}")->assertNoContent();
    }

    public function test_recruiters_manage_their_company_offers_and_other_companies_get_404(): void
    {
        $recruiter = $this->makeUser(UserRole::COMPANY, 'rh@acme.sv');
        $this->company->members()->create([
            'user_id' => $recruiter->id,
            'company_role_id' => CompanyRole::where('name', CompanyRole::MEMBER)->first()->id,
            'team_role_id' => $this->company->teamRoles()->create(['name' => 'RH', 'permissions' => [CompanyPermission::OFFERS_VIEW, CompanyPermission::OFFERS_DRAFT]])->id,
        ]);

        $id = $this->as($this->owner)->postJson('/api/company/offers', $this->payload())->json('data.id');

        $this->as($recruiter)->putJson("/api/company/offers/{$id}", $this->payload(['title' => 'Editada por RH']))
            ->assertOk()->assertJsonPath('data.title', 'Editada por RH');

        [, $otherOwner] = $this->makeCompany('Otra', Company::APPROVED);
        $this->as($otherOwner)->getJson("/api/company/offers/{$id}")->assertNotFound();
        $this->as($otherOwner)->getJson('/api/company/offers')->assertOk()->assertJsonCount(0, 'data');
    }

    public function test_expired_offers_are_closed(): void
    {
        $id = $this->as($this->owner)->postJson('/api/company/offers', $this->payload(['publish' => true]))->json('data.id');
        Offer::whereKey($id)->update(['application_deadline' => today()->subDay()]);

        $this->artisan('offers:close-expired')->assertSuccessful();

        $this->assertTrue(Offer::find($id)->hasStatus(OfferStatus::CLOSED));
        $this->as($this->owner)->patchJson("/api/company/offers/{$id}/status", ['action' => 'reopen'])->assertUnprocessable();
    }

    // ── Estudiante ───────────────────────────────────────────────

    public function test_students_see_published_offers_sorted_by_interest_and_match(): void
    {
        $tags = Tag::orderBy('id')->take(4)->pluck('id')->all();
        $student = $this->student([$tags[0], $tags[1], $tags[2]], [OfferType::INTERNSHIP]);

        $internship = [
            'offer_type_id' => OfferType::idOf(OfferType::INTERNSHIP),
            'total_hours' => 480,
            'end_date' => today()->addMonths(5)->toDateString(),
        ];

        $this->as($this->owner)->postJson('/api/company/offers', $this->payload(['title' => 'Empleo 75%', 'publish' => true]));
        $this->as($this->owner)->postJson('/api/company/offers', $this->payload([...$internship, 'title' => 'Práctica 25%', 'tags' => [$tags[0], $tags[3], Tag::orderByDesc('id')->first()->id, Tag::orderByDesc('id')->skip(1)->first()->id], 'publish' => true]));
        $this->as($this->owner)->postJson('/api/company/offers', $this->payload([...$internship, 'title' => 'Práctica 100%', 'tags' => [$tags[0]], 'publish' => true]));
        $this->as($this->owner)->postJson('/api/company/offers', $this->payload(['title' => 'Borrador']));

        [, $pendingOwner] = $this->makeCompany('Pendiente', Company::PENDING);
        $hidden = $this->as($pendingOwner)->postJson('/api/company/offers', $this->payload(['title' => 'De empresa pendiente']))->json('data.id');
        Offer::whereKey($hidden)->update(['offer_status_id' => OfferStatus::idOf(OfferStatus::PUBLISHED)]);

        $this->as($student)->getJson('/api/student/offers')
            ->assertOk()
            ->assertJsonCount(3, 'data')
            ->assertJsonPath('data.0.title', 'Práctica 100%')
            ->assertJsonPath('data.0.match', 100)
            ->assertJsonPath('data.0.interested', true)
            ->assertJsonPath('data.1.title', 'Práctica 25%')
            ->assertJsonPath('data.2.title', 'Empleo 75%')
            ->assertJsonPath('data.2.match', 75)
            ->assertJsonPath('data.2.company.name', 'ACME');
    }

    public function test_only_students_use_the_student_endpoint(): void
    {
        $this->as($this->owner)->getJson('/api/student/offers')->assertForbidden();
    }

    public function test_tags_used_by_offers_cannot_be_deleted(): void
    {
        $this->as($this->owner)->postJson('/api/company/offers', $this->payload());
        $admin = $this->makeUser(UserRole::ADMIN, 'admin@conectasv.sv');

        $this->as($admin)->deleteJson('/api/admin/catalogs/tags/'.Tag::orderBy('id')->first()->id)->assertStatus(409);
    }

    // ── KPIs del dashboard de la empresa ─────────────────────────

    public function test_company_summary_counts_offers_slots_and_compatible_students(): void
    {
        $tags = Tag::orderBy('id')->take(4)->pluck('id')->all();
        $this->as($this->owner)->postJson('/api/company/offers', $this->payload(['publish' => true, 'slots' => 3]));
        $this->as($this->owner)->postJson('/api/company/offers', $this->payload(['title' => 'Cierra pronto', 'tags' => [$tags[3]], 'application_deadline' => today()->addDays(3)->toDateString(), 'publish' => true]));
        $this->as($this->owner)->postJson('/api/company/offers', $this->payload(['title' => 'Borrador']));

        $this->student([$tags[0], $tags[1]], [], 'a@ues.edu.sv');             // 50 % de la primera: compatible
        $this->student([$tags[0]], [], 'b@ues.edu.sv');                       // 25 %: no
        $this->student($tags, [], 'c@ues.edu.sv')->update(['is_active' => false]); // inactivo: no cuenta

        $this->as($this->owner)->getJson('/api/company/summary')
            ->assertOk()
            ->assertJsonPath('data.offers.published', 2)
            ->assertJsonPath('data.offers.draft', 1)
            ->assertJsonPath('data.open_slots', 5)
            ->assertJsonPath('data.closing_soon', 1)
            ->assertJsonPath('data.compatible_students', 1)
            ->assertJsonPath('data.top_offers.0.title', 'Desarrollador Junior')
            ->assertJsonPath('data.top_offers.0.compatible_students', 1)
            ->assertJsonPath('data.top_offers.1.compatible_students', 0);

        // Otra empresa no ve las ofertas de ACME en su resumen.
        [, $otherOwner] = $this->makeCompany('Otra', Company::APPROVED);
        $this->as($otherOwner)->getJson('/api/company/summary')->assertOk()->assertJsonPath('data.offers.published', 0);
    }
}
