<?php

namespace Tests\Feature;

use App\Models\Career;
use App\Models\Company;
use App\Models\CompanyRole;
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
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Editar el perfil propio (cualquier rol) y los datos de la empresa con permiso (2026-12-15). */
class ProfileTest extends TestCase
{
    use RefreshDatabase;

    private Company $company;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([CatalogSeeder::class, UniversitySeeder::class, StudyAreaSeeder::class, CareerSeeder::class]);

        $this->company = Company::create([
            'sector_id' => Sector::first()->id, 'name' => 'ACME', 'contact_number' => '22901234', 'status' => Company::APPROVED,
        ]);
    }

    // ---------- Ayudantes ----------

    private function user(string $role, string $email): User
    {
        return User::createWithRole(['first_name' => 'Ana', 'first_surname' => 'López', 'email' => $email, 'password' => 'secreto123'], $role);
    }

    private function student(): User
    {
        $user = $this->user(UserRole::STUDENT, 'ana@ues.edu.sv');
        $career = Career::first();
        $profile = $user->studentProfile()->create([
            'university_id' => $career->university_id, 'career_id' => $career->id, 'student_code' => 'LA12345',
        ]);
        $profile->interests()->sync([OfferType::idOf(OfferType::JOB)]);

        return $user;
    }

    private function member(string $email, string $globalRole = CompanyRole::MEMBER, array $permissions = []): User
    {
        $user = $this->user(UserRole::COMPANY, $email);
        $role = $permissions ? $this->company->teamRoles()->create(['name' => 'Rol '.$email, 'permissions' => P::normalize($permissions)]) : null;
        $this->company->members()->create([
            'user_id' => $user->id, 'company_role_id' => CompanyRole::idOf($globalRole), 'team_role_id' => $role?->id,
        ]);

        return $user;
    }

    private function as(User $user): static
    {
        $this->forgetSession();
        Sanctum::actingAs($user);

        return $this;
    }

    private function companyData(array $overrides = []): array
    {
        return array_merge([
            'company_name' => 'ACME Soluciones',
            'sector_id' => Sector::orderByDesc('id')->value('id'),
            'web_site' => 'acme.com.sv',
            'contact_number' => '2290-5678',
            'description' => 'Desarrollamos software para el sector público.',
            'department' => 'La Libertad',
            'municipality' => 'Santa Tecla',
        ], $overrides);
    }

    // ---------- Perfil propio ----------

    public function test_a_student_edits_names_about_and_interests(): void
    {
        $student = $this->student();
        $practice = OfferType::idOf(OfferType::INTERNSHIP);

        $this->as($student)->putJson('/api/me/profile', [
            'first_name' => '  Ana ', 'second_name' => 'María', 'first_surname' => 'López', 'second_surname' => '',
            'about' => 'Me gusta el desarrollo web.', 'interests' => [$practice],
        ])
            ->assertOk()
            ->assertJsonPath('data.first_name', 'Ana')
            ->assertJsonPath('data.second_name', 'María')
            ->assertJsonPath('data.second_surname', null)
            ->assertJsonPath('data.student_profile.about', 'Me gusta el desarrollo web.')
            ->assertJsonPath('data.student_profile.interests.0.id', $practice);

        // Al menos un interés, como en el registro; "Sobre mí" hasta 500 caracteres.
        $this->as($student)->putJson('/api/me/profile', ['first_name' => 'Ana', 'first_surname' => 'López', 'interests' => [], 'about' => str_repeat('a', 501)])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['interests', 'about']);
    }

    public function test_a_company_member_edits_names_and_phone_but_not_student_fields(): void
    {
        $member = $this->member('rita@acme.sv');

        $this->as($member)->putJson('/api/me/profile', ['first_name' => 'Rita', 'first_surname' => 'Gómez', 'phone' => '7012-3456', 'about' => 'ignorado'])
            ->assertOk()
            ->assertJsonPath('data.first_name', 'Rita')
            ->assertJsonPath('data.company_member.phone', '70123456');

        $this->as($member)->putJson('/api/me/profile', ['first_name' => 'Rita', 'first_surname' => 'Gómez', 'phone' => '123'])
            ->assertUnprocessable()->assertJsonValidationErrors('phone');

        $this->as($member)->putJson('/api/me/profile', ['first_name' => '', 'first_surname' => 'Gómez'])
            ->assertUnprocessable()->assertJsonValidationErrors('first_name');
    }

    public function test_an_admin_edits_names(): void
    {
        $admin = $this->user(UserRole::ADMIN, 'admin@conectasv.test');

        $this->as($admin)->putJson('/api/me/profile', ['first_name' => 'Carla', 'first_surname' => 'Ruiz'])
            ->assertOk()->assertJsonPath('data.first_name', 'Carla');
    }

    public function test_profile_routes_need_a_session(): void
    {
        $this->putJson('/api/me/profile', ['first_name' => 'X', 'first_surname' => 'Y'])->assertUnauthorized();
        $this->putJson('/api/me/email', [])->assertUnauthorized();
        $this->putJson('/api/me/password', [])->assertUnauthorized();
    }

    // ---------- Correo y contraseña ----------

    public function test_changing_the_email_needs_the_current_password_and_closes_other_sessions(): void
    {
        $user = $this->member('rita@acme.sv');
        $this->member('ocupado@acme.sv');
        $this->openSessionElsewhere($user, 'otra-sesion');

        $this->as($user)->putJson('/api/me/email', ['email' => 'nueva@acme.sv', 'current_password' => 'incorrecta'])
            ->assertUnprocessable()->assertJsonValidationErrors('current_password');
        $this->as($user)->putJson('/api/me/email', ['email' => 'ocupado@acme.sv', 'current_password' => 'secreto123'])
            ->assertUnprocessable()->assertJsonValidationErrors('email');
        $this->assertDatabaseHas('sessions', ['id' => 'otra-sesion']);

        $this->as($user)->putJson('/api/me/email', ['email' => ' Nueva@ACME.sv ', 'current_password' => 'secreto123'])
            ->assertOk()->assertJsonPath('data.email', 'nueva@acme.sv');
        $this->assertDatabaseMissing('sessions', ['id' => 'otra-sesion']);
    }

    public function test_changing_the_password_needs_the_current_one_and_closes_other_sessions(): void
    {
        $user = $this->student();
        $this->openSessionElsewhere($user, 'otra-sesion');

        $this->as($user)->putJson('/api/me/password', ['current_password' => 'mala', 'password' => 'nueva12345', 'password_confirmation' => 'nueva12345'])
            ->assertUnprocessable()->assertJsonValidationErrors('current_password');
        $this->as($user)->putJson('/api/me/password', ['current_password' => 'secreto123', 'password' => 'corta', 'password_confirmation' => 'corta'])
            ->assertUnprocessable()->assertJsonValidationErrors('password');
        $this->as($user)->putJson('/api/me/password', ['current_password' => 'secreto123', 'password' => 'secreto123', 'password_confirmation' => 'secreto123'])
            ->assertUnprocessable()->assertJsonValidationErrors('password');

        $this->as($user)->putJson('/api/me/password', ['current_password' => 'secreto123', 'password' => 'nueva12345', 'password_confirmation' => 'nueva12345'])
            ->assertOk();
        $this->assertTrue(Hash::check('nueva12345', $user->fresh()->password));
        $this->assertSame(0, DB::table('sessions')->where('id', 'otra-sesion')->count());
    }

    // ---------- Datos de la empresa ----------

    public function test_the_owner_edits_the_company_and_it_stays_approved(): void
    {
        $owner = $this->member('olga@acme.sv', CompanyRole::OWNER);

        $this->as($owner)->putJson('/api/company/profile', $this->companyData())
            ->assertOk()
            ->assertJsonPath('data.company_member.company.name', 'ACME Soluciones')
            ->assertJsonPath('data.company_member.company.web_site', 'https://acme.com.sv')
            ->assertJsonPath('data.company_member.company.contact_number', '22905678')
            ->assertJsonPath('data.company_member.company.department', 'La Libertad')
            ->assertJsonPath('data.company_member.company.municipality', 'Santa Tecla')
            ->assertJsonPath('data.company_member.company.status', Company::APPROVED);

        // Sin departamento no se guarda municipio; un departamento que no existe no pasa.
        $this->as($owner)->putJson('/api/company/profile', $this->companyData(['department' => '', 'municipality' => '', 'description' => '']))
            ->assertOk()
            ->assertJsonPath('data.company_member.company.department', null)
            ->assertJsonPath('data.company_member.company.description', null);
        $this->as($owner)->putJson('/api/company/profile', $this->companyData(['department' => 'Narnia']))
            ->assertUnprocessable()->assertJsonValidationErrors('department');
        $this->as($owner)->putJson('/api/company/profile', $this->companyData(['description' => str_repeat('a', 1001)]))
            ->assertUnprocessable()->assertJsonValidationErrors('description');
    }

    public function test_editing_the_company_needs_the_edit_permission(): void
    {
        $editor = $this->member('editor@acme.sv', permissions: [P::COMPANY_EDIT]);
        $recruiter = $this->member('rita@acme.sv', permissions: [P::OFFERS_DRAFT]);
        $waiting = $this->member('lucia@acme.sv');

        $this->as($recruiter)->putJson('/api/company/profile', $this->companyData())->assertForbidden();
        $this->as($waiting)->putJson('/api/company/profile', $this->companyData())->assertForbidden();

        $this->as($editor)->putJson('/api/company/profile', $this->companyData(['company_name' => 'ACME Editada']))
            ->assertOk()->assertJsonPath('data.company_member.company.name', 'ACME Editada');
        $this->assertSame('ACME Editada', $this->company->fresh()->name);
    }
}
