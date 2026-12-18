<?php

namespace Tests\Feature;

use App\Models\Company;
use App\Models\CompanyInvitation;
use App\Models\CompanyMember;
use App\Models\CompanyRole;
use App\Models\OfferType;
use App\Models\Sector;
use App\Models\Tag;
use App\Models\TeamRole;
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
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Roles internos de empresa y permisos (especificación del 2026-12-14). */
class TeamRoleTest extends TestCase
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

        $this->company = Company::create([
            'sector_id' => Sector::first()->id, 'name' => 'ACME', 'contact_number' => '22901234', 'status' => Company::APPROVED,
        ]);
        $this->owner = $this->member($this->company, 'olga@acme.sv', CompanyRole::OWNER);
    }

    // ---------- Ayudantes ----------

    private function member(Company $company, string $email, string $globalRole = CompanyRole::MEMBER, ?TeamRole $role = null): User
    {
        $user = User::createWithRole(['first_name' => 'X', 'first_surname' => 'Y', 'email' => $email, 'password' => 'secreto123'], UserRole::COMPANY);
        $company->members()->create([
            'user_id' => $user->id,
            'company_role_id' => CompanyRole::idOf($globalRole),
            'team_role_id' => $role?->id,
        ]);

        return $user;
    }

    private function role(string $name, array $permissions, ?Company $company = null): TeamRole
    {
        return ($company ?? $this->company)->teamRoles()->create(['name' => $name, 'permissions' => P::normalize($permissions)]);
    }

    private function as(User $user): static
    {
        $this->forgetSession();
        Sanctum::actingAs($user);

        return $this;
    }

    private function memberId(User $user): int
    {
        return $user->companyMember()->value('id');
    }

    private function offer(array $overrides = []): array
    {
        return array_merge([
            'title' => 'Desarrollador Junior',
            'description' => 'Apoyo en el desarrollo de aplicaciones web.',
            'offer_type_id' => OfferType::idOf(OfferType::JOB),
            'modality' => 'hibrido',
            'department' => 'San Salvador',
            'municipality' => 'San Salvador Centro',
            'salary' => 650,
            'hours_per_week' => 40,
            'start_date' => today()->addMonth()->toDateString(),
            'application_deadline' => today()->addWeeks(2)->toDateString(),
            'slots' => 2,
            'tags' => Tag::orderBy('id')->take(3)->pluck('id')->all(),
        ], $overrides);
    }

    // ---------- Miembro sin rol ----------

    public function test_a_member_without_role_only_sees_dashboard_and_profile(): void
    {
        $rita = $this->member($this->company, 'rita@acme.sv');

        $this->as($rita)->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('user.company_member.role', CompanyRole::MEMBER)
            ->assertJsonPath('user.company_member.team_role', null)
            ->assertJsonPath('user.company_member.waiting_for_role', true)
            ->assertJsonPath('user.company_member.permissions', [])
            ->assertJsonPath('user.company_member.members_without_role', null);

        $this->as($rita)->getJson('/api/company/summary')->assertOk();
        $this->as($rita)->getJson('/api/company/offers')
            ->assertForbidden()
            ->assertJsonPath('message', 'Todavía no tienes un rol asignado en tu empresa. Espera a que te asignen uno.');
        $this->as($rita)->postJson('/api/company/offers', $this->offer())->assertForbidden();
        $this->as($rita)->getJson('/api/company/applications')->assertForbidden();
        $this->as($rita)->getJson('/api/company/members')->assertForbidden();
        $this->as($rita)->postJson('/api/company/invitations', [])->assertForbidden();
    }

    public function test_the_owner_has_every_permission_and_sees_members_without_role(): void
    {
        $this->member($this->company, 'rita@acme.sv');
        $this->member($this->company, 'raul@acme.sv', role: $this->role('RH', [P::OFFERS_VIEW]));
        $inactive = $this->member($this->company, 'ines@acme.sv');
        $inactive->update(['is_active' => false]);

        $this->as($this->owner)->getJson('/api/auth/me')
            ->assertJsonPath('user.company_member.permissions', P::all())
            ->assertJsonPath('user.company_member.waiting_for_role', false)
            ->assertJsonPath('user.company_member.members_without_role', 1); // Rita (Inés está desactivada)
    }

    // ---------- CRUD de roles ----------

    public function test_owner_creates_edits_and_deletes_roles(): void
    {
        $this->as($this->owner)->getJson('/api/company/roles')
            ->assertOk()
            ->assertJsonCount(0, 'data')
            ->assertJsonPath('permissions.0.screen', 'Mis Ofertas')
            ->assertJsonPath('permissions.0.description', 'Vacantes de empleo, prácticas y servicio social')
            ->assertJsonPath('permissions.2.screen', 'Entrevistas')
            ->assertJsonPath('permissions.3.screen', 'Seguimiento')
            ->assertJsonPath('permissions.4.screen', 'Documentos SS')
            ->assertJsonPath('permissions.5.screen', 'Mensajes');

        // Lo que un permiso requiere se agrega solo (publicar implica ver ofertas).
        $id = $this->as($this->owner)->postJson('/api/company/roles', ['name' => '  Reclutador   Jr. ', 'permissions' => [P::OFFERS_DRAFT]])
            ->assertCreated()
            ->assertJsonPath('data.name', 'Reclutador Jr.')
            ->assertJsonPath('data.description', null)
            ->assertJsonPath('data.permissions', [P::OFFERS_VIEW, P::OFFERS_DRAFT])
            ->assertJsonPath('data.members_count', 0)
            ->json('data.id');

        $this->as($this->owner)->putJson("/api/company/roles/{$id}", ['name' => 'Reclutador Senior', 'description' => '  Publica   ofertas ', 'permissions' => [P::OFFERS_PUBLISH, P::APPLICATIONS_MANAGE]])
            ->assertOk()
            ->assertJsonPath('data.description', 'Publica ofertas')
            ->assertJsonPath('data.permissions', [P::OFFERS_VIEW, P::OFFERS_PUBLISH, P::APPLICATIONS_VIEW, P::APPLICATIONS_MANAGE]);

        // Generar documentos implica verlos; enviar mensajes implica ver conversaciones.
        $this->as($this->owner)->putJson("/api/company/roles/{$id}", ['name' => 'Servicio social', 'permissions' => [P::DOCUMENTS_MANAGE, P::MESSAGES_SEND]])
            ->assertOk()
            ->assertJsonPath('data.permissions', [P::DOCUMENTS_VIEW, P::DOCUMENTS_MANAGE, P::MESSAGES_VIEW, P::MESSAGES_SEND]);

        $this->as($this->owner)->deleteJson("/api/company/roles/{$id}")->assertNoContent();
        $this->assertDatabaseMissing('team_roles', ['id' => $id]);
    }

    public function test_role_validation(): void
    {
        $this->role('RH', [P::OFFERS_VIEW]);
        $this->role('Ventas', [P::OFFERS_VIEW], Company::create(['sector_id' => Sector::first()->id, 'name' => 'Otra', 'contact_number' => '22901234']));

        $this->as($this->owner)->postJson('/api/company/roles', ['name' => 'RH', 'permissions' => [P::OFFERS_VIEW]])
            ->assertUnprocessable()->assertJsonValidationErrors('name');
        $this->as($this->owner)->postJson('/api/company/roles', ['name' => 'Miembro', 'permissions' => [P::OFFERS_VIEW]])
            ->assertUnprocessable()->assertJsonValidationErrors('name');
        $this->as($this->owner)->postJson('/api/company/roles', ['name' => 'Nuevo', 'description' => str_repeat('a', 161), 'permissions' => [P::OFFERS_VIEW]])
            ->assertUnprocessable()->assertJsonValidationErrors('description');
        $this->as($this->owner)->postJson('/api/company/roles', ['name' => 'Nuevo', 'permissions' => []])
            ->assertUnprocessable()->assertJsonValidationErrors('permissions');
        $this->as($this->owner)->postJson('/api/company/roles', ['name' => 'Nuevo', 'permissions' => ['admin.todo']])
            ->assertUnprocessable()->assertJsonValidationErrors('permissions.0');

        // El mismo nombre en otra empresa sí se puede.
        $this->as($this->owner)->postJson('/api/company/roles', ['name' => 'Ventas', 'permissions' => [P::OFFERS_VIEW]])->assertCreated();
    }

    public function test_a_role_in_use_cannot_be_deleted_and_pending_invitations_become_member(): void
    {
        $role = $this->role('RH', [P::OFFERS_VIEW]);
        $rita = $this->member($this->company, 'rita@acme.sv', role: $role);
        $this->as($this->owner)->postJson('/api/company/invitations', ['team_role_id' => $role->id])->assertCreated();

        $this->as($this->owner)->deleteJson("/api/company/roles/{$role->id}")
            ->assertUnprocessable()
            ->assertJsonPath('message', 'Un miembro tiene este rol. Asígnale otro antes de borrarlo.');

        $this->as($this->owner)->patchJson("/api/company/members/{$this->memberId($rita)}/role", ['team_role_id' => null])
            ->assertOk()
            ->assertJsonPath('data.team_role', null);

        $this->as($this->owner)->deleteJson("/api/company/roles/{$role->id}")->assertNoContent();
        $this->assertNull(CompanyInvitation::first()->team_role_id);
    }

    public function test_roles_of_another_company_are_not_found(): void
    {
        $other = Company::create(['sector_id' => Sector::first()->id, 'name' => 'Otra', 'contact_number' => '22901234']);
        $foreign = $this->role('Ajeno', [P::OFFERS_VIEW], $other);
        $outsider = $this->member($other, 'otro@otra.sv');

        $this->as($this->owner)->putJson("/api/company/roles/{$foreign->id}", ['name' => 'X', 'permissions' => [P::OFFERS_VIEW]])->assertNotFound();
        $this->as($this->owner)->deleteJson("/api/company/roles/{$foreign->id}")->assertNotFound();
        $this->as($this->owner)->patchJson("/api/company/members/{$this->memberId($outsider)}/role", ['team_role_id' => null])->assertNotFound();

        // Ni asignar a alguien propio un rol de otra empresa.
        $rita = $this->member($this->company, 'rita@acme.sv');
        $this->as($this->owner)->patchJson("/api/company/members/{$this->memberId($rita)}/role", ['team_role_id' => $foreign->id])
            ->assertUnprocessable()->assertJsonValidationErrors('team_role_id');
    }

    // ---------- Invitar con rol ----------

    public function test_invitation_with_role_gives_that_role_when_accepted(): void
    {
        $role = $this->role('Reclutador Jr.', [P::OFFERS_DRAFT]);

        $link = $this->as($this->owner)->postJson('/api/company/invitations', ['email' => 'rita@acme.sv', 'team_role_id' => $role->id])
            ->assertCreated()
            ->assertJsonPath('invitation.team_role.name', 'Reclutador Jr.')
            ->json('link');
        $token = basename($link);

        $this->forgetSession();
        $this->getJson("/api/invitations/{$token}")->assertOk()->assertJsonPath('team_role', 'Reclutador Jr.');

        $this->postJson("/api/invitations/{$token}/accept", [
            'first_name' => 'Rita', 'first_surname' => 'Prueba', 'email' => 'rita@acme.sv',
            'password' => 'secreto123', 'password_confirmation' => 'secreto123',
        ])
            ->assertCreated()
            ->assertJsonPath('user.company_member.team_role.name', 'Reclutador Jr.')
            ->assertJsonPath('user.company_member.permissions', [P::OFFERS_VIEW, P::OFFERS_DRAFT])
            ->assertJsonPath('user.company_member.waiting_for_role', false);
    }

    // ---------- Borrador -> publicar ----------

    public function test_a_junior_drafts_and_a_senior_publishes(): void
    {
        $junior = $this->member($this->company, 'jr@acme.sv', role: $this->role('Reclutador Jr.', [P::OFFERS_DRAFT]));
        $senior = $this->member($this->company, 'sr@acme.sv', role: $this->role('Reclutador Senior', [P::OFFERS_DRAFT, P::OFFERS_PUBLISH]));

        $this->as($junior)->postJson('/api/company/offers', $this->offer(['publish' => true]))
            ->assertForbidden()
            ->assertJsonPath('message', 'Tu rol no puede publicar ni modificar ofertas publicadas. Guárdala como borrador para que alguien con ese permiso la publique.');

        $id = $this->as($junior)->postJson('/api/company/offers', $this->offer())->assertCreated()->json('data.id');
        $this->as($junior)->putJson("/api/company/offers/{$id}", $this->offer(['title' => 'Junior editado']))->assertOk();
        $this->as($junior)->putJson("/api/company/offers/{$id}", $this->offer(['publish' => true]))->assertForbidden();
        $this->as($junior)->patchJson("/api/company/offers/{$id}/status", ['action' => 'publish'])->assertForbidden();
        $this->as($junior)->deleteJson("/api/company/offers/{$id}")->assertForbidden(); // no tiene offers.delete

        // El senior ve el borrador y lo publica.
        $this->as($senior)->getJson('/api/company/offers?status=draft')->assertOk()->assertJsonPath('data.0.id', $id);
        $this->as($senior)->patchJson("/api/company/offers/{$id}/status", ['action' => 'publish'])->assertOk();

        // Quien solo publica no guarda borradores (eso es de offers.draft), pero sí publica directo.
        $publisher = $this->member($this->company, 'pub@acme.sv', role: $this->role('Solo publica', [P::OFFERS_PUBLISH]));
        $this->as($publisher)->postJson('/api/company/offers', $this->offer())->assertForbidden();
        $this->as($publisher)->postJson('/api/company/offers', $this->offer(['publish' => true]))->assertCreated();

        // Ya publicada, el junior no la puede editar.
        $this->as($junior)->putJson("/api/company/offers/{$id}", $this->offer(['title' => 'Otra vez']))->assertForbidden();
        $this->as($senior)->putJson("/api/company/offers/{$id}", $this->offer(['title' => 'Corregida']))->assertOk();
    }

    public function test_candidates_need_their_own_permissions(): void
    {
        $viewer = $this->member($this->company, 'ver@acme.sv', role: $this->role('Observador', [P::APPLICATIONS_VIEW]));

        $this->as($viewer)->getJson('/api/company/applications')->assertOk();
        $this->as($viewer)->getJson('/api/company/offers')->assertForbidden();
        $offerId = $this->as($this->owner)->postJson('/api/company/offers', $this->offer())->json('data.id');
        $this->as($viewer)->getJson("/api/company/offers/{$offerId}")->assertForbidden();
    }

    // ---------- Delegación ----------

    public function test_delegated_team_permissions_cannot_escalate(): void
    {
        $coordinator = $this->member($this->company, 'coord@acme.sv', role: $this->role('Coordinador', [P::OFFERS_DRAFT, P::TEAM_INVITE, P::TEAM_ASSIGN, P::TEAM_ROLES]));
        $publisher = $this->role('Publicador', [P::OFFERS_PUBLISH]);
        $helper = $this->role('Ayudante', [P::OFFERS_VIEW]);
        $boss = $this->member($this->company, 'jefa@acme.sv', role: $publisher);
        $rita = $this->member($this->company, 'rita@acme.sv');

        $this->as($coordinator)->getJson('/api/company/roles')
            ->assertOk()
            ->assertJsonPath('data.0.name', 'Ayudante')
            ->assertJsonPath('data.0.editable', true)
            ->assertJsonPath('data.2.name', 'Publicador')
            ->assertJsonPath('data.2.editable', false);

        // No crea ni edita roles con permisos que él no tiene, ni toca un rol "superior".
        $this->as($coordinator)->postJson('/api/company/roles', ['name' => 'Nuevo', 'permissions' => [P::OFFERS_PUBLISH]])->assertForbidden();
        $this->as($coordinator)->putJson("/api/company/roles/{$helper->id}", ['name' => 'Ayudante', 'permissions' => [P::APPLICATIONS_VIEW]])->assertForbidden();
        $this->as($coordinator)->deleteJson("/api/company/roles/{$publisher->id}")->assertForbidden();
        $this->as($coordinator)->putJson("/api/company/roles/{$helper->id}", ['name' => 'Ayudante', 'permissions' => [P::OFFERS_DRAFT]])->assertOk();

        // Asigna roles "menores" a otros, pero no uno superior, ni a sí mismo, ni al owner.
        $this->as($coordinator)->patchJson("/api/company/members/{$this->memberId($rita)}/role", ['team_role_id' => $helper->id])->assertOk();
        $this->as($coordinator)->patchJson("/api/company/members/{$this->memberId($rita)}/role", ['team_role_id' => $publisher->id])->assertForbidden();
        $this->as($coordinator)->patchJson("/api/company/members/{$this->memberId($coordinator)}/role", ['team_role_id' => $helper->id])->assertForbidden();
        $this->as($coordinator)->patchJson("/api/company/members/{$this->memberId($this->owner)}/role", ['team_role_id' => $helper->id])->assertUnprocessable();

        // Tampoco degrada ni desactiva a quien tiene más permisos.
        $this->as($coordinator)->patchJson("/api/company/members/{$this->memberId($boss)}/role", ['team_role_id' => null])->assertForbidden();
        $this->as($coordinator)->patchJson("/api/company/members/{$this->memberId($boss)}/status", ['is_active' => false])->assertForbidden();
        $this->as($coordinator)->patchJson("/api/company/members/{$this->memberId($rita)}/status", ['is_active' => false])->assertOk();

        // Ni invita con un rol superior.
        $this->as($coordinator)->postJson('/api/company/invitations', ['team_role_id' => $publisher->id])->assertForbidden();
        $this->as($coordinator)->postJson('/api/company/invitations', ['team_role_id' => $helper->id])->assertCreated();

        // En la lista, "manageable" le dice al frontend a quién puede gestionar.
        $members = collect($this->as($coordinator)->getJson('/api/company/members')->assertOk()->json('data'))->keyBy('email');
        $this->assertFalse($members['olga@acme.sv']['manageable']);
        $this->assertFalse($members['jefa@acme.sv']['manageable']);
        $this->assertFalse($members['coord@acme.sv']['manageable']);
        $this->assertTrue($members['rita@acme.sv']['manageable']);
    }

    public function test_each_team_action_needs_its_permission(): void
    {
        $inviter = $this->member($this->company, 'inv@acme.sv', role: $this->role('Invitador', [P::TEAM_INVITE]));
        $rita = $this->member($this->company, 'rita@acme.sv');

        $this->as($inviter)->getJson('/api/company/members')->assertOk();
        $this->as($inviter)->getJson('/api/company/roles')->assertOk();
        $this->as($inviter)->postJson('/api/company/invitations', [])->assertCreated();
        $this->as($inviter)->patchJson("/api/company/members/{$this->memberId($rita)}/role", ['team_role_id' => null])->assertForbidden();
        $this->as($inviter)->postJson('/api/company/roles', ['name' => 'X', 'permissions' => [P::TEAM_INVITE]])->assertForbidden();
    }

    // ---------- Admin ----------

    private function admin(): User
    {
        return User::create([
            'role_id' => UserRole::where('name', UserRole::ADMIN)->firstOrFail()->id,
            'first_name' => 'Admin', 'first_surname' => 'Prueba', 'email' => 'admin@conectasv.sv', 'password' => 'secreto123',
        ]);
    }

    public function test_admin_sees_company_detail_and_manages_roles(): void
    {
        $admin = $this->admin();
        $rita = $this->member($this->company, 'rita@acme.sv');
        $base = "/api/admin/companies/{$this->company->id}";

        $this->as($this->owner)->getJson($base)->assertForbidden();

        $this->as($admin)->getJson($base)
            ->assertOk()
            ->assertJsonPath('data.name', 'ACME')
            ->assertJsonPath('data.owner.email', 'olga@acme.sv')
            ->assertJsonCount(0, 'roles')
            ->assertJsonCount(2, 'members')
            ->assertJsonPath('members.0.is_owner', true)
            ->assertJsonPath('members.1.manageable', true)
            ->assertJsonCount(count(P::GROUPS), 'permissions');

        // El admin no tiene límites de delegación: crea cualquier rol y lo asigna.
        $roleId = $this->as($admin)->postJson("{$base}/roles", ['name' => 'Total', 'permissions' => P::all()])->assertCreated()->json('data.id');
        $this->as($admin)->putJson("{$base}/roles/{$roleId}", ['name' => 'Casi total', 'permissions' => [P::OFFERS_PUBLISH]])->assertOk();
        $this->as($admin)->patchJson("{$base}/members/{$this->memberId($rita)}/role", ['team_role_id' => $roleId])
            ->assertOk()->assertJsonPath('data.team_role.name', 'Casi total');
        $this->as($admin)->deleteJson("{$base}/roles/{$roleId}")->assertUnprocessable();
        $this->as($admin)->patchJson("{$base}/members/{$this->memberId($this->owner)}/role", ['team_role_id' => $roleId])->assertUnprocessable();

        // Un rol o miembro de otra empresa no se toca por esta ruta.
        $other = Company::create(['sector_id' => Sector::first()->id, 'name' => 'Otra', 'contact_number' => '22901234']);
        $this->as($admin)->putJson("/api/admin/companies/{$other->id}/roles/{$roleId}", ['name' => 'X', 'permissions' => [P::OFFERS_VIEW]])->assertNotFound();
        $this->as($admin)->patchJson("/api/admin/companies/{$other->id}/members/{$this->memberId($rita)}/role", ['team_role_id' => null])->assertNotFound();
    }

    public function test_admin_transfers_ownership_and_toggles_members(): void
    {
        $admin = $this->admin();
        $role = $this->role('RH', [P::OFFERS_VIEW]);
        $rita = $this->member($this->company, 'rita@acme.sv', role: $role);
        $base = "/api/admin/companies/{$this->company->id}";

        // El owner no se desactiva sin transferir antes.
        $this->as($admin)->patchJson("{$base}/members/{$this->memberId($this->owner)}/status", ['is_active' => false])->assertUnprocessable();

        // A alguien desactivado no se le transfiere.
        $this->as($admin)->patchJson("{$base}/members/{$this->memberId($rita)}/status", ['is_active' => false])
            ->assertOk()->assertJsonPath('data.is_active', false);
        $this->as($admin)->postJson("{$base}/owner", ['member_id' => $this->memberId($rita)])->assertUnprocessable();
        $this->as($admin)->patchJson("{$base}/members/{$this->memberId($rita)}/status", ['is_active' => true])->assertOk();

        $this->as($admin)->postJson("{$base}/owner", ['member_id' => $this->memberId($rita)])
            ->assertOk()
            ->assertJsonPath('data.owner.email', 'rita@acme.sv');

        $rita = CompanyMember::where('user_id', $rita->id)->first();
        $olga = CompanyMember::where('user_id', $this->owner->id)->first();
        $this->assertTrue($rita->isOwner());
        $this->assertNull($rita->team_role_id);
        $this->assertFalse($olga->fresh()->isOwner());
        $this->assertTrue($olga->fresh()->isWaitingForRole());

        $this->as($admin)->postJson("{$base}/owner", ['member_id' => 999])->assertUnprocessable()->assertJsonValidationErrors('member_id');
    }
}
