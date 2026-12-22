<?php

namespace Tests\Feature;

use App\Models\Career;
use App\Models\Company;
use App\Models\CompanyRole;
use App\Models\Offer;
use App\Models\OfferType;
use App\Models\ProjectTask;
use App\Models\Sector;
use App\Models\Tag;
use App\Models\TaskSubmission;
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
 * Seguimiento, parte 3: entregables. Tareas del proyecto (suma de horas, fechas, bloqueo con
 * entregas), entregas con versiones, terminar y devolver, reportes por tarea y Finalizado.
 */
class DeliveryTest extends TestCase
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
     * Oferta de SS con entregables. Se crea con fechas futuras (lo exige el formulario) y después se
     * mueve el inicio a hace dos meses para tener tareas con plazo vencido.
     */
    private function offer(array $overrides = [], ?User $owner = null): int
    {
        $id = $this->as($owner ?? $this->owner)->postJson('/api/company/offers', array_merge([
            'title' => 'Servicio social en la biblioteca',
            'description' => 'Apoyo en la digitalización del catálogo.',
            'offer_type_id' => OfferType::idOf(OfferType::SOCIAL_SERVICE),
            'modality' => 'remoto',
            'total_hours' => 10,
            'tracking_type' => 'deliverables',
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

    private function taskData(array $data = []): array
    {
        return array_merge([
            'name' => 'Inventario de fichas',
            'description' => 'Contar y clasificar.',
            'start_date' => today()->toDateString(),
            'end_date' => today()->addWeek()->toDateString(),
            'hours' => 4,
        ], $data);
    }

    private function task(array $data = [], ?User $as = null): TestResponse
    {
        return $this->as($as ?? $this->owner)->postJson("/api/company/tracking/{$this->offerId}/tasks", $this->taskData($data));
    }

    private function deliver(int $taskId, array $data = ['link' => 'https://drive.example.com/x'], ?User $as = null, ?int $applicationId = null): TestResponse
    {
        return $this->as($as ?? $this->ana)->post(
            '/api/student/tracking/'.($applicationId ?? $this->applicationId)."/tasks/{$taskId}/submissions", $data, ['Accept' => 'application/json'],
        );
    }

    private function review(int $submissionId, string $action, array $data = [], ?User $as = null): TestResponse
    {
        return $this->as($as ?? $this->owner)->patchJson("/api/company/submissions/{$submissionId}/{$action}", $data);
    }

    // ── Tareas ───────────────────────────────────────────────────

    public function test_tasks_cannot_exceed_the_offer_hours_or_its_period(): void
    {
        $id = $this->task(['hours' => 6])->assertCreated()->json('data.id');
        $this->task(['hours' => 4.5])->assertJsonValidationErrors(['hours' => 'Solo quedan 4 h']);
        $this->task(['hours' => 4])->assertCreated();
        $this->task(['hours' => 0.5])->assertJsonValidationErrors(['hours' => 'ya suman']);
        // Al editar no se cuenta a sí misma.
        $this->as($this->owner)->putJson("/api/company/tasks/{$id}", $this->taskData(['hours' => 5.5]))->assertOk();

        $this->task(['start_date' => today()->subYear()->toDateString(), 'hours' => 0.5])->assertJsonValidationErrors('start_date');
        $this->task(['end_date' => today()->addYear()->toDateString(), 'hours' => 0.5])->assertJsonValidationErrors('end_date');
        $this->task(['end_date' => today()->subDay()->toDateString()])->assertJsonValidationErrors('end_date');
        $this->task(['hours' => 0.3])->assertJsonValidationErrors('hours');
    }

    public function test_tasks_can_overlap_and_leave_free_days_between(): void
    {
        $dates = fn (int $a, int $b) => ['start_date' => today()->addDays($a)->toDateString(), 'end_date' => today()->addDays($b)->toDateString(), 'hours' => 1];

        // Una tarea puede empezar mientras se desarrolla otra, o ir en los días libres entre dos.
        $this->task($dates(10, 20))->assertCreated();
        $this->task($dates(15, 25))->assertCreated();
        $this->task($dates(40, 45))->assertCreated();
        $this->task($dates(30, 32))->assertCreated();
    }

    public function test_task_with_submissions_keeps_its_hours_and_cannot_be_deleted(): void
    {
        $id = $this->task()->json('data.id');
        $free = $this->task(['hours' => 2])->json('data.id');
        $this->deliver($id)->assertCreated();

        $this->as($this->owner)->putJson("/api/company/tasks/{$id}", $this->taskData(['hours' => 5]))->assertJsonValidationErrors('hours');
        $this->as($this->owner)->putJson("/api/company/tasks/{$id}", $this->taskData(['name' => 'Otro nombre']))->assertOk();
        $this->as($this->owner)->deleteJson("/api/company/tasks/{$id}")->assertStatus(422);
        $this->as($this->owner)->deleteJson("/api/company/tasks/{$free}")->assertNoContent();

        $this->as($this->owner)->getJson("/api/company/tracking/{$this->offerId}")->assertOk()
            ->assertJsonCount(1, 'data.tasks')
            ->assertJsonPath('data.tasks.0.name', 'Otro nombre')
            ->assertJsonPath('data.tasks.0.locked', true)
            ->assertJsonPath('data.tasks.0.progress.0.status', 'submitted')
            ->assertJsonPath('data.students.0.submitted_hours', 4);
    }

    public function test_offer_with_tasks_keeps_room_for_them(): void
    {
        $draft = $this->offer(['publish' => false]);
        $this->as($this->owner)->postJson("/api/company/tracking/{$draft}/tasks", $this->taskData([
            'start_date' => today()->addMonths(2)->toDateString(), 'end_date' => today()->addMonths(3)->toDateString(), 'hours' => 6,
        ]))->assertCreated();

        $data = [
            'title' => 'Servicio social', 'description' => 'Texto', 'offer_type_id' => OfferType::idOf(OfferType::SOCIAL_SERVICE),
            'modality' => 'remoto', 'total_hours' => 6, 'tracking_type' => 'deliverables', 'slots' => 1,
            'start_date' => today()->addMonth()->toDateString(), 'end_date' => today()->addMonths(4)->toDateString(),
            'application_deadline' => today()->addWeek()->toDateString(), 'tags' => [Tag::first()->id],
        ];
        $put = fn (array $o) => $this->as($this->owner)->putJson("/api/company/offers/{$draft}", array_merge($data, $o));

        $put(['total_hours' => 5])->assertJsonValidationErrors('total_hours');
        $put(['start_date' => today()->addMonths(2)->addDay()->toDateString()])->assertJsonValidationErrors('start_date');
        $put(['end_date' => today()->addMonths(3)->subDay()->toDateString()])->assertJsonValidationErrors('end_date');
        $put(['tracking_type' => 'time_log'])->assertJsonValidationErrors('tracking_type');
        $put(['offer_type_id' => OfferType::idOf(OfferType::INTERNSHIP)])->assertJsonValidationErrors('offer_type_id');
        $put([])->assertOk();
    }

    // ── Entregas ─────────────────────────────────────────────────

    public function test_delivery_needs_a_valid_file_or_link(): void
    {
        $id = $this->task()->json('data.id');
        $this->deliver($id, ['comment' => 'Listo'])->assertJsonValidationErrors('file');
        $this->deliver($id, ['link' => 'javascript:alert(1)'])->assertJsonValidationErrors('link');
        $this->deliver($id, ['file' => UploadedFile::fake()->create('x.html', 5, 'text/html')])->assertJsonValidationErrors('file');
        $this->assertSame([], Storage::disk('local')->allFiles());

        $submission = $this->deliver($id, ['file' => UploadedFile::fake()->create('informe.pdf', 50, 'application/pdf')])
            ->assertCreated()
            ->assertJsonPath('data.tasks.0.status', 'submitted')
            ->assertJsonPath('data.tasks.0.can_submit', false)
            ->json('data.tasks.0.submissions.0.id');

        // En revisión no se sube otra, y el archivo rechazado no queda suelto.
        $this->deliver($id, ['file' => UploadedFile::fake()->create('otro.pdf', 50, 'application/pdf')])->assertStatus(422);
        $this->assertCount(1, Storage::disk('local')->allFiles());

        $this->as($this->ana)->get("/api/student/submissions/{$submission}/file")->assertOk()->assertDownload('informe.pdf');
        $this->as($this->owner)->get("/api/company/submissions/{$submission}/file")->assertOk()->assertDownload('informe.pdf');
    }

    public function test_returned_delivery_keeps_history_and_accepted_adds_hours(): void
    {
        $id = $this->task()->json('data.id');
        $first = $this->deliver($id)->json('data.tasks.0.submissions.0.id');

        $this->review($first, 'return')->assertJsonValidationErrors('comment');
        $this->review($first, 'return', ['comment' => 'Falta el resumen.'])->assertOk()->assertJsonPath('data.tasks.0.status', 'returned');
        $this->review($first, 'accept')->assertStatus(422);

        $second = $this->deliver($id, ['link' => 'https://drive.example.com/v2'])->assertCreated()
            ->assertJsonCount(2, 'data.tasks.0.submissions')
            ->assertJsonPath('data.tasks.0.submissions.0.version', 2)
            ->assertJsonPath('data.tasks.0.submissions.1.return_comment', 'Falta el resumen.')
            ->json('data.tasks.0.submissions.0.id');

        $this->review($second, 'accept')->assertOk()
            ->assertJsonPath('data.tasks.0.status', 'accepted')
            ->assertJsonPath('data.summary.validated_hours', 4)
            ->assertJsonPath('data.summary.completed', false);
        $this->deliver($id)->assertStatus(422);

        $this->as($this->ana)->getJson('/api/student/tracking')->assertJsonPath('data.0.validated_hours', 4);
        $this->as($this->owner)->getJson("/api/company/tracking/{$this->offerId}")->assertJsonPath('data.students.0.validated_hours', 4);
    }

    public function test_late_uses_local_time_and_overdue_only_while_the_student_owes_it(): void
    {
        $end = today()->addWeek();
        $id = $this->task(['end_date' => $end->toDateString()])->json('data.id');

        // 03:00 UTC del día siguiente = 9 p. m. del último día en El Salvador: a tiempo.
        $this->travelTo($end->copy()->addDay()->setTime(3, 0));
        $first = $this->deliver($id)->assertCreated()->assertJsonPath('data.tasks.0.submissions.0.late', false)->json('data.tasks.0.submissions.0.id');
        $this->review($first, 'return', ['comment' => 'Corrige.']);

        $this->travelTo($end->copy()->addDays(2));
        $this->as($this->ana)->getJson("/api/student/tracking/{$this->applicationId}/deliveries")->assertJsonPath('data.tasks.0.overdue', true);
        $this->deliver($id)->assertCreated()
            ->assertJsonPath('data.tasks.0.submissions.0.late', true)
            ->assertJsonPath('data.tasks.0.overdue', false);
    }

    // ── Finalizar y reportes ─────────────────────────────────────

    public function test_finish_requires_all_hours_and_closes_deliveries(): void
    {
        $url = "/api/company/tracking/applications/{$this->applicationId}/deliveries/finish";
        $a = $this->task(['hours' => 6])->json('data.id');
        $this->review($this->deliver($a)->json('data.tasks.0.submissions.0.id'), 'accept')->assertOk();
        $this->as($this->owner)->postJson($url)->assertStatus(422);

        $b = $this->task(['hours' => 4, 'name' => 'Informe'])->json('data.id');
        $this->deliver($b)->assertCreated();
        $this->review(TaskSubmission::where('project_task_id', $b)->value('id'), 'accept')->assertJsonPath('data.summary.completed', true);
        $this->as($this->owner)->postJson($url)->assertOk()->assertJsonPath('data.state', 'finished');
        $this->as($this->owner)->postJson($url)->assertStatus(422);
        $this->deliver($b)->assertStatus(422);
    }

    public function test_reports_only_for_finished_tasks(): void
    {
        $id = $this->task()->json('data.id');
        $path = "tracking/applications/{$this->applicationId}/tasks/{$id}/report";
        $mine = "/api/student/tracking/{$this->applicationId}/tasks/{$id}/report";
        $upload = fn (string $name) => $this->as($this->owner)->post("/api/company/{$path}", ['file' => UploadedFile::fake()->create($name, 20, 'application/pdf')], ['Accept' => 'application/json']);

        $submission = $this->deliver($id)->json('data.tasks.0.submissions.0.id');
        $upload('a.pdf')->assertStatus(422);
        $this->as($this->owner)->getJson("/api/company/{$path}/pdf")->assertStatus(422);
        $this->review($submission, 'accept');

        $this->as($this->owner)->get("/api/company/{$path}/pdf")->assertOk()->assertHeader('content-type', 'application/pdf');
        $this->as($this->ana)->get("{$mine}/pdf")->assertOk();
        $this->as($this->ana)->getJson($mine)->assertNotFound();

        $upload('a.pdf')->assertOk()->assertJsonPath('data.tasks.0.report.name', 'a.pdf');
        $upload('b.pdf')->assertOk()->assertJsonPath('data.tasks.0.report.name', 'b.pdf');
        $this->assertCount(1, Storage::disk('local')->allFiles('task-reports')); // reemplaza al anterior
        $this->as($this->ana)->get($mine)->assertOk()->assertDownload('b.pdf');
        $this->as($this->owner)->deleteJson("/api/company/{$path}")->assertOk()->assertJsonPath('data.tasks.0.report', null);
        $this->assertSame([], Storage::disk('local')->allFiles('task-reports'));
    }

    // ── Permisos y aislamiento ───────────────────────────────────

    public function test_each_action_needs_its_permission(): void
    {
        $id = $this->task()->json('data.id');
        $submission = $this->deliver($id)->json('data.tasks.0.submissions.0.id');
        $report = "/api/company/tracking/applications/{$this->applicationId}/tasks/{$id}/report";
        $viewer = $this->member('ver@acme.sv', [P::TRACKING_VIEW]);
        $none = $this->member('nada@acme.sv', []);

        $this->as($none)->getJson("/api/company/tracking/applications/{$this->applicationId}/deliveries")->assertForbidden();
        $this->as($viewer)->getJson("/api/company/tracking/applications/{$this->applicationId}/deliveries")->assertOk();
        $this->task([], $viewer)->assertForbidden();
        $this->as($viewer)->putJson("/api/company/tasks/{$id}", $this->taskData())->assertForbidden();
        $this->as($viewer)->deleteJson("/api/company/tasks/{$id}")->assertForbidden();
        $this->review($submission, 'accept', [], $viewer)->assertForbidden();
        $this->review($submission, 'return', ['comment' => 'x'], $viewer)->assertForbidden();
        $this->as($viewer)->postJson($report)->assertForbidden();
        $this->as($viewer)->getJson("{$report}/pdf")->assertForbidden();

        $this->task(['hours' => 1], $this->member('tareas@acme.sv', [P::TRACKING_TASKS]))->assertCreated();
        $this->review($submission, 'accept', [], $this->member('validar@acme.sv', [P::TRACKING_VALIDATE]))->assertOk();
    }

    public function test_other_companies_and_students_get_404(): void
    {
        $id = $this->task()->json('data.id');
        $submission = $this->deliver($id)->json('data.tasks.0.submissions.0.id');
        [, $other] = $this->makeCompany('OTRA');
        $luis = $this->student('luis@ues.edu.sv');

        $this->task([], $other)->assertNotFound();
        $this->as($other)->putJson("/api/company/tasks/{$id}", $this->taskData())->assertNotFound();
        $this->as($other)->deleteJson("/api/company/tasks/{$id}")->assertNotFound();
        $this->review($submission, 'accept', [], $other)->assertNotFound();
        $this->as($other)->getJson("/api/company/submissions/{$submission}/file")->assertNotFound();
        $this->as($luis)->getJson("/api/student/submissions/{$submission}/file")->assertNotFound();
        $this->as($luis)->getJson("/api/student/tracking/{$this->applicationId}/deliveries")->assertNotFound();
        $this->deliver($id, ['link' => 'https://x.example.com'], $luis)->assertNotFound();

        // Una tarea de otro proyecto no se entrega desde esta postulación; y con bitácora no hay tareas.
        $offer2 = $this->offer(['title' => 'Otro']);
        $foreign = ProjectTask::create([...$this->taskData(), 'offer_id' => $offer2])->id;
        $this->deliver($foreign)->assertNotFound();
        $logs = $this->offer(['tracking_type' => 'time_log']);
        $this->as($this->owner)->postJson("/api/company/tracking/{$logs}/tasks", $this->taskData())->assertNotFound();
    }
}
