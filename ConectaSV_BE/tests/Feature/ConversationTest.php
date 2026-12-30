<?php

namespace Tests\Feature;

use App\Events\ConversationUpdated;
use App\Models\Application;
use App\Models\ApplicationState;
use App\Models\Career;
use App\Models\Company;
use App\Models\CompanyRole;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\Offer;
use App\Models\OfferStatus;
use App\Models\OfferType;
use App\Models\Sector;
use App\Models\User;
use App\Models\UserRole;
use App\Support\CompanyPermission as P;
use Database\Seeders\CareerSeeder;
use Database\Seeders\CatalogSeeder;
use Database\Seeders\StudyAreaSeeder;
use Database\Seeders\UniversitySeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Exceptions;
use RuntimeException;
use Tests\TestCase;

/** Mensajes entre empresa y estudiante: quién escribe, quién ve, sin leer, "Visto" y avisos en vivo. */
class ConversationTest extends TestCase
{
    use RefreshDatabase;

    private Company $company;

    private User $owner;

    private User $student;

    private Application $application;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([CatalogSeeder::class, UniversitySeeder::class, StudyAreaSeeder::class, CareerSeeder::class]);

        [$this->company, $this->owner] = $this->makeCompany('ACME');
        $this->student = $this->makeStudent('ana@ues.edu.sv', 'Ana');
        $this->application = $this->makeApplication($this->company, $this->student);
    }

    // ── Ayudantes ────────────────────────────────────────────────

    private function makeUser(string $role, string $email, string $name): User
    {
        return User::create([
            'role_id' => UserRole::where('name', $role)->firstOrFail()->id,
            'first_name' => $name, 'first_surname' => 'Prueba', 'email' => $email, 'password' => 'secreto123',
        ]);
    }

    /** @return array{Company, User} */
    private function makeCompany(string $name): array
    {
        $company = Company::create(['sector_id' => Sector::first()->id, 'name' => $name, 'contact_number' => '22901234', 'status' => Company::APPROVED]);
        $user = $this->makeUser(UserRole::COMPANY, strtolower($name).'@empresa.sv', 'Dueño');
        $company->members()->create(['user_id' => $user->id, 'company_role_id' => CompanyRole::idOf(CompanyRole::OWNER)]);

        return [$company, $user];
    }

    private function member(string $name, array $permissions): User
    {
        $user = $this->makeUser(UserRole::COMPANY, strtolower($name).'@empresa.sv', $name);
        $this->company->members()->create([
            'user_id' => $user->id, 'company_role_id' => CompanyRole::idOf(CompanyRole::MEMBER),
            'team_role_id' => $this->company->teamRoles()->create(['name' => "Rol {$name}", 'permissions' => P::normalize($permissions)])->id,
        ]);

        return $user;
    }

    private function makeStudent(string $email, string $name): User
    {
        $user = $this->makeUser(UserRole::STUDENT, $email, $name);
        $career = Career::first();
        $user->studentProfile()->create(['university_id' => $career->university_id, 'career_id' => $career->id, 'student_code' => strtoupper(substr(md5($email), 0, 7))]);

        return $user;
    }

    private function makeApplication(Company $company, User $student, string $title = 'Desarrollador Junior'): Application
    {
        $offer = Offer::create([
            'company_id' => $company->id, 'offer_type_id' => OfferType::idOf(OfferType::JOB),
            'offer_status_id' => OfferStatus::idOf(OfferStatus::PUBLISHED), 'title' => $title,
            'description' => 'Apoyo en el desarrollo de aplicaciones web.', 'modality' => 'remoto', 'hours_per_week' => 40,
            'start_date' => today()->addMonth(), 'application_deadline' => today()->addWeeks(2), 'slots' => 2, 'published_at' => now(),
        ]);

        return Application::create([
            'offer_id' => $offer->id, 'student_profile_id' => $student->studentProfile->id,
            'application_state_id' => ApplicationState::idOf(ApplicationState::PENDING),
        ]);
    }

    private function as(User $user): self
    {
        return $this->withToken($user->createToken('api')->plainTextToken);
    }

    /** La empresa escribe sobre la postulación; devuelve el mensaje (con conversation_id). */
    private function companyWrites(string $body, ?User $by = null, ?Application $application = null): array
    {
        $id = ($application ?? $this->application)->id;

        return $this->as($by ?? $this->owner)->postJson("/api/company/applications/{$id}/messages", ['body' => $body])
            ->assertCreated()->json('data');
    }

    private function studentWrites(int $conversationId, string $body): array
    {
        return $this->as($this->student)->postJson("/api/student/conversations/{$conversationId}/messages", ['body' => $body])
            ->assertCreated()->json('data');
    }

    private function unread(User $user): int
    {
        $prefix = $user->companyMember ? 'company' : 'student';

        return $this->as($user)->getJson("/api/{$prefix}/conversations/unread")->assertOk()->json('data.total');
    }

    // ── Abrir y responder ────────────────────────────────────────

    public function test_company_opens_the_conversation_and_student_replies(): void
    {
        $this->as($this->owner)->getJson("/api/company/applications/{$this->application->id}/conversation")
            ->assertOk()->assertJsonPath('data.id', null)->assertJsonPath('data.name', 'Ana Prueba');

        $first = $this->companyWrites('  Hola Ana  ');
        $this->assertSame('Hola Ana', $first['body']);
        $this->assertTrue($first['mine']);
        $id = $first['conversation_id'];

        $this->as($this->student)->getJson('/api/student/conversations')->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'ACME')
            ->assertJsonPath('data.0.offer.title', 'Desarrollador Junior')
            ->assertJsonPath('data.0.unread', 1)
            ->assertJsonPath('data.0.last_message.sender', 'Dueño Prueba')
            ->assertJsonPath('data.0.last_message.ours', false);

        $this->studentWrites($id, 'Hola, gracias');

        $this->as($this->owner)->getJson("/api/company/conversations/{$id}")->assertOk()
            ->assertJsonPath('data.messages.*.body', ['Hola Ana', 'Hola, gracias'])
            ->assertJsonPath('data.messages.0.ours', true)
            ->assertJsonPath('data.messages.1.ours', false)
            ->assertJsonPath('data.has_more', false);
    }

    public function test_second_company_message_reuses_the_conversation(): void
    {
        $a = $this->companyWrites('Uno');
        $b = $this->companyWrites('Dos');

        $this->assertSame($a['conversation_id'], $b['conversation_id']);
        $this->assertSame(1, Conversation::count());
    }

    public function test_student_cannot_open_a_conversation(): void
    {
        $this->as($this->student)->postJson("/api/company/applications/{$this->application->id}/messages", ['body' => 'Hola'])->assertForbidden();
        $this->as($this->student)->postJson("/api/student/applications/{$this->application->id}/messages", ['body' => 'Hola'])->assertNotFound();
    }

    public function test_body_is_required_and_limited(): void
    {
        $url = "/api/company/applications/{$this->application->id}/messages";
        $this->as($this->owner)->postJson($url, ['body' => '   '])->assertUnprocessable()->assertJsonValidationErrors('body');
        $this->as($this->owner)->postJson($url, ['body' => str_repeat('a', Message::MAX_LENGTH + 1)])->assertUnprocessable();
        $this->as($this->owner)->postJson($url, ['body' => str_repeat('ñ', Message::MAX_LENGTH)])->assertCreated();
    }

    public function test_messages_are_paged_backwards(): void
    {
        $id = $this->companyWrites('Mensaje 1')['conversation_id'];
        foreach (range(2, 35) as $n) {
            Message::create(['conversation_id' => $id, 'sender_id' => $this->owner->id, 'from_company' => true, 'body' => "Mensaje {$n}"]);
        }

        $page = $this->as($this->student)->getJson("/api/student/conversations/{$id}")->assertOk()
            ->assertJsonCount(30, 'data.messages')->assertJsonPath('data.has_more', true)
            ->assertJsonPath('data.messages.0.body', 'Mensaje 6')->assertJsonPath('data.messages.29.body', 'Mensaje 35');

        $this->getJson("/api/student/conversations/{$id}?before=".$page->json('data.messages.0.id'))->assertOk()
            ->assertJsonCount(5, 'data.messages')->assertJsonPath('data.has_more', false)
            ->assertJsonPath('data.messages.0.body', 'Mensaje 1');
    }

    // ── Solo lectura ─────────────────────────────────────────────

    public function test_closed_process_is_read_only_and_selected_stays_open(): void
    {
        $id = $this->companyWrites('Hola')['conversation_id'];

        foreach (Conversation::CLOSED_STATES as $state) {
            $this->application->update(['application_state_id' => ApplicationState::idOf($state)]);
            $this->as($this->owner)->postJson("/api/company/conversations/{$id}/messages", ['body' => 'x'])->assertConflict();
            $this->as($this->student)->postJson("/api/student/conversations/{$id}/messages", ['body' => 'x'])->assertConflict();
            $this->as($this->student)->getJson("/api/student/conversations/{$id}")->assertOk()->assertJsonPath('data.conversation.closed', true);
        }

        $this->application->update(['application_state_id' => ApplicationState::idOf(ApplicationState::SELECTED)]);
        $this->studentWrites($id, 'Gracias por seleccionarme');
        $this->assertSame(2, Message::count());
    }

    // ── Permisos y privacidad ────────────────────────────────────

    public function test_permissions_of_company_members(): void
    {
        $id = $this->companyWrites('Hola')['conversation_id'];
        $sinPermiso = $this->member('Luis', [P::APPLICATIONS_VIEW]);
        $lector = $this->member('Marta', [P::MESSAGES_VIEW]);
        $redactor = $this->member('Pedro', [P::MESSAGES_SEND]);

        $this->as($sinPermiso)->getJson('/api/company/conversations')->assertForbidden();
        $this->as($sinPermiso)->getJson('/api/company/conversations/unread')->assertForbidden();
        $this->as($sinPermiso)->getJson("/api/company/conversations/{$id}")->assertForbidden();

        $this->as($lector)->getJson("/api/company/conversations/{$id}")->assertOk();
        $this->as($lector)->postJson("/api/company/conversations/{$id}/messages", ['body' => 'x'])->assertForbidden();
        $this->as($lector)->postJson("/api/company/applications/{$this->application->id}/messages", ['body' => 'x'])->assertForbidden();

        $this->companyWrites('Soy Pedro', $redactor);
        $this->as($this->owner)->getJson("/api/company/conversations/{$id}")
            ->assertJsonPath('data.messages.1.sender', 'Pedro Prueba')
            ->assertJsonPath('data.messages.1.ours', true)->assertJsonPath('data.messages.1.mine', false);
    }

    public function test_conversations_of_others_do_not_exist(): void
    {
        $id = $this->companyWrites('Hola')['conversation_id'];
        [, $otherOwner] = $this->makeCompany('Otra');
        $otherStudent = $this->makeStudent('beto@ues.edu.sv', 'Beto');
        $admin = $this->makeUser(UserRole::ADMIN, 'admin@conecta.sv', 'Admin');

        foreach ([[$otherOwner, 'company'], [$otherStudent, 'student']] as [$user, $prefix]) {
            $this->as($user)->getJson("/api/{$prefix}/conversations")->assertOk()->assertJsonCount(0, 'data');
            $this->as($user)->getJson("/api/{$prefix}/conversations/{$id}")->assertNotFound();
            $this->as($user)->postJson("/api/{$prefix}/conversations/{$id}/messages", ['body' => 'x'])->assertNotFound();
            $this->as($user)->postJson("/api/{$prefix}/conversations/{$id}/read", ['message_id' => 1])->assertNotFound();
        }
        $this->as($otherOwner)->getJson("/api/company/applications/{$this->application->id}/conversation")->assertNotFound();
        $this->as($otherOwner)->postJson("/api/company/applications/{$this->application->id}/messages", ['body' => 'x'])->assertNotFound();
        $this->as($admin)->getJson("/api/company/conversations/{$id}")->assertForbidden();
        $this->as($admin)->getJson("/api/student/conversations/{$id}")->assertForbidden();
    }

    // ── Sin leer y "Visto" ───────────────────────────────────────

    public function test_unread_and_seen_for_the_student(): void
    {
        $this->companyWrites('Uno');
        $last = $this->companyWrites('Dos');
        $id = $last['conversation_id'];
        $this->assertSame(2, $this->unread($this->student));
        $this->assertSame(0, $this->unread($this->owner));

        $this->as($this->student)->postJson("/api/student/conversations/{$id}/read", ['message_id' => $last['id']])->assertNoContent();
        $this->assertSame(0, $this->unread($this->student));
        $this->as($this->owner)->getJson("/api/company/conversations/{$id}")->assertJsonPath('data.conversation.seen_message_id', $last['id']);

        // Una petición atrasada (con un mensaje anterior) no desmarca lo leído.
        $this->as($this->student)->postJson("/api/student/conversations/{$id}/read", ['message_id' => $last['id'] - 1])->assertNoContent();
        $this->assertSame(0, $this->unread($this->student));
    }

    public function test_company_unread_is_per_member_until_someone_replies(): void
    {
        $lector = $this->member('Marta', [P::MESSAGES_VIEW]);
        $id = $this->companyWrites('Hola')['conversation_id'];
        $reply = $this->studentWrites($id, 'Tengo una duda');
        $this->assertSame(1, $this->unread($this->owner));
        $this->assertSame(1, $this->unread($lector));

        // Marta lo abre: para el estudiante ya está "Visto", pero al owner le sigue pendiente.
        $this->as($lector)->postJson("/api/company/conversations/{$id}/read", ['message_id' => $reply['id']])->assertNoContent();
        $this->assertSame(0, $this->unread($lector));
        $this->assertSame(1, $this->unread($this->owner));
        $this->as($this->student)->getJson("/api/student/conversations/{$id}")->assertJsonPath('data.conversation.seen_message_id', $reply['id']);

        // Alguien responde: deja de estar pendiente para todo el equipo.
        $this->companyWrites('Te explico', $this->member('Pedro', [P::MESSAGES_SEND]));
        $this->assertSame(0, $this->unread($this->owner));
    }

    // ── Lista ────────────────────────────────────────────────────

    public function test_list_is_ordered_by_last_message_and_searchable(): void
    {
        $beto = $this->makeStudent('beto@ues.edu.sv', 'Beto');
        $otra = $this->makeApplication($this->company, $beto, 'Diseño 100% Remoto');
        $this->companyWrites('Hola Ana');
        $this->travel(1)->minutes();
        $this->companyWrites('Hola Beto', null, $otra);

        $names = fn (string $query = '') => $this->as($this->owner)->getJson('/api/company/conversations'.$query)->assertOk()->json('data.*.name');
        $this->assertSame(['Beto Prueba', 'Ana Prueba'], $names());
        $this->assertSame(['Ana Prueba'], $names('?search=ANA'));
        $this->assertSame(['Beto Prueba'], $names('?search='.urlencode('100%')));
        $this->assertSame([], $names('?search=nadie'));
        $this->assertSame([], $names('?search='.urlencode('a_a')));
        $this->assertSame([], $names('?search='.urlencode("!'\\")));

        $this->as($this->student)->getJson('/api/student/conversations?search=acm')->assertJsonCount(1, 'data');
    }

    // ── Tiempo real ──────────────────────────────────────────────

    public function test_broadcasts_to_both_inboxes_without_the_text(): void
    {
        Event::fake([ConversationUpdated::class]);
        $message = $this->companyWrites('Texto privado');

        Event::assertDispatched(ConversationUpdated::class, function (ConversationUpdated $e) use ($message) {
            $channels = array_map(fn ($c) => $c->name, $e->broadcastOn());

            return $channels === ["private-company.{$this->company->id}.messages", "private-student.{$this->student->studentProfile->id}.messages"]
                && $e->broadcastWith() === ['conversation_id' => $message['conversation_id'], 'type' => 'message', 'from_company' => true];
        });

        $this->as($this->student)->postJson("/api/student/conversations/{$message['conversation_id']}/read", ['message_id' => $message['id']]);
        Event::assertDispatched(ConversationUpdated::class, fn ($e) => $e->type === 'read' && ! $e->fromCompany);
    }

    public function test_message_is_saved_even_if_the_realtime_server_is_down(): void
    {
        Exceptions::fake();
        Event::listen(ConversationUpdated::class, fn () => throw new RuntimeException('Reverb apagado'));

        $this->companyWrites('Hola');
        $this->assertSame(1, Message::count());
        Exceptions::assertReported(RuntimeException::class); // se registra, pero no llega al usuario
    }

    public function test_only_the_right_people_can_listen_to_each_channel(): void
    {
        config([
            'broadcasting.default' => 'reverb',
            'broadcasting.connections.reverb.key' => 'k', 'broadcasting.connections.reverb.secret' => 's', 'broadcasting.connections.reverb.app_id' => 'a',
        ]);
        require base_path('routes/channels.php'); // los canales se registran por conexión

        $company = "private-company.{$this->company->id}.messages";
        $student = "private-student.{$this->student->studentProfile->id}.messages";
        [, $otherOwner] = $this->makeCompany('Otra');
        $listen = fn (User $user, string $channel) => $this->as($user)
            ->postJson('/api/broadcasting/auth', ['socket_id' => '1234.5678', 'channel_name' => $channel]);

        $listen($this->owner, $company)->assertOk();
        $listen($this->member('Marta', [P::MESSAGES_VIEW]), $company)->assertOk();
        $listen($this->student, $student)->assertOk();

        $listen($this->member('Luis', [P::APPLICATIONS_VIEW]), $company)->assertForbidden();
        $listen($otherOwner, $company)->assertForbidden();
        $listen($this->student, $company)->assertForbidden();
        $listen($this->owner, $student)->assertForbidden();
        $listen($this->makeStudent('beto@ues.edu.sv', 'Beto'), $student)->assertForbidden();

        $this->forgetSession();
        $this->flushHeaders()->postJson('/api/broadcasting/auth', ['socket_id' => '1234.5678', 'channel_name' => $company])->assertUnauthorized();
    }
}
