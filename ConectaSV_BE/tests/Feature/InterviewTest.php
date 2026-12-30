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
use App\Notifications\ApplicationStatusNotification;
use App\Notifications\InterviewNotification;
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
 * Pestaña Entrevistas: varias entrevistas por postulación, estado "En proceso", reprogramar,
 * cancelar, decidir y apuntes de los entrevistadores, cada cosa con su permiso.
 */
class InterviewTest extends TestCase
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

    /** Miembro de ACME con un rol que tiene $permissions. */
    private function member(string $email, array $permissions): User
    {
        $user = $this->makeUser(UserRole::COMPANY, $email, ucfirst(strtok($email, '@')));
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

    private function offer(array $overrides = [], ?User $owner = null): int
    {
        return $this->as($owner ?? $this->owner)->postJson('/api/company/offers', array_merge([
            'title' => 'Desarrollador Junior',
            'description' => 'Apoyo en el desarrollo de aplicaciones web.',
            'offer_type_id' => OfferType::idOf(OfferType::JOB),
            'modality' => 'remoto',
            'hours_per_week' => 40,
            'start_date' => today()->addMonth()->toDateString(),
            'application_deadline' => today()->addWeeks(2)->toDateString(),
            'slots' => 2,
            'tags' => Tag::orderBy('id')->take(4)->pluck('id')->all(),
            'publish' => true,
        ], $overrides))->assertCreated()->json('data.id');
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

    private function apply(User $student, int $offerId): int
    {
        return $this->as($student)->postJson('/api/student/applications', ['offer_id' => $offerId])->assertCreated()->json('data.id');
    }

    private function interviewData(int $days = 3, array $overrides = []): array
    {
        return [
            'modality' => 'virtual', 'meeting_url' => 'https://meet.example.com/abc',
            'scheduled_at' => now()->addDays($days)->toIso8601String(), ...$overrides,
        ];
    }

    /** Postulación de $student con su primera entrevista (dada desde Candidatos). */
    private function withFirstInterview(User $student, ?int $offerId = null, int $days = 3): int
    {
        $id = $this->apply($student, $offerId ?? $this->offer());
        $this->as($this->owner)->patchJson("/api/company/applications/{$id}/status", ['state' => 'interview', ...$this->interviewData($days)])->assertOk();

        return $id;
    }

    // ── Mensaje en el chat ───────────────────────────────────────

    public function test_scheduling_sends_the_interview_details_to_the_chat(): void
    {
        $this->travelTo('2026-12-28 12:00:00');
        $student = $this->student();
        $id = $this->apply($student, $this->offer());
        // Puede invitar, pero no escribir en Mensajes: la invitación sale igual.
        $recruiter = $this->member('rita@empresa.sv', [P::APPLICATIONS_MANAGE, P::INTERVIEWS_MANAGE]);

        $this->as($recruiter)->patchJson("/api/company/applications/{$id}/status", [
            'state' => 'interview', ...$this->interviewData(3, ['scheduled_at' => '2027-01-05T02:30:00Z', 'notes' => 'Ten a mano tu portafolio.']),
        ])->assertOk();
        $this->as($recruiter)->postJson("/api/company/interviews/applications/{$id}", [
            'modality' => 'presencial', 'location' => 'Torre Futura, nivel 8', 'scheduled_at' => '2027-01-08T16:00:00Z',
        ])->assertSuccessful();

        $chat = $this->as($student)->getJson('/api/student/conversations')->assertOk()
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.unread', 2)->json('data.0');
        $messages = $this->getJson("/api/student/conversations/{$chat['id']}")->assertOk()
            ->assertJsonPath('data.messages.0.sender', 'Rita Prueba')->json('data.messages.*.body');

        // Las 02:30 UTC del 5 son las 8:30 PM del 4 en El Salvador.
        $this->assertSame("Te invitamos a una entrevista para «Desarrollador Junior».\nFecha: lunes 4 de enero de 2027\nHora: 08:30 PM (hora de El Salvador)\nModalidad: virtual\nEnlace: https://meet.example.com/abc\nNota: Ten a mano tu portafolio.", $messages[0]);
        $this->assertStringContainsString("Modalidad: presencial\nLugar: Torre Futura, nivel 8", $messages[1]);
        $this->assertStringNotContainsString('Nota:', $messages[1]);
    }

    public function test_rescheduling_and_cancelling_send_a_message_to_the_chat(): void
    {
        $this->travelTo('2026-12-28 12:00:00');
        $student = $this->student();
        $id = $this->apply($student, $this->offer());
        $this->as($this->owner)->patchJson("/api/company/applications/{$id}/status", [
            'state' => 'interview', ...$this->interviewData(3, ['scheduled_at' => '2027-01-05T02:30:00Z']),
        ])->assertOk();
        $interviewId = $this->getJson('/api/company/interviews')->json('data.0.id');
        // Puede gestionar entrevistas, pero no escribir en Mensajes: el aviso sale igual.
        $recruiter = $this->member('rita@empresa.sv', [P::INTERVIEWS_VIEW, P::INTERVIEWS_MANAGE]);

        $in_person = ['modality' => 'presencial', 'location' => 'Torre Futura', 'scheduled_at' => '2027-01-08T16:00:00Z'];
        $this->as($recruiter)->putJson("/api/company/interviews/{$interviewId}", $in_person)->assertOk();
        // Misma fecha, otro lugar: no menciona fecha anterior.
        $this->putJson("/api/company/interviews/{$interviewId}", [...$in_person, 'location' => 'Torre Quattro'])->assertOk();
        $this->patchJson("/api/company/interviews/{$interviewId}/cancel", ['reason' => 'Se enfermó el entrevistador'])->assertOk();
        // Un intento rechazado no escribe nada.
        $this->patchJson("/api/company/interviews/{$interviewId}/cancel")->assertConflict();
        $this->putJson("/api/company/interviews/{$interviewId}", $in_person)->assertConflict();

        $chat = $this->as($student)->getJson('/api/student/conversations')->assertJsonPath('data.0.unread', 4)->json('data.0');
        $messages = $this->getJson("/api/student/conversations/{$chat['id']}")->assertOk()
            ->assertJsonPath('data.messages.1.sender', 'Rita Prueba')->json('data.messages.*.body');

        $this->assertCount(4, $messages);
        $this->assertSame("Cambiamos tu entrevista para «Desarrollador Junior». Estos son los datos nuevos:\nFecha: viernes 8 de enero de 2027\nHora: 10:00 AM (hora de El Salvador)\nModalidad: presencial\nLugar: Torre Futura\nFecha anterior: lunes 4 de enero de 2027, 08:30 PM (hora de El Salvador)", $messages[1]);
        $this->assertStringContainsString('Lugar: Torre Quattro', $messages[2]);
        $this->assertStringNotContainsString('Fecha anterior', $messages[2]);
        $this->assertSame("Cancelamos tu entrevista para «Desarrollador Junior».\nEra el viernes 8 de enero de 2027, 10:00 AM (hora de El Salvador)\nMotivo: Se enfermó el entrevistador\nTu postulación sigue abierta; te avisaremos qué sigue.", $messages[3]);
    }

    public function test_a_failed_invitation_sends_no_message(): void
    {
        $id = $this->apply($this->student(), $this->offer());
        $this->as($this->owner)->patchJson("/api/company/applications/{$id}/status", ['state' => 'rejected'])->assertOk();
        $this->patchJson("/api/company/applications/{$id}/status", ['state' => 'interview', ...$this->interviewData()])->assertConflict();

        $this->assertDatabaseCount('messages', 0);
    }

    // ── Lista y estado "En proceso" ──────────────────────────────

    public function test_list_orders_upcoming_first_filters_and_counts(): void
    {
        $offerId = $this->offer();
        $lejana = $this->withFirstInterview($this->student('a@ues.edu.sv'), $offerId, 10);
        $proxima = $this->withFirstInterview($this->student('b@ues.edu.sv'), $offerId, 2);
        $pasada = $this->withFirstInterview($this->student('c@ues.edu.sv'), $offerId, 1);

        // Pasan dos días: la de "c" ya se realizó.
        $this->travel(36)->hours();

        $this->as($this->owner)->getJson('/api/company/interviews')
            ->assertOk()
            ->assertJsonPath('meta.counts', ['all' => 3, 'upcoming' => 2, 'done' => 1, 'cancelled' => 0])
            ->assertJsonPath('data.0.application.id', $proxima)
            ->assertJsonPath('data.1.application.id', $lejana)
            ->assertJsonPath('data.2.application.id', $pasada)
            ->assertJsonPath('data.2.status', 'done')
            ->assertJsonPath('data.2.application.state', 'in_process')
            ->assertJsonPath('data.0.created_by', 'Dueño Prueba');

        $this->as($this->owner)->getJson('/api/company/interviews?filter=done')->assertJsonCount(1, 'data');
        $this->as($this->owner)->getJson('/api/company/interviews?filter=upcoming')->assertJsonCount(2, 'data');

        // Otra empresa no ve nada.
        [, $other] = $this->makeCompany('Otra');
        $this->as($other)->getJson('/api/company/interviews')->assertJsonCount(0, 'data');
        $this->as($other)->getJson("/api/company/interviews/applications/{$pasada}")->assertNotFound();
    }

    public function test_in_process_is_set_when_the_interview_time_arrives_and_student_sees_it(): void
    {
        $ana = $this->student();
        $id = $this->withFirstInterview($ana, days: 1);

        $this->travel(2)->days();
        $this->artisan('interviews:mark-in-process')->assertSuccessful();

        $this->as($ana)->getJson('/api/student/applications')
            ->assertJsonPath('data.0.state', 'in_process')
            ->assertJsonPath('data.0.can_withdraw', true)
            ->assertJsonPath('data.0.interviews.0.status', 'done');

        // Sigue en proceso hasta que la empresa decida.
        $this->travel(10)->days();
        $this->as($this->owner)->getJson("/api/company/interviews/applications/{$id}")->assertJsonPath('data.state', 'in_process');
    }

    // ── Agendar otra, reprogramar, cancelar ──────────────────────

    public function test_schedule_another_interview_returns_to_interview_state(): void
    {
        $ana = $this->student();
        $id = $this->withFirstInterview($ana, days: 1);
        $this->travel(2)->days();

        $this->as($this->owner)->postJson("/api/company/interviews/applications/{$id}", $this->interviewData(5, [
            'modality' => 'presencial', 'location' => 'Oficina central, San Salvador', 'meeting_url' => 'https://ignorado.example.com',
        ]))
            ->assertOk()
            ->assertJsonPath('data.state', 'interview')
            ->assertJsonCount(2, 'data.interviews')
            ->assertJsonPath('data.interviews.0.status', 'done')
            ->assertJsonPath('data.interviews.1.status', 'upcoming')
            ->assertJsonPath('data.interviews.1.location', 'Oficina central, San Salvador')
            ->assertJsonPath('data.interviews.1.meeting_url', null);

        // (No se cuentan los envíos: en los tests los avisos "después de responder" se acumulan
        // entre peticiones del mismo test.)
        Notification::assertSentTo($ana, InterviewNotification::class, fn ($n) => $n->event === InterviewNotification::SCHEDULED && $n->interview->modality === 'presencial');

        // Presencial sin ubicación, o en el pasado: no.
        $this->as($this->owner)->postJson("/api/company/interviews/applications/{$id}", $this->interviewData(5, ['modality' => 'presencial']))
            ->assertUnprocessable()->assertJsonValidationErrors(['location']);
        $this->as($this->owner)->postJson("/api/company/interviews/applications/{$id}", $this->interviewData(-1))
            ->assertUnprocessable()->assertJsonValidationErrors(['scheduled_at']);
    }

    public function test_first_interview_is_only_given_from_candidates(): void
    {
        $id = $this->apply($this->student(), $this->offer());

        $this->as($this->owner)->postJson("/api/company/interviews/applications/{$id}", $this->interviewData())->assertNotFound();
        $this->as($this->owner)->getJson("/api/company/interviews/applications/{$id}")->assertNotFound();
    }

    public function test_reschedule_only_upcoming_interviews(): void
    {
        $ana = $this->student();
        $id = $this->withFirstInterview($ana, days: 2);
        $interviewId = $this->as($this->owner)->getJson('/api/company/interviews')->json('data.0.id');

        $this->as($this->owner)->putJson("/api/company/interviews/{$interviewId}", $this->interviewData(4, ['notes' => 'Nueva hora']))
            ->assertOk()
            ->assertJsonPath('data.interviews.0.rescheduled', true)
            ->assertJsonPath('data.interviews.0.notes', 'Nueva hora');
        Notification::assertSentTo($ana, InterviewNotification::class, fn ($n) => $n->event === InterviewNotification::RESCHEDULED);

        // Ya realizada: no se reprograma ni se cancela.
        $this->travel(5)->days();
        $this->as($this->owner)->putJson("/api/company/interviews/{$interviewId}", $this->interviewData(4))->assertConflict();
        $this->as($this->owner)->patchJson("/api/company/interviews/{$interviewId}/cancel")->assertConflict();
        $this->as($this->owner)->getJson("/api/company/interviews/applications/{$id}")->assertJsonPath('data.state', 'in_process');
    }

    public function test_cancel_returns_to_reviewing_without_other_interviews_and_emails_the_student(): void
    {
        $ana = $this->student();
        $id = $this->withFirstInterview($ana);
        $interviewId = $this->as($this->owner)->getJson('/api/company/interviews')->json('data.0.id');

        $this->as($this->owner)->patchJson("/api/company/interviews/{$interviewId}/cancel", ['reason' => '  Se enfermó el entrevistador  '])
            ->assertOk()
            ->assertJsonPath('data.state', 'reviewing') // sin otra entrevista vuelve a En revisión
            ->assertJsonPath('data.interviews.0.status', 'cancelled')
            ->assertJsonPath('data.interviews.0.cancel_reason', 'Se enfermó el entrevistador');
        Notification::assertSentTo($ana, InterviewNotification::class, fn ($n) => $n->event === InterviewNotification::CANCELLED);

        $this->as($this->owner)->patchJson("/api/company/interviews/{$interviewId}/cancel")->assertConflict();
        $this->as($ana)->getJson('/api/student/applications')
            ->assertJsonPath('data.0.state', 'reviewing')
            ->assertJsonPath('data.0.interviews.0.status', 'cancelled');

        // Fuera de la etapa de entrevistas no se gestiona desde Entrevistas: se invita otra vez desde Candidatos.
        $this->as($this->owner)->postJson("/api/company/interviews/applications/{$id}", $this->interviewData(1))->assertConflict();
        $this->as($this->owner)->patchJson("/api/company/interviews/applications/{$id}/status", ['state' => 'selected'])->assertConflict();
        $this->as($this->owner)->patchJson("/api/company/applications/{$id}/status", ['state' => 'interview', ...$this->interviewData(1)])
            ->assertOk()->assertJsonPath('data.state', 'interview');

        // Con una realizada antes, cancelar la pendiente la deja "En proceso".
        $this->travel(2)->days();
        $panel = $this->as($this->owner)->postJson("/api/company/interviews/applications/{$id}", $this->interviewData(2))
            ->assertOk()->assertJsonPath('data.state', 'interview')->json('data');
        $this->as($this->owner)->patchJson('/api/company/interviews/'.$panel['interviews'][2]['id'].'/cancel')
            ->assertOk()->assertJsonPath('data.state', 'in_process');
    }

    public function test_decide_from_interviews_uses_slots_and_is_final(): void
    {
        $ana = $this->student();
        $id = $this->withFirstInterview($ana, $this->offer(['slots' => 1]));

        $this->as($this->owner)->patchJson("/api/company/interviews/applications/{$id}/status", ['state' => 'selected'])
            ->assertOk()
            ->assertJsonPath('data.state', 'selected')
            ->assertJsonPath('data.offer.remaining_slots', 0);
        Notification::assertSentTo($ana, ApplicationStatusNotification::class);

        $this->as($this->owner)->patchJson("/api/company/interviews/applications/{$id}/status", ['state' => 'rejected'])->assertConflict();
        $this->as($this->owner)->postJson("/api/company/interviews/applications/{$id}", $this->interviewData())->assertConflict();
    }

    // ── Permisos ─────────────────────────────────────────────────

    public function test_each_action_needs_its_permission(): void
    {
        $id = $this->withFirstInterview($this->student());
        $interviewId = $this->as($this->owner)->getJson('/api/company/interviews')->json('data.0.id');

        // Solo ver: lista y panel, nada más.
        $viewer = $this->member('ver@acme.sv', [P::INTERVIEWS_VIEW]);
        $this->as($viewer)->getJson('/api/company/interviews')->assertOk();
        $this->as($viewer)->getJson("/api/company/interviews/applications/{$id}")->assertOk();
        $this->as($viewer)->postJson("/api/company/interviews/applications/{$id}", $this->interviewData())->assertForbidden();
        $this->as($viewer)->putJson("/api/company/interviews/{$interviewId}", $this->interviewData())->assertForbidden();
        $this->as($viewer)->patchJson("/api/company/interviews/{$interviewId}/cancel")->assertForbidden();
        $this->as($viewer)->patchJson("/api/company/interviews/applications/{$id}/status", ['state' => 'rejected'])->assertForbidden();
        $this->as($viewer)->getJson("/api/company/interviews/applications/{$id}/notes")->assertForbidden();

        // Gestionar entrevistas no da la primera entrevista (eso es de Candidatos).
        $manager = $this->member('gestor@acme.sv', [P::INTERVIEWS_MANAGE]);
        $nuevo = $this->apply($this->student('b@ues.edu.sv'), $this->offer(['title' => 'Otra oferta']));
        $this->as($manager)->patchJson("/api/company/applications/{$nuevo}/status", ['state' => 'interview', ...$this->interviewData()])->assertForbidden();
        $this->as($manager)->putJson("/api/company/interviews/{$interviewId}", $this->interviewData(5))->assertOk();

        // Sin ningún permiso de Entrevistas.
        $none = $this->member('nada@acme.sv', [P::APPLICATIONS_VIEW]);
        $this->as($none)->getJson('/api/company/interviews')->assertForbidden();
    }

    public function test_note_permissions_require_viewing_interviews(): void
    {
        $this->assertSame(
            [P::INTERVIEWS_VIEW, P::NOTES_VIEW, P::NOTES_CREATE],
            P::normalize([P::NOTES_CREATE]),
        );
    }

    // ── Apuntes ──────────────────────────────────────────────────

    public function test_notes_are_shared_across_offers_and_hidden_from_others(): void
    {
        $ana = $this->student();
        $first = $this->withFirstInterview($ana, $this->offer());
        $second = $this->withFirstInterview($ana, $this->offer(['title' => 'Analista QA']));
        $writer = $this->member('rrhh@acme.sv', [P::NOTES_CREATE]);

        $this->as($writer)->postJson("/api/company/interviews/applications/{$first}/notes", ['body' => '  Muy puntual.  ', 'rating' => 4])
            ->assertCreated()
            ->assertJsonPath('data.body', 'Muy puntual.')
            ->assertJsonPath('data.rating', 4)
            ->assertJsonPath('data.author', 'Rrhh Prueba')
            ->assertJsonPath('data.offer.title', 'Desarrollador Junior')
            ->assertJsonPath('data.mine', true);

        // Se ve también desde la otra postulación a la misma empresa.
        $this->as($this->owner)->getJson("/api/company/interviews/applications/{$second}/notes")
            ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.mine', false);

        // Validaciones.
        $this->as($writer)->postJson("/api/company/interviews/applications/{$first}/notes", ['body' => '', 'rating' => 6])
            ->assertUnprocessable()->assertJsonValidationErrors(['body', 'rating']);

        // Sin entrevistas no se escriben apuntes; otra empresa no los ve.
        $sinEntrevista = $this->apply($this->student('b@ues.edu.sv'), $this->offer(['title' => 'Tercera']));
        $this->as($writer)->postJson("/api/company/interviews/applications/{$sinEntrevista}/notes", ['body' => 'Hola'])->assertNotFound();
        [, $other] = $this->makeCompany('Otra');
        $this->as($other)->getJson("/api/company/interviews/applications/{$first}/notes")->assertNotFound();

        // El estudiante no recibe apuntes en sus postulaciones.
        $this->assertStringNotContainsString('Muy puntual', $this->as($ana)->getJson('/api/student/applications')->getContent());
    }

    public function test_only_the_author_edits_and_the_author_or_owner_deletes(): void
    {
        $id = $this->withFirstInterview($this->student());
        $author = $this->member('autor@acme.sv', [P::NOTES_CREATE, P::NOTES_UPDATE, P::NOTES_DELETE]);
        $colleague = $this->member('colega@acme.sv', [P::NOTES_UPDATE, P::NOTES_DELETE]);

        $noteId = $this->as($author)->postJson("/api/company/interviews/applications/{$id}/notes", ['body' => 'Primer apunte'])->json('data.id');

        $this->as($colleague)->putJson("/api/company/notes/{$noteId}", ['body' => 'Cambiado'])->assertForbidden();
        $this->as($colleague)->deleteJson("/api/company/notes/{$noteId}")->assertForbidden();

        $this->as($author)->putJson("/api/company/notes/{$noteId}", ['body' => 'Corregido', 'rating' => 3])
            ->assertOk()->assertJsonPath('data.body', 'Corregido')->assertJsonPath('data.rating', 3);

        // El owner puede borrar el de cualquiera (pero no editarlo).
        $this->as($this->owner)->putJson("/api/company/notes/{$noteId}", ['body' => 'Del owner'])->assertForbidden();
        $this->as($this->owner)->deleteJson("/api/company/notes/{$noteId}")->assertNoContent();
        $this->as($author)->getJson("/api/company/interviews/applications/{$id}/notes")->assertJsonCount(0, 'data');
    }
}
