<?php

namespace Tests\Feature;

use App\Models\Career;
use App\Models\Company;
use App\Models\CompanyRole;
use App\Models\Offer;
use App\Models\OfferType;
use App\Models\Sector;
use App\Models\Tag;
use App\Models\TimeLog;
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
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/**
 * Seguimiento, parte 2: bitácora del servicio social. Registros del estudiante (borrador), envío
 * del mes, validar uno a uno o todo el mes, devolver con comentario, reporte PDF y Finalizado.
 */
class TimeLogTest extends TestCase
{
    use RefreshDatabase;

    private Company $company;

    private User $owner;

    private User $ana;

    private int $offerId;

    private int $applicationId;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([
            CatalogSeeder::class, UniversitySeeder::class, StudyAreaSeeder::class,
            TagCategorySeeder::class, TagSeeder::class, CareerSeeder::class,
        ]);
        Notification::fake();
        Storage::fake('local');

        [$this->company, $this->owner] = $this->makeCompany('ACME');
        $this->ana = $this->student('ana@ues.edu.sv');
        $this->offerId = $this->offer();
        $this->applicationId = $this->selected($this->ana, $this->offerId);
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

    /**
     * Oferta de SS con bitácora. Se crea con fechas futuras (lo exige el formulario) y después se
     * mueve el inicio a hace dos meses para poder registrar horas en el pasado.
     */
    private function offer(array $overrides = [], ?User $owner = null): int
    {
        $id = $this->as($owner ?? $this->owner)->postJson('/api/company/offers', array_merge([
            'title' => 'Servicio social en la biblioteca',
            'description' => 'Apoyo en la digitalización del catálogo.',
            'offer_type_id' => OfferType::idOf(OfferType::SOCIAL_SERVICE),
            'modality' => 'remoto',
            'total_hours' => 10,
            'tracking_type' => 'time_log',
            'start_date' => today()->addMonth()->toDateString(),
            'end_date' => today()->addMonths(8)->toDateString(),
            'application_deadline' => today()->addWeeks(2)->toDateString(),
            'slots' => 3,
            'tags' => Tag::orderBy('id')->take(3)->pluck('id')->all(),
            'publish' => true,
        ], $overrides))->assertCreated()->json('data.id');

        Offer::whereKey($id)->update(['start_date' => today()->subMonths(2)->startOfMonth()->toDateString()]);

        return $id;
    }

    private function student(string $email): User
    {
        $user = $this->makeUser(UserRole::STUDENT, $email, 'Ana');
        $career = Career::first();
        $user->studentProfile()->create([
            'university_id' => $career->university_id, 'career_id' => $career->id, 'student_code' => strtoupper(substr(md5($email), 0, 7)),
        ]);

        return $user;
    }

    private function selected(User $student, int $offerId): int
    {
        $id = $this->as($student)->postJson('/api/student/applications', ['offer_id' => $offerId])->assertCreated()->json('data.id');
        $this->as($this->owner)->patchJson("/api/company/applications/{$id}/status", ['state' => 'selected'])->assertOk();

        return $id;
    }

    private function log(array $data = [], ?int $applicationId = null): TestResponse
    {
        return $this->as($this->ana)->post('/api/student/tracking/'.($applicationId ?? $this->applicationId).'/time-logs', array_merge([
            'work_date' => today()->subDay()->toDateString(),
            'hours' => 4,
            'activity' => 'Digitalicé 40 fichas del catálogo.',
        ], $data), ['Accept' => 'application/json']);
    }

    private function month(?string $date = null): string
    {
        return substr($date ?? today()->subDay()->toDateString(), 0, 7);
    }

    // ── Registros del estudiante ────────────────────────────────

    public function test_student_logs_an_activity_with_evidence_as_draft(): void
    {
        $this->log([
            'evidence' => UploadedFile::fake()->create('fichas.pdf', 200, 'application/pdf'),
            'evidence_link' => 'https://drive.example.com/fichas',
            'hours' => 2.5,
        ])
            ->assertCreated()
            ->assertJsonPath('data.status', 'draft')
            ->assertJsonPath('data.hours', 2.5)
            ->assertJsonPath('data.has_file', true)
            ->assertJsonPath('data.evidence_name', 'fichas.pdf');

        $log = TimeLog::first();
        Storage::disk('local')->assertExists($log->evidence_path);

        $this->as($this->ana)->getJson("/api/student/tracking/{$this->applicationId}")
            ->assertOk()
            ->assertJsonPath('data.can_log', true)
            ->assertJsonPath('data.summary.draft_hours', 2.5)
            ->assertJsonPath('data.summary.validated_hours', 0)
            ->assertJsonPath('data.months.0.month', $this->month())
            ->assertJsonPath('data.months.0.can_submit', true);

        $this->as($this->ana)->get("/api/student/time-logs/{$log->id}/evidence")->assertOk()->assertDownload('fichas.pdf');
    }

    public function test_log_rules_on_date_hours_and_evidence(): void
    {
        $start = Offer::find($this->offerId)->start_date;

        $end = Offer::find($this->offerId)->end_date;
        // Fechas futuras dentro del período se permiten (de momento); fuera del período no.
        $this->log(['work_date' => today()->addDay()->toDateString(), 'hours' => 1])->assertCreated();
        $this->log(['work_date' => $end->copy()->addDay()->toDateString()])
            ->assertJsonValidationErrors(['work_date' => 'La fecha no puede ser posterior al fin del servicio social ('.$end->format('d/m/Y').').']);
        $this->log(['work_date' => $start->copy()->subDay()->toDateString()])
            ->assertJsonValidationErrors(['work_date' => 'La fecha no puede ser anterior al inicio del servicio social ('.$start->format('d/m/Y').').']);
        $this->log(['hours' => 1.25])->assertJsonValidationErrors(['hours' => 'Las horas van en medios puntos (1, 1.5, 2...).']);
        $this->log(['hours' => 0])->assertJsonValidationErrors('hours');
        $this->log(['evidence' => UploadedFile::fake()->create('virus.exe', 10)])->assertJsonValidationErrors('evidence');
        $this->log(['evidence' => UploadedFile::fake()->create('grande.pdf', 6000, 'application/pdf')])->assertJsonValidationErrors('evidence');
        $this->log(['evidence_link' => 'ftp://algo'])->assertJsonValidationErrors('evidence_link');
        $this->log(['activity' => '   '])->assertJsonValidationErrors('activity');
    }

    public function test_only_one_record_per_date(): void
    {
        $day = today()->subDay();
        $message = 'Ya tienes un registro con fecha '.$day->format('d/m/Y').': elige otro día.';
        $first = $this->log(['hours' => 2])->assertCreated()->json('data.id');
        $this->log(['hours' => 1])->assertJsonValidationErrors(['work_date' => $message]);

        $second = $this->log(['work_date' => today()->subDays(2)->toDateString()])->assertCreated()->json('data.id');
        $edit = fn (int $id, string $date) => $this->as($this->ana)->post("/api/student/time-logs/{$id}", [
            'work_date' => $date, 'hours' => 3, 'activity' => 'Editado',
        ], ['Accept' => 'application/json']);

        // Al editar: conserva su propia fecha, pero no puede tomar la de otro registro.
        $edit($first, $day->toDateString())->assertOk()->assertJsonPath('data.hours', 3);
        $edit($second, $day->toDateString())->assertJsonValidationErrors(['work_date' => $message]);

        // Al borrar el registro, la fecha queda libre.
        $this->as($this->ana)->deleteJson("/api/student/time-logs/{$first}")->assertNoContent();
        $edit($second, $day->toDateString())->assertOk();
    }

    public function test_max_twelve_hours_per_day_across_services(): void
    {
        $other = $this->selected($this->ana, $this->offer(['title' => 'Museo']));

        $this->log(['hours' => 8])->assertCreated();
        $this->log(['hours' => 4.5], $other)->assertJsonValidationErrors(['hours' => 'Ese día ya tienes 8 h registradas: el máximo es 12 h por día (te quedan 4 h).']);
        $this->log(['hours' => 4], $other)->assertCreated();
    }

    public function test_student_submits_a_single_record(): void
    {
        $id = $this->log()->json('data.id');
        $draft = $this->log(['work_date' => today()->subDays(2)->toDateString()])->json('data.id');

        // Otro estudiante no lo puede enviar.
        $this->as($this->student('beto@ues.edu.sv'))->postJson("/api/student/time-logs/{$id}/submit")->assertNotFound();

        $this->as($this->ana)->postJson("/api/student/time-logs/{$id}/submit")
            ->assertOk()
            ->assertJsonPath('data.summary.submitted_hours', 4)
            ->assertJsonPath('data.summary.draft_hours', 4);
        $this->assertSame('draft', TimeLog::find($draft)->status);
        $this->assertNotNull(TimeLog::find($id)->submitted_at);

        // Ya enviado: no se reenvía ni se edita.
        $this->as($this->ana)->postJson("/api/student/time-logs/{$id}/submit")->assertUnprocessable();

        // Devuelto: se reenvía solo y se limpia el comentario.
        $this->as($this->owner)->patchJson("/api/company/time-logs/{$id}/return", ['comment' => 'Falta detalle.'])->assertOk();
        $this->as($this->ana)->postJson("/api/student/time-logs/{$id}/submit")->assertOk();
        $this->assertNull(TimeLog::find($id)->return_comment);
        $this->assertSame('submitted', TimeLog::find($id)->status);
    }

    public function test_student_edits_and_deletes_only_editable_records(): void
    {
        $id = $this->log(['evidence' => UploadedFile::fake()->image('foto.png')])->assertCreated()->json('data.id');
        $oldPath = TimeLog::find($id)->evidence_path;

        // Cambiar el archivo borra el anterior.
        $this->as($this->ana)->post("/api/student/time-logs/{$id}", [
            'work_date' => today()->subDay()->toDateString(), 'hours' => 5, 'activity' => 'Corregido',
            'evidence' => UploadedFile::fake()->create('nueva.pdf', 10, 'application/pdf'),
        ], ['Accept' => 'application/json'])->assertOk()->assertJsonPath('data.evidence_name', 'nueva.pdf');
        Storage::disk('local')->assertMissing($oldPath);

        // Quitar la evidencia.
        $this->as($this->ana)->post("/api/student/time-logs/{$id}", [
            'work_date' => today()->subDay()->toDateString(), 'hours' => 5, 'activity' => 'Corregido', 'remove_evidence' => true,
        ], ['Accept' => 'application/json'])->assertOk()->assertJsonPath('data.has_file', false);

        // Enviado: ya no se edita ni se borra.
        $this->as($this->ana)->postJson("/api/student/tracking/{$this->applicationId}/months/{$this->month()}/submit")->assertOk();
        $this->as($this->ana)->post("/api/student/time-logs/{$id}", [
            'work_date' => today()->subDay()->toDateString(), 'hours' => 1, 'activity' => 'Otra vez',
        ], ['Accept' => 'application/json'])->assertUnprocessable();
        $this->as($this->ana)->deleteJson("/api/student/time-logs/{$id}")->assertUnprocessable();

        // Un borrador sí se borra.
        $draft = $this->log(['hours' => 1, 'work_date' => today()->subDays(2)->toDateString()])->json('data.id');
        $this->as($this->ana)->deleteJson("/api/student/time-logs/{$draft}")->assertNoContent();
        $this->assertDatabaseMissing('time_logs', ['id' => $draft]);
    }

    public function test_only_own_application_with_time_log_tracking(): void
    {
        $beto = $this->student('beto@ues.edu.sv');
        $id = $this->log()->json('data.id');

        // Otro estudiante no ve ni toca la bitácora de Ana.
        $this->as($beto)->getJson("/api/student/tracking/{$this->applicationId}")->assertNotFound();
        $this->as($beto)->deleteJson("/api/student/time-logs/{$id}")->assertNotFound();

        // Oferta con entregables: no hay bitácora.
        $deliverables = $this->offer(['tracking_type' => 'deliverables', 'title' => 'Entregables']);
        $appId = $this->selected($this->ana, $deliverables);
        $this->log([], $appId)->assertNotFound();

        // Postulación sin seleccionar tampoco.
        $other = $this->offer(['title' => 'Museo']);
        $pending = $this->as($this->ana)->postJson('/api/student/applications', ['offer_id' => $other])->json('data.id');
        $this->log([], $pending)->assertNotFound();
    }

    // ── Envío y validación ──────────────────────────────────────

    public function test_company_does_not_see_drafts_and_validates_after_submit(): void
    {
        $id = $this->log()->json('data.id');

        $this->as($this->owner)->getJson("/api/company/tracking/applications/{$this->applicationId}")
            ->assertOk()
            ->assertJsonCount(0, 'data.months')
            ->assertJsonPath('data.summary.draft_hours', null);
        $this->as($this->owner)->patchJson("/api/company/time-logs/{$id}/validate")->assertUnprocessable();

        $this->as($this->ana)->postJson("/api/student/tracking/{$this->applicationId}/months/{$this->month()}/submit")
            ->assertOk()
            ->assertJsonPath('data.months.0.counts.submitted', 1)
            ->assertJsonPath('data.months.0.can_submit', false);
        // Sin nada que enviar.
        $this->as($this->ana)->postJson("/api/student/tracking/{$this->applicationId}/months/{$this->month()}/submit")->assertUnprocessable();

        $this->as($this->owner)->getJson("/api/company/tracking/applications/{$this->applicationId}")
            ->assertJsonPath('data.summary.submitted_hours', 4)
            ->assertJsonPath('data.months.0.can_validate', true);

        $this->as($this->owner)->patchJson("/api/company/time-logs/{$id}/validate")
            ->assertOk()
            ->assertJsonPath('data.status', 'validated')
            ->assertJsonPath('data.reviewer', 'Dueño Prueba');

        $this->as($this->owner)->getJson("/api/company/tracking/{$this->offerId}")
            ->assertJsonPath('data.students.0.validated_hours', 4);
    }

    public function test_return_with_comment_and_resubmit(): void
    {
        $id = $this->log()->json('data.id');
        $this->as($this->ana)->postJson("/api/student/tracking/{$this->applicationId}/months/{$this->month()}/submit")->assertOk();

        $this->as($this->owner)->patchJson("/api/company/time-logs/{$id}/return", ['comment' => ''])
            ->assertJsonValidationErrors(['comment' => 'Explica qué debe corregir el estudiante.']);
        $this->as($this->owner)->patchJson("/api/company/time-logs/{$id}/return", ['comment' => 'Adjunta la foto de las fichas.'])
            ->assertOk()
            ->assertJsonPath('data.status', 'returned')
            ->assertJsonPath('data.return_comment', 'Adjunta la foto de las fichas.');

        // El estudiante corrige (sigue devuelto, con su comentario) y reenvía el mes.
        $this->as($this->ana)->post("/api/student/time-logs/{$id}", [
            'work_date' => today()->subDay()->toDateString(), 'hours' => 4, 'activity' => 'Digitalicé 40 fichas.',
            'evidence' => UploadedFile::fake()->image('fichas.jpg'),
        ], ['Accept' => 'application/json'])->assertOk()->assertJsonPath('data.status', 'returned');

        $this->as($this->ana)->postJson("/api/student/tracking/{$this->applicationId}/months/{$this->month()}/submit")
            ->assertOk()
            ->assertJsonPath('data.months.0.logs.0.status', 'submitted')
            ->assertJsonPath('data.months.0.logs.0.return_comment', null);
    }

    public function test_company_validates_whole_month(): void
    {
        // Días del mes pasado: así los tres caen siempre en el mismo mes.
        $day = fn (int $n) => today()->startOfMonth()->subMonth()->addDays($n)->toDateString();
        $month = $this->month($day(0));
        $this->log(['hours' => 2, 'work_date' => $day(1)])->assertCreated();
        $this->log(['hours' => 3, 'work_date' => $day(2)])->assertCreated();
        $this->as($this->ana)->postJson("/api/student/tracking/{$this->applicationId}/months/{$month}/submit")->assertOk();
        // Un borrador del mismo mes no se valida (no está enviado).
        $this->log(['hours' => 1, 'work_date' => $day(3)])->assertCreated();

        $this->as($this->owner)->postJson("/api/company/tracking/applications/{$this->applicationId}/months/{$month}/validate")
            ->assertOk()
            ->assertJsonPath('data.summary.validated_hours', 5)
            ->assertJsonPath('data.months.0.counts.validated', 2);

        $this->assertSame(1, TimeLog::where('status', 'draft')->count());
        $this->as($this->owner)->postJson("/api/company/tracking/applications/{$this->applicationId}/months/{$month}/validate")->assertUnprocessable();
    }

    public function test_validation_permissions(): void
    {
        $id = $this->log()->json('data.id');
        $this->as($this->ana)->postJson("/api/student/tracking/{$this->applicationId}/months/{$this->month()}/submit")->assertOk();

        $viewer = $this->member('ver@empresa.sv', [P::TRACKING_VIEW]);
        $validator = $this->member('valida@empresa.sv', [P::TRACKING_VALIDATE]);
        $none = $this->member('nada@empresa.sv', [P::OFFERS_VIEW]);

        $this->as($none)->getJson("/api/company/tracking/applications/{$this->applicationId}")->assertForbidden();
        $this->as($viewer)->getJson("/api/company/tracking/applications/{$this->applicationId}")->assertOk();
        $this->as($viewer)->patchJson("/api/company/time-logs/{$id}/validate")->assertForbidden();
        $this->as($validator)->patchJson("/api/company/time-logs/{$id}/validate")->assertOk();

        // Otra empresa no ve la bitácora.
        [, $otherOwner] = $this->makeCompany('Otra');
        $this->as($otherOwner)->getJson("/api/company/tracking/applications/{$this->applicationId}")->assertNotFound();
    }

    // ── Reporte y Finalizado ────────────────────────────────────

    public function test_monthly_report_only_when_month_fully_validated(): void
    {
        $this->log();
        $url = "/api/student/tracking/{$this->applicationId}/months/{$this->month()}/report";

        $this->as($this->ana)->getJson($url)->assertUnprocessable()
            ->assertJsonPath('message', 'El reporte se genera cuando todos los registros del mes están validados.');
        $this->as($this->ana)->getJson("/api/student/tracking/{$this->applicationId}/months/2020-01/report")->assertUnprocessable();
        $this->as($this->ana)->getJson("/api/student/tracking/{$this->applicationId}/months/2020-13/report")->assertNotFound();

        $this->as($this->ana)->postJson("/api/student/tracking/{$this->applicationId}/months/{$this->month()}/submit");
        $this->as($this->owner)->postJson("/api/company/tracking/applications/{$this->applicationId}/months/{$this->month()}/validate")
            ->assertJsonPath('data.months.0.report_ready', true);

        $response = $this->as($this->ana)->get($url)->assertOk();
        $this->assertSame('application/pdf', $response->headers->get('content-type'));
        $this->assertStringStartsWith('%PDF', $response->getContent());

        // Empresa: necesita tracking.reports.
        $viewer = $this->member('ver@empresa.sv', [P::TRACKING_VIEW]);
        $reports = $this->member('rep@empresa.sv', [P::TRACKING_REPORTS]);
        $companyUrl = "/api/company/tracking/applications/{$this->applicationId}/months/{$this->month()}/report";
        $this->as($viewer)->get($companyUrl)->assertForbidden();
        $this->as($reports)->get($companyUrl)->assertOk();
    }

    public function test_company_finishes_when_hours_are_complete(): void
    {
        // Total de la oferta: 10 h.
        $this->log(['hours' => 6]);
        $this->as($this->ana)->postJson("/api/student/tracking/{$this->applicationId}/months/{$this->month()}/submit");
        $this->as($this->owner)->postJson("/api/company/tracking/applications/{$this->applicationId}/months/{$this->month()}/validate");

        $this->as($this->owner)->postJson("/api/company/tracking/applications/{$this->applicationId}/finish")
            ->assertUnprocessable()
            ->assertJsonPath('message', 'El estudiante todavía no completa las horas del servicio social.');

        $this->log(['hours' => 4, 'work_date' => today()->toDateString()]);
        $month = $this->month(today()->toDateString());
        $this->as($this->ana)->postJson("/api/student/tracking/{$this->applicationId}/months/{$month}/submit");
        $this->as($this->owner)->postJson("/api/company/tracking/applications/{$this->applicationId}/months/{$month}/validate")
            ->assertJsonPath('data.summary.completed', true);

        $this->as($this->owner)->postJson("/api/company/tracking/applications/{$this->applicationId}/finish")
            ->assertOk()
            ->assertJsonPath('data.state', 'finished');

        // Finalizado: ya no registra horas, pero sigue viendo su bitácora y reportes.
        $this->log(['hours' => 1])->assertUnprocessable();
        $this->as($this->ana)->getJson("/api/student/tracking/{$this->applicationId}")
            ->assertOk()
            ->assertJsonPath('data.can_log', false);
        $this->as($this->owner)->postJson("/api/company/tracking/applications/{$this->applicationId}/finish")->assertUnprocessable();
    }
}
