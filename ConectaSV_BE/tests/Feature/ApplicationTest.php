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
use App\Support\CompanyPermission;
use Database\Seeders\CareerSeeder;
use Database\Seeders\CatalogSeeder;
use Database\Seeders\StudyAreaSeeder;
use Database\Seeders\TagCategorySeeder;
use Database\Seeders\TagSeeder;
use Database\Seeders\UniversitySeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

/** Postulaciones: el estudiante postula y se retira; la empresa revisa, entrevista y decide. */
class ApplicationTest extends TestCase
{
    use RefreshDatabase;

    private User $owner;

    private User $recruiter;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([
            CatalogSeeder::class, UniversitySeeder::class, StudyAreaSeeder::class,
            TagCategorySeeder::class, TagSeeder::class, CareerSeeder::class,
        ]);
        Notification::fake();

        [$company, $this->owner] = $this->makeCompany('ACME');
        $this->recruiter = $this->makeUser(UserRole::COMPANY, 'reclutador@acme.sv');
        $company->members()->create([
            'user_id' => $this->recruiter->id,
            'company_role_id' => CompanyRole::where('name', CompanyRole::MEMBER)->firstOrFail()->id,
            'team_role_id' => $company->teamRoles()->create(['name' => 'Reclutador', 'permissions' => [CompanyPermission::APPLICATIONS_VIEW, CompanyPermission::APPLICATIONS_MANAGE]])->id,
        ]);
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
    private function makeCompany(string $name): array
    {
        $company = Company::create(['sector_id' => Sector::first()->id, 'name' => $name, 'contact_number' => '22901234', 'status' => Company::APPROVED]);
        $user = $this->makeUser(UserRole::COMPANY, strtolower($name).'@empresa.sv');
        $company->members()->create(['user_id' => $user->id, 'company_role_id' => CompanyRole::where('name', CompanyRole::OWNER)->firstOrFail()->id]);

        return [$company, $user];
    }

    private function as(User $user): self
    {
        // Sanctum recuerda al usuario entre peticiones del mismo test; se olvida para cambiar de usuario.
        $this->app['auth']->forgetGuards();

        return $this->withToken($user->createToken('api')->plainTextToken);
    }

    /** Publica una oferta de ACME y devuelve su id. */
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

    private function student(string $email = 'ana@ues.edu.sv', int $tags = 2): User
    {
        $user = $this->makeUser(UserRole::STUDENT, $email);
        $career = Career::first();
        $profile = $user->studentProfile()->create([
            'university_id' => $career->university_id, 'career_id' => $career->id, 'student_code' => strtoupper(substr(md5($email), 0, 7)),
        ]);
        $profile->tags()->sync(Tag::orderBy('id')->take($tags)->pluck('id'));

        return $user;
    }

    private function apply(User $student, int $offerId, ?string $letter = null): int
    {
        return $this->as($student)->postJson('/api/student/applications', ['offer_id' => $offerId, 'cover_letter' => $letter])
            ->assertCreated()->json('data.id');
    }

    private function interview(): array
    {
        return ['state' => 'interview', 'modality' => 'virtual', 'meeting_url' => 'https://meet.example.com/abc', 'scheduled_at' => now()->addDays(3)->toIso8601String()];
    }

    // ── Estudiante ───────────────────────────────────────────────

    public function test_student_applies_once_and_sees_it_in_explore_and_my_applications(): void
    {
        $offerId = $this->offer();
        $ana = $this->student();

        $this->as($ana)->postJson('/api/student/applications', ['offer_id' => $offerId, 'cover_letter' => '  Me interesa mucho.  '])
            ->assertCreated()
            ->assertJsonPath('data.state', 'pending')
            ->assertJsonPath('data.cover_letter', 'Me interesa mucho.')
            ->assertJsonPath('data.offer.company.name', 'ACME');

        $this->as($ana)->postJson('/api/student/applications', ['offer_id' => $offerId])->assertConflict();

        // Explorar trae los datos de la empresa para el detalle...
        $otherId = $this->offer();
        $this->as($ana)->getJson('/api/student/offers')
            ->assertJsonPath('data.0.company.sector', Sector::first()->name);
        // ...pero ya no la oferta a la que postuló: esa solo está en Mis postulaciones.
        $this->assertSame([$otherId], array_column($this->as($ana)->getJson('/api/student/offers')->json('data'), 'id'));
        $this->as($ana)->getJson('/api/student/applications')->assertJsonCount(1, 'data')->assertJsonPath('data.0.can_withdraw', true);

        $this->as($ana)->postJson('/api/student/applications', ['offer_id' => $offerId, 'cover_letter' => str_repeat('a', 1001)])
            ->assertUnprocessable()->assertJsonValidationErrors(['cover_letter']);
    }

    public function test_my_applications_mark_the_offer_skills_the_student_has(): void
    {
        $offerId = $this->offer(); // pide las 4 primeras habilidades
        $ana = $this->student(tags: 2); // tiene las 2 primeras
        $this->apply($ana, $offerId);

        $deAna = Tag::orderBy('id')->take(2)->pluck('id')->all();
        $this->as($ana)->getJson('/api/student/applications')
            ->assertJsonPath('data.0.offer.matched_tag_ids', $deAna);

        // Se calcula con su perfil actual: si agrega otra que pide la oferta, ya sale marcada.
        $ana->studentProfile->tags()->sync(Tag::orderBy('id')->take(3)->pluck('id'));
        $this->as($ana)->getJson('/api/student/applications')
            ->assertJsonCount(3, 'data.0.offer.matched_tag_ids');
    }

    public function test_offers_of_a_company_left_without_members_are_hidden(): void
    {
        $offerId = $this->offer();
        $ana = $this->student();
        $this->as($ana)->getJson('/api/student/offers')->assertJsonCount(1, 'data');

        // Miembros borrados directo en la base: la empresa queda sin nadie hasta la limpieza.
        DB::table('users')->whereIn('id', [$this->owner->id, $this->recruiter->id])->delete();

        $this->as($ana)->getJson('/api/student/offers')->assertJsonCount(0, 'data');
        $this->as($ana)->postJson('/api/student/applications', ['offer_id' => $offerId])->assertConflict();
    }

    public function test_cannot_apply_to_drafts_or_closed_offers(): void
    {
        $draftId = $this->offer(['publish' => false]);
        $closedId = $this->offer();
        $this->as($this->owner)->patchJson("/api/company/offers/{$closedId}/status", ['action' => 'close'])->assertOk();
        $ana = $this->student();

        $this->as($ana)->postJson('/api/student/applications', ['offer_id' => $draftId])->assertConflict();
        $this->as($ana)->postJson('/api/student/applications', ['offer_id' => $closedId])->assertConflict();
    }

    public function test_student_withdraws_while_in_progress_and_cannot_apply_again(): void
    {
        $offerId = $this->offer();
        $ana = $this->student();
        $id = $this->apply($ana, $offerId);

        $this->as($ana)->patchJson("/api/student/applications/{$id}/withdraw")
            ->assertOk()->assertJsonPath('data.state', 'withdrawn')->assertJsonPath('data.can_withdraw', false);
        $this->as($ana)->patchJson("/api/student/applications/{$id}/withdraw")->assertConflict();
        $this->as($ana)->postJson('/api/student/applications', ['offer_id' => $offerId])->assertConflict();

        // Otro estudiante no puede tocarla.
        $this->as($this->student('beto@ues.edu.sv'))->patchJson("/api/student/applications/{$id}/withdraw")->assertNotFound();
    }

    // ── Empresa ──────────────────────────────────────────────────

    public function test_candidates_are_sorted_by_match_descending(): void
    {
        $offerId = $this->offer(); // pide 4 habilidades
        $this->apply($this->student('poca@ues.edu.sv', 1), $offerId);   // 25 %
        $this->apply($this->student('mucha@ues.edu.sv', 4), $offerId);  // 100 %
        $this->apply($this->student('media@ues.edu.sv', 2), $offerId);  // 50 %

        $this->as($this->owner)->getJson('/api/company/applications')
            ->assertOk()
            ->assertJsonPath('data.0.match', 100)
            ->assertJsonPath('data.1.match', 50)
            ->assertJsonPath('data.2.match', 25);
    }

    public function test_opening_a_pending_application_marks_it_as_reviewing_and_hides_contact(): void
    {
        $offerId = $this->offer();
        $id = $this->apply($this->student(), $offerId, 'Hola');

        $this->as($this->recruiter)->getJson('/api/company/applications')
            ->assertOk()
            ->assertJsonPath('data.0.state', 'pending')
            ->assertJsonPath('data.0.match', 50)
            ->assertJsonPath('data.0.offer.status', 'published')
            ->assertJsonPath('data.0.student.email', null)
            ->assertJsonPath('meta.counts.pending', 1);

        $this->as($this->recruiter)->getJson("/api/company/applications/{$id}")
            ->assertOk()->assertJsonPath('data.state', 'reviewing')->assertJsonPath('data.cover_letter', 'Hola');

        // Otra empresa no la ve.
        [, $other] = $this->makeCompany('Otra');
        $this->as($other)->getJson("/api/company/applications/{$id}")->assertNotFound();
        $this->as($other)->getJson('/api/company/applications')->assertJsonCount(0, 'data');
    }

    public function test_interview_requires_link_and_date_shows_contact_and_emails_the_student(): void
    {
        $ana = $this->student();
        $id = $this->apply($ana, $this->offer());

        $this->as($this->owner)->patchJson("/api/company/applications/{$id}/status", ['state' => 'interview'])
            ->assertUnprocessable()->assertJsonValidationErrors(['modality', 'scheduled_at']);

        // Virtual pide enlace; presencial, ubicación.
        $this->as($this->owner)->patchJson("/api/company/applications/{$id}/status", [...$this->interview(), 'meeting_url' => ''])
            ->assertUnprocessable()->assertJsonValidationErrors(['meeting_url']);
        $this->as($this->owner)->patchJson("/api/company/applications/{$id}/status", [...$this->interview(), 'modality' => 'presencial'])
            ->assertUnprocessable()->assertJsonValidationErrors(['location']);

        // A más tardar en 6 meses.
        $this->as($this->owner)->patchJson("/api/company/applications/{$id}/status", [...$this->interview(), 'scheduled_at' => now()->addMonths(7)->toIso8601String()])
            ->assertUnprocessable()->assertJsonValidationErrors(['scheduled_at']);

        $this->as($this->owner)->patchJson("/api/company/applications/{$id}/status", [...$this->interview(), 'notes' => 'Trae tu portafolio'])
            ->assertOk()
            ->assertJsonPath('data.state', 'interview')
            ->assertJsonPath('data.student.email', 'ana@ues.edu.sv')
            ->assertJsonPath('data.decided_by', 'Persona Prueba');

        Notification::assertSentTo($ana, InterviewNotification::class, fn ($n) => $n->event === InterviewNotification::SCHEDULED);

        $this->as($ana)->getJson('/api/student/applications')
            ->assertJsonPath('data.0.interviews.0.meeting_url', 'https://meet.example.com/abc')
            ->assertJsonPath('data.0.interviews.0.status', 'upcoming')
            ->assertJsonPath('data.0.interviews.0.notes', 'Trae tu portafolio');

        // La segunda entrevista ya no se da desde Candidatos, sino desde la pestaña Entrevistas.
        $this->as($this->owner)->patchJson("/api/company/applications/{$id}/status", $this->interview())->assertConflict();
    }

    public function test_rejection_is_final_and_its_reason_is_visible_to_the_student(): void
    {
        $ana = $this->student();
        $id = $this->apply($ana, $this->offer());

        // Puede saltarse pasos: de Pendiente a Rechazado.
        $this->as($this->owner)->patchJson("/api/company/applications/{$id}/status", ['state' => 'rejected', 'rejection_reason' => 'Buscamos más experiencia.'])
            ->assertOk()->assertJsonPath('data.state', 'rejected');
        $this->as($this->owner)->patchJson("/api/company/applications/{$id}/status", ['state' => 'selected'])->assertConflict();

        $this->as($ana)->getJson('/api/student/applications')
            ->assertJsonPath('data.0.rejection_reason', 'Buscamos más experiencia.')
            ->assertJsonPath('data.0.can_withdraw', false);
        $this->as($ana)->patchJson("/api/student/applications/{$id}/withdraw")->assertConflict();
    }

    public function test_selecting_uses_slots_and_the_last_one_closes_the_offer(): void
    {
        $offerId = $this->offer(['slots' => 1]);
        $ana = $this->apply($this->student(), $offerId);
        $beto = $this->apply($this->student('beto@ues.edu.sv'), $offerId);

        $this->as($this->owner)->patchJson("/api/company/applications/{$ana}/status", ['state' => 'selected'])
            ->assertOk()->assertJsonPath('data.state', 'selected')->assertJsonPath('data.offer.remaining_slots', 0);

        $this->as($this->owner)->getJson("/api/company/offers/{$offerId}")
            ->assertJsonPath('data.status', 'closed')
            ->assertJsonPath('data.applications_count', 2)
            ->assertJsonPath('data.remaining_slots', 0);

        // Sin cupos no se selecciona a nadie más, pero el otro candidato sigue en proceso.
        $this->as($this->owner)->patchJson("/api/company/applications/{$beto}/status", ['state' => 'selected'])->assertConflict();
        $this->as($this->owner)->patchJson("/api/company/applications/{$beto}/status", $this->interview())->assertOk();

        // No se reabre sin agregar cupos, ni se pueden dejar menos cupos que seleccionados.
        $this->as($this->owner)->patchJson("/api/company/offers/{$offerId}/status", ['action' => 'reopen'])->assertUnprocessable();
        $payload = $this->as($this->owner)->getJson("/api/company/offers/{$offerId}")->json('data');
        $edit = [...$payload, 'offer_type_id' => $payload['type']['id'], 'tags' => array_column($payload['tags'], 'id'), 'slots' => 0];
        $this->as($this->owner)->putJson("/api/company/offers/{$offerId}", $edit)->assertUnprocessable()->assertJsonValidationErrors(['slots']);
        $this->as($this->owner)->putJson("/api/company/offers/{$offerId}", [...$edit, 'slots' => 2])->assertOk();
        $this->as($this->owner)->patchJson("/api/company/offers/{$offerId}/status", ['action' => 'reopen'])->assertOk();
    }

    public function test_company_summary_counts_applications(): void
    {
        $offerId = $this->offer(['slots' => 3]);
        $a = $this->apply($this->student('a@ues.edu.sv'), $offerId);
        $b = $this->apply($this->student('b@ues.edu.sv'), $offerId);
        $c = $this->apply($this->student('c@ues.edu.sv'), $offerId);
        $d = $this->student('d@ues.edu.sv');
        $dId = $this->apply($d, $offerId);
        $this->as($d)->patchJson("/api/student/applications/{$dId}/withdraw")->assertOk();

        $this->as($this->owner)->patchJson("/api/company/applications/{$a}/status", ['state' => 'selected'])->assertOk();
        $this->as($this->owner)->patchJson("/api/company/applications/{$b}/status", $this->interview())->assertOk();
        $this->as($this->owner)->getJson("/api/company/applications/{$c}")->assertOk(); // en revisión

        $this->as($this->owner)->getJson('/api/company/summary')
            ->assertOk()
            ->assertJsonPath('data.applications.active', 3)
            ->assertJsonPath('data.applications.to_review', 1)
            ->assertJsonPath('data.applications.upcoming_interviews', 1)
            ->assertJsonPath('data.applications.selected', 1)
            ->assertJsonPath('data.open_slots', 2)
            ->assertJsonPath('data.top_offers.0.applications', 3);

        // Las retiradas no salen en la lista por defecto, sí con su filtro.
        $this->as($this->owner)->getJson('/api/company/applications')->assertJsonCount(3, 'data')->assertJsonPath('meta.counts.withdrawn', 1);
        // state=all incluye las retiradas (Candidatos filtra por varios estados en el navegador).
        $this->as($this->owner)->getJson('/api/company/applications?state=all')->assertJsonCount(4, 'data');
        $this->as($this->owner)->getJson('/api/company/applications?state=withdrawn')->assertJsonCount(1, 'data');
    }
}
