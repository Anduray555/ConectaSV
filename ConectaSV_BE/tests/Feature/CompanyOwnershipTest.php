<?php

namespace Tests\Feature;

use App\Models\Company;
use App\Models\CompanyMember;
use App\Models\CompanyRole;
use App\Models\Sector;
use App\Models\User;
use App\Models\UserRole;
use Database\Seeders\CatalogSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Qué pasa con una empresa cuando su owner se elimina. */
class CompanyOwnershipTest extends TestCase
{
    use RefreshDatabase;

    private Company $company;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(CatalogSeeder::class);
        $this->company = Company::create(['sector_id' => Sector::first()->id, 'name' => 'ACME', 'contact_number' => '22901234']);
    }

    private function member(string $email, string $role, bool $active = true): User
    {
        $user = User::create([
            'role_id' => UserRole::where('name', UserRole::COMPANY)->firstOrFail()->id,
            'first_name' => 'Persona', 'first_surname' => 'Prueba',
            'email' => $email, 'password' => 'secreto123', 'is_active' => $active,
        ]);
        $this->company->members()->create([
            'user_id' => $user->id,
            'company_role_id' => CompanyRole::where('name', $role)->firstOrFail()->id,
        ]);

        return $user;
    }

    public function test_deleting_the_only_member_deletes_the_company(): void
    {
        $this->member('owner@acme.sv', CompanyRole::OWNER)->delete();

        $this->assertNull(Company::find($this->company->id));
    }

    public function test_the_oldest_active_recruiter_inherits_the_company(): void
    {
        $owner = $this->member('owner@acme.sv', CompanyRole::OWNER);
        $this->member('suspendido@acme.sv', CompanyRole::RECRUITER, active: false);
        $heir = $this->member('rh1@acme.sv', CompanyRole::RECRUITER);
        $this->member('rh2@acme.sv', CompanyRole::RECRUITER);

        $owner->delete();

        $this->assertNotNull(Company::find($this->company->id));
        $this->assertSame($heir->id, $this->company->owner()->first()->user_id);
        $this->assertSame(1, $this->company->owner()->count());
    }

    public function test_deleting_a_recruiter_does_not_touch_the_company(): void
    {
        $owner = $this->member('owner@acme.sv', CompanyRole::OWNER);
        $this->member('rh@acme.sv', CompanyRole::RECRUITER)->delete();

        $this->assertSame($owner->id, $this->company->owner()->first()->user_id);
    }

    public function test_prune_removes_companies_left_without_members(): void
    {
        // Simula un borrado directo en la base de datos (sin eventos de Eloquent).
        $owner = $this->member('owner@acme.sv', CompanyRole::OWNER);
        DB::table('users')->where('id', $owner->id)->delete();
        $this->assertSame(0, CompanyMember::count());

        $fresh = Company::create(['sector_id' => Sector::first()->id, 'name' => 'Recién creada', 'contact_number' => '22901234']);
        $this->company->forceFill(['created_at' => now()->subDay()])->save();

        $this->artisan('model:prune', ['--model' => [Company::class]])->assertSuccessful();

        $this->assertNull(Company::find($this->company->id));
        $this->assertNotNull(Company::find($fresh->id)); // margen de 1 hora
    }
}
