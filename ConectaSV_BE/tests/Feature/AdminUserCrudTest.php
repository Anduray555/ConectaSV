<?php

namespace Tests\Feature;

use App\Models\Career;
use App\Models\Company;
use App\Models\CompanyRole;
use App\Models\OfferType;
use App\Models\Sector;
use App\Models\User;
use App\Models\UserRole;
use App\Notifications\AccountCreatedNotification;
use Database\Seeders\CareerSeeder;
use Database\Seeders\CatalogSeeder;
use Database\Seeders\UniversitySeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

/** Crear, ver y editar usuarios desde el panel admin. */
class AdminUserCrudTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([CatalogSeeder::class, UniversitySeeder::class, CareerSeeder::class]);

        $this->admin = $this->makeUser(UserRole::ADMIN, 'admin@conectasv.sv');
        Notification::fake();
    }

    private function makeUser(string $role, string $email): User
    {
        return User::create([
            'role_id' => UserRole::where('name', $role)->firstOrFail()->id,
            'first_name' => 'Persona',
            'first_surname' => 'Prueba',
            'email' => $email,
            'password' => 'secreto123',
        ]);
    }

    private function asAdmin(): self
    {
        return $this->withToken($this->admin->createToken('api')->plainTextToken);
    }

    private function studentPayload(array $overrides = []): array
    {
        $career = Career::first();

        return array_merge([
            'role' => 'student',
            'first_name' => 'Ana',
            'first_surname' => 'López',
            'email' => '  Ana@UES.edu.sv ',
            'university_id' => $career->university_id,
            'career_id' => $career->id,
            'student_code' => 'lo12345',
            'interests' => [OfferType::first()->id],
        ], $overrides);
    }

    private function companyPayload(array $overrides = []): array
    {
        return array_merge([
            'role' => 'company',
            'first_name' => 'Rita',
            'first_surname' => 'Campos',
            'email' => 'rita@acme.sv',
            'company_name' => 'ACME',
            'sector_id' => Sector::first()->id,
            'web_site' => 'www.acme.sv',
            'contact_number' => '2290-1234',
            'phone' => '7777-8888',
        ], $overrides);
    }

    public function test_only_admins_can_create_show_or_edit(): void
    {
        $student = $this->makeUser(UserRole::STUDENT, 'ana@ues.edu.sv');
        $token = $student->createToken('api')->plainTextToken;

        $this->postJson('/api/admin/users', $this->studentPayload())->assertUnauthorized();
        $this->withToken($token)->postJson('/api/admin/users', $this->studentPayload())->assertForbidden();
        $this->withToken($token)->getJson("/api/admin/users/{$student->id}")->assertForbidden();
        $this->withToken($token)->putJson("/api/admin/users/{$student->id}", [])->assertForbidden();
    }

    public function test_creates_a_student_and_emails_a_link_to_set_the_password(): void
    {
        $response = $this->asAdmin()->postJson('/api/admin/users', $this->studentPayload())
            ->assertCreated()
            ->assertJsonPath('email_sent', true)
            ->assertJsonPath('data.role', 'student')
            ->assertJsonPath('data.email', 'ana@ues.edu.sv')
            ->assertJsonPath('data.student.student_code', 'LO12345');

        $user = User::findOrFail($response->json('data.id'));
        $this->assertCount(1, $user->studentProfile->interests);
        Notification::assertSentTo($user, AccountCreatedNotification::class);

        // Nadie conoce la contraseña inicial: el token del correo sirve para crearla.
        $token = null;
        Notification::assertSentTo($user, AccountCreatedNotification::class, function ($n) use (&$token) {
            $token = $n->token;

            return true;
        });

        $this->postJson('/api/auth/reset-password', [
            'token' => $token,
            'email' => 'ana@ues.edu.sv',
            'password' => 'nueva-clave-1',
            'password_confirmation' => 'nueva-clave-1',
        ])->assertOk();

        $this->postJson('/api/auth/login', ['email' => 'ana@ues.edu.sv', 'password' => 'nueva-clave-1'])->assertOk();
    }

    public function test_creates_an_approved_company_with_its_owner(): void
    {
        $response = $this->asAdmin()->postJson('/api/admin/users', $this->companyPayload())
            ->assertCreated()
            ->assertJsonPath('data.company.is_owner', true)
            ->assertJsonPath('data.company.status', Company::APPROVED)
            ->assertJsonPath('data.company.contact_number', '22901234')
            ->assertJsonPath('data.company.web_site', 'https://www.acme.sv')
            ->assertJsonPath('data.company.phone', '77778888');

        $company = Company::where('name', 'ACME')->firstOrFail();
        $this->assertSame($this->admin->id, $company->reviewed_by);
        Notification::assertSentTo(User::findOrFail($response->json('data.id')), AccountCreatedNotification::class);
    }

    public function test_validates_role_specific_fields(): void
    {
        $this->asAdmin()->postJson('/api/admin/users', ['role' => 'admin'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['role', 'first_name', 'email']);

        // Carrera de otra universidad.
        $other = Career::where('university_id', '!=', Career::first()->university_id)->firstOrFail();
        $this->asAdmin()->postJson('/api/admin/users', $this->studentPayload(['career_id' => $other->id]))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['career_id']);

        $this->asAdmin()->postJson('/api/admin/users', $this->companyPayload(['company_name' => '', 'contact_number' => '12']))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['company_name', 'contact_number']);

        $this->assertSame(1, User::count()); // solo el admin
    }

    public function test_email_must_be_unique(): void
    {
        $this->makeUser(UserRole::STUDENT, 'ana@ues.edu.sv');

        $this->asAdmin()->postJson('/api/admin/users', $this->studentPayload())
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email']);
    }

    public function test_shows_and_edits_a_student(): void
    {
        $id = $this->asAdmin()->postJson('/api/admin/users', $this->studentPayload())->json('data.id');
        $career = Career::orderByDesc('id')->first();

        $this->asAdmin()->getJson("/api/admin/users/{$id}")
            ->assertOk()
            ->assertJsonPath('data.first_name', 'Ana')
            ->assertJsonPath('data.company', null);

        $this->asAdmin()->putJson("/api/admin/users/{$id}", [
            'first_name' => 'Ana María',
            'first_surname' => 'López',
            'email' => 'ana@ues.edu.sv', // el mismo correo no choca consigo mismo
            'university_id' => $career->university_id,
            'career_id' => $career->id,
            'student_code' => 'LO12345',
            'interests' => [],
        ])
            ->assertOk()
            ->assertJsonPath('data.first_name', 'Ana María')
            ->assertJsonPath('data.student.career_id', $career->id)
            ->assertJsonPath('data.student.interests', []);
    }

    public function test_edits_company_data_only_through_the_owner(): void
    {
        $ownerId = $this->asAdmin()->postJson('/api/admin/users', $this->companyPayload())->json('data.id');
        $company = Company::where('name', 'ACME')->firstOrFail();

        $recruiter = $this->makeUser(UserRole::COMPANY, 'rh@acme.sv');
        $company->members()->create([
            'user_id' => $recruiter->id,
            'company_role_id' => CompanyRole::where('name', CompanyRole::RECRUITER)->firstOrFail()->id,
        ]);

        $this->asAdmin()->putJson("/api/admin/users/{$ownerId}", $this->companyPayload(['company_name' => 'ACME SV']))
            ->assertOk()
            ->assertJsonPath('data.company.name', 'ACME SV');

        // Al reclutador no se le piden datos de empresa y, si llegan, se ignoran.
        $this->asAdmin()->putJson("/api/admin/users/{$recruiter->id}", [
            'first_name' => 'Raúl',
            'first_surname' => 'Hernández',
            'email' => 'rh@acme.sv',
            'company_name' => 'Otro nombre',
        ])
            ->assertOk()
            ->assertJsonPath('data.first_name', 'Raúl')
            ->assertJsonPath('data.company.is_owner', false)
            ->assertJsonPath('data.company.name', 'ACME SV');
    }

    public function test_admin_accounts_cannot_be_shown_or_edited(): void
    {
        $other = $this->makeUser(UserRole::ADMIN, 'otro@conectasv.sv');

        $this->asAdmin()->getJson("/api/admin/users/{$other->id}")->assertForbidden();
        $this->asAdmin()->putJson("/api/admin/users/{$other->id}", [
            'first_name' => 'X', 'first_surname' => 'Y', 'email' => 'otro@conectasv.sv',
        ])->assertForbidden();
    }
}
