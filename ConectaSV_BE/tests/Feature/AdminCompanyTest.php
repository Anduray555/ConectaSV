<?php

namespace Tests\Feature;

use App\Models\Company;
use App\Models\Sector;
use App\Models\User;
use App\Models\UserRole;
use App\Notifications\CompanyReviewedNotification;
use Database\Seeders\CareerSeeder;
use Database\Seeders\CatalogSeeder;
use Database\Seeders\UniversitySeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class AdminCompanyTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([CatalogSeeder::class, UniversitySeeder::class, CareerSeeder::class]);
    }

    /** Registra una empresa por el endpoint real y devuelve [token, company]. */
    private function registerCompany(string $email, string $name): array
    {
        $response = $this->postJson('/api/auth/register/company', [
            'first_name' => 'Rh',
            'first_surname' => 'Prueba',
            'email' => $email,
            'password' => 'secreto123',
            'password_confirmation' => 'secreto123',
            'company_name' => $name,
            'sector_id' => Sector::first()->id,
            'contact_number' => '22901234',
        ])->assertCreated();

        // El registro deja la sesión en cookie; los tests siguen con un token para cambiar
        // de usuario fácilmente (ver TestCase::withToken).
        $this->forgetSession();
        $token = User::where('email', $response->json('user.email'))->firstOrFail()->createToken('api')->plainTextToken;

        return [$token, Company::where('name', $name)->firstOrFail()];
    }

    private function adminToken(): string
    {
        $admin = User::create([
            'role_id' => UserRole::where('name', UserRole::ADMIN)->firstOrFail()->id,
            'first_name' => 'Admin',
            'first_surname' => 'Prueba',
            'email' => 'admin@conectasv.sv',
            'password' => 'secreto123',
        ]);

        return $admin->createToken('api')->plainTextToken;
    }

    public function test_new_companies_start_pending_and_me_shows_it(): void
    {
        [$token] = $this->registerCompany('rh@acme.sv', 'ACME');

        $this->withToken($token)->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('user.company_member.company.status', Company::PENDING)
            ->assertJsonPath('user.company_member.company.rejection_reason', null);
    }

    public function test_only_admins_can_list_or_review(): void
    {
        [$token, $company] = $this->registerCompany('rh@acme.sv', 'ACME');

        $this->getJson('/api/admin/companies')->assertUnauthorized();
        $this->withToken($token)->getJson('/api/admin/companies')->assertForbidden();
        $this->withToken($token)->patchJson("/api/admin/companies/{$company->id}/review", ['decision' => 'approved'])->assertForbidden();
    }

    public function test_lists_and_filters_by_status_and_name(): void
    {
        $this->registerCompany('rh@acme.sv', 'ACME');
        [, $beta] = $this->registerCompany('rh@beta.sv', 'Beta Corp');
        $beta->update(['status' => Company::APPROVED]);
        $token = $this->adminToken();

        $names = fn (string $query) => collect($this->withToken($token)->getJson("/api/admin/companies?{$query}")->assertOk()->json('data'))
            ->pluck('name')->sort()->values()->all();

        $this->assertSame(['ACME', 'Beta Corp'], $names(''));
        $this->assertSame(['ACME'], $names('status=pending'));
        $this->assertSame(['Beta Corp'], $names('search=beta'));

        $acme = collect($this->withToken($token)->getJson('/api/admin/companies?status=pending')->json('data'))->first();
        $this->assertSame('rh@acme.sv', $acme['owner']['email']);
        $this->assertSame(1, $acme['members_count']);

        $this->withToken($token)->getJson('/api/admin/companies?status=otro')->assertUnprocessable();
    }

    public function test_approving_updates_the_company_and_emails_the_owner(): void
    {
        Notification::fake();
        [, $company] = $this->registerCompany('rh@acme.sv', 'ACME');
        $token = $this->adminToken();

        $this->withToken($token)->patchJson("/api/admin/companies/{$company->id}/review", ['decision' => 'approved'])
            ->assertOk()
            ->assertJsonPath('data.status', Company::APPROVED)
            ->assertJsonPath('email_sent', true);

        $company->refresh();
        $this->assertTrue($company->isApproved());
        $this->assertNotNull($company->reviewed_at);
        $this->assertSame(User::where('email', 'admin@conectasv.sv')->value('id'), $company->reviewed_by);

        Notification::assertSentTo(User::where('email', 'rh@acme.sv')->first(), CompanyReviewedNotification::class);
    }

    public function test_rejecting_requires_a_reason(): void
    {
        Notification::fake();
        [, $company] = $this->registerCompany('rh@acme.sv', 'ACME');
        $token = $this->adminToken();

        $this->withToken($token)->patchJson("/api/admin/companies/{$company->id}/review", ['decision' => 'rejected'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('reason');

        $this->withToken($token)->patchJson("/api/admin/companies/{$company->id}/review", [
            'decision' => 'rejected',
            'reason' => 'El sitio web no corresponde a la empresa.',
        ])->assertOk()->assertJsonPath('data.rejection_reason', 'El sitio web no corresponde a la empresa.');

        // Aprobarla después borra el motivo del rechazo.
        $this->withToken($token)->patchJson("/api/admin/companies/{$company->id}/review", ['decision' => 'approved'])
            ->assertOk()
            ->assertJsonPath('data.rejection_reason', null);
    }

    public function test_summary_counts_pending_companies(): void
    {
        $this->registerCompany('rh@acme.sv', 'ACME');
        $this->registerCompany('rh@beta.sv', 'Beta Corp');
        Company::where('name', 'Beta Corp')->update(['status' => Company::APPROVED]);

        $this->withToken($this->adminToken())->getJson('/api/admin/summary')
            ->assertOk()
            ->assertJsonPath('pending_companies', 1)
            ->assertJsonPath('companies_by_status', ['pending' => 1, 'approved' => 1, 'rejected' => 0]);
    }

    public function test_company_approved_middleware_blocks_until_approval(): void
    {
        // Ruta de prueba: así quedarán protegidas las rutas de ofertas.
        Route::middleware(['auth:sanctum', 'role:company', 'company.approved'])
            ->get('/api/test/publicar', fn () => response()->json(['ok' => true]));

        [$token, $company] = $this->registerCompany('rh@acme.sv', 'ACME');

        $this->withToken($token)->getJson('/api/test/publicar')
            ->assertForbidden()
            ->assertJsonPath('message', 'Tu empresa todavía no ha sido aprobada por un administrador.');

        $company->update(['status' => Company::APPROVED]);
        $this->app['auth']->forgetGuards();

        $this->withToken($token)->getJson('/api/test/publicar')->assertOk();
    }

    public function test_rejected_company_corrects_data_and_goes_back_to_pending(): void
    {
        [$token, $company] = $this->registerCompany('rh@acme.sv', 'ACME');
        $company->update(['status' => Company::REJECTED, 'rejection_reason' => 'Sitio web incorrecto']);
        $sector = Sector::orderByDesc('id')->first();

        $this->withToken($token)->postJson('/api/company/review-request', [
            'company_name' => '  ACME El Salvador ',
            'sector_id' => $sector->id,
            'web_site' => 'www.acme.com.sv',
            'contact_number' => '2290-5678',
        ])
            ->assertOk()
            ->assertJsonPath('user.company_member.company.status', Company::PENDING)
            ->assertJsonPath('user.company_member.company.name', 'ACME El Salvador')
            ->assertJsonPath('user.company_member.company.sector_id', $sector->id);

        $company->refresh();
        $this->assertSame('https://www.acme.com.sv', $company->web_site);
        $this->assertSame('22905678', $company->contact_number);
        // El motivo anterior se conserva para que el admin sepa qué revisar.
        $this->assertSame('Sitio web incorrecto', $company->rejection_reason);
    }

    public function test_only_rejected_companies_can_request_review(): void
    {
        [$token] = $this->registerCompany('rh@acme.sv', 'ACME');

        $this->withToken($token)->postJson('/api/company/review-request', [
            'company_name' => 'ACME',
            'sector_id' => Sector::first()->id,
            'contact_number' => '22901234',
        ])->assertStatus(422);
    }

    public function test_review_request_validates_the_data(): void
    {
        [$token, $company] = $this->registerCompany('rh@acme.sv', 'ACME');
        $company->update(['status' => Company::REJECTED, 'rejection_reason' => 'x']);

        $this->withToken($token)->postJson('/api/company/review-request', [
            'company_name' => '',
            'sector_id' => 999,
            'contact_number' => '123',
        ])->assertUnprocessable()->assertJsonValidationErrors(['company_name', 'sector_id', 'contact_number']);

        $this->assertSame(Company::REJECTED, $company->fresh()->status);
    }
}
