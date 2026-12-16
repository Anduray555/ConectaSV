<?php

namespace Tests\Feature;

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
 * Calendario: eventos automáticos por rol (entrevistas, fecha límite, inicio y fin de ofertas), y
 * en la empresa solo los que permiten sus permisos.
 */
class CalendarTest extends TestCase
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

        $this->company = Company::create(['sector_id' => Sector::first()->id, 'name' => 'ACME', 'contact_number' => '22901234', 'status' => Company::APPROVED]);
        $this->owner = $this->makeUser(UserRole::COMPANY, 'dueno@acme.sv');
        $this->company->members()->create(['user_id' => $this->owner->id, 'company_role_id' => CompanyRole::where('name', CompanyRole::OWNER)->firstOrFail()->id]);
    }

    private function makeUser(string $role, string $email, string $name = 'Persona'): User
    {
        return User::create([
            'role_id' => UserRole::where('name', $role)->firstOrFail()->id,
            'first_name' => $name, 'first_surname' => 'Prueba',
            'email' => $email, 'password' => 'secreto123',
        ]);
    }

    private function as(User $user): self
    {
        $this->app['auth']->forgetGuards();

        return $this->withToken($user->createToken('api')->plainTextToken);
    }

    private function member(string $email, array $permissions): User
    {
        $user = $this->makeUser(UserRole::COMPANY, $email);
        $this->company->members()->create([
            'user_id' => $user->id,
            'company_role_id' => CompanyRole::where('name', CompanyRole::MEMBER)->firstOrFail()->id,
            'team_role_id' => $permissions === [] ? null : $this->company->teamRoles()->create(['name' => 'Rol '.$email, 'permissions' => P::normalize($permissions)])->id,
        ]);

        return $user;
    }

    /** Oferta publicada: límite en 10 días, inicio en 20 y fin en 60. */
    private function offer(): int
    {
        return $this->as($this->owner)->postJson('/api/company/offers', [
            'title' => 'Práctica de soporte',
            'description' => 'Apoyo al área de soporte técnico.',
            'offer_type_id' => OfferType::idOf(OfferType::INTERNSHIP),
            'modality' => 'remoto',
            'total_hours' => 480,
            'application_deadline' => today()->addDays(10)->toDateString(),
            'start_date' => today()->addDays(20)->toDateString(),
            'end_date' => today()->addDays(60)->toDateString(),
            'slots' => 2,
            'tags' => Tag::orderBy('id')->take(3)->pluck('id')->all(),
            'publish' => true,
        ])->assertCreated()->json('data.id');
    }

    private function student(): User
    {
        $user = $this->makeUser(UserRole::STUDENT, 'ana@ues.edu.sv', 'Ana');
        $career = Career::first();
        $user->studentProfile()->create(['university_id' => $career->university_id, 'career_id' => $career->id, 'student_code' => 'AA12345']);

        return $user;
    }

    /** Postulación de la estudiante con una entrevista en 3 días. */
    private function applicationWithInterview(User $student, int $offerId): int
    {
        $id = $this->as($student)->postJson('/api/student/applications', ['offer_id' => $offerId])->assertCreated()->json('data.id');
        $this->as($this->owner)->patchJson("/api/company/applications/{$id}/status", [
            'state' => 'interview', 'modality' => 'virtual', 'meeting_url' => 'https://meet.example.com/abc',
            'scheduled_at' => now()->addDays(3)->toIso8601String(),
        ])->assertOk();

        return $id;
    }

    private function range(int $days = 90): string
    {
        return '/api/calendar?from='.today()->toDateString().'&to='.today()->addDays($days)->toDateString();
    }

    private function types(User $user, int $days = 90): array
    {
        return collect($this->as($user)->getJson($this->range($days))->assertOk()->json('data'))->pluck('type')->sort()->values()->all();
    }

    public function test_requiere_sesion_y_un_rango_valido(): void
    {
        $this->getJson($this->range())->assertUnauthorized();

        $this->as($this->owner)->getJson('/api/calendar')->assertUnprocessable()->assertJsonValidationErrors(['from', 'to']);
        $this->as($this->owner)->getJson('/api/calendar?from=2026-12-10&to=2026-12-01')->assertUnprocessable()->assertJsonValidationErrors('to');
        $this->as($this->owner)->getJson('/api/calendar?from=2026-01-01&to=2027-12-31')->assertUnprocessable();
    }

    public function test_la_empresa_ve_entrevistas_y_fechas_de_sus_ofertas(): void
    {
        $this->applicationWithInterview($this->student(), $this->offer());

        $this->assertSame(['deadline', 'end', 'interview', 'start'], $this->types($this->owner));

        $interview = collect($this->as($this->owner)->getJson($this->range())->json('data'))->firstWhere('type', 'interview');
        $this->assertSame('Entrevista: Ana Prueba', $interview['title']);
        $this->assertNotNull($interview['at']);
    }

    public function test_solo_entra_lo_que_cae_en_el_rango(): void
    {
        $this->applicationWithInterview($this->student(), $this->offer());

        // En 15 días: la entrevista (3) y la fecha límite (10), no el inicio (20) ni el fin (60).
        $this->assertSame(['deadline', 'interview'], $this->types($this->owner, 15));
    }

    public function test_la_empresa_solo_ve_lo_que_permiten_sus_permisos(): void
    {
        $this->applicationWithInterview($this->student(), $this->offer());

        $this->assertSame(['interview'], $this->types($this->member('entrevistas@acme.sv', [P::INTERVIEWS_VIEW])));
        $this->assertSame(['deadline', 'end', 'start'], $this->types($this->member('ofertas@acme.sv', [P::OFFERS_VIEW])));
        $this->assertSame([], $this->types($this->member('sinrol@acme.sv', [])));
    }

    public function test_el_estudiante_ve_sus_entrevistas_y_la_fecha_limite_mientras_sigue_en_proceso(): void
    {
        $student = $this->student();
        $id = $this->applicationWithInterview($student, $this->offer());

        $this->assertSame(['deadline', 'interview'], $this->types($student));

        // Seleccionada: ya no le sirve la fecha límite, pero sí el inicio y el fin de la oferta.
        $this->as($this->owner)->patchJson("/api/company/interviews/applications/{$id}/status", ['state' => 'selected'])->assertOk();
        $this->assertSame(['end', 'interview', 'start'], $this->types($student));
    }

    public function test_las_entrevistas_canceladas_no_salen(): void
    {
        $student = $this->student();
        $id = $this->applicationWithInterview($student, $this->offer());
        $interviewId = $this->as($this->owner)->getJson("/api/company/interviews/applications/{$id}")->json('data.interviews.0.id');
        $this->as($this->owner)->patchJson("/api/company/interviews/{$interviewId}/cancel", ['reason' => 'Sin disponibilidad'])->assertOk();

        $this->assertNotContains('interview', $this->types($student));
        $this->assertNotContains('interview', $this->types($this->owner));
    }

    public function test_el_admin_ve_las_ofertas_publicadas_de_la_plataforma(): void
    {
        $this->offer();
        $admin = $this->makeUser(UserRole::ADMIN, 'admin@conectasv.sv');

        $events = collect($this->as($admin)->getJson($this->range())->assertOk()->json('data'));
        $this->assertSame(['deadline', 'start'], $events->pluck('type')->sort()->values()->all());
        $this->assertSame('ACME', $events->first()['meta']);
    }
}
