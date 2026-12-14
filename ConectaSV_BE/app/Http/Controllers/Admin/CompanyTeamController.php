<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Company\MemberController;
use App\Http\Controllers\Company\TeamRoleController;
use App\Http\Controllers\Controller;
use App\Http\Requests\SaveTeamRoleRequest;
use App\Http\Resources\AdminCompanyResource;
use App\Http\Resources\CompanyMemberResource;
use App\Http\Resources\TeamRoleResource;
use App\Models\Company;
use App\Models\CompanyMember;
use App\Models\CompanyRole;
use App\Models\TeamRole;
use App\Support\CompanyPermission;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/**
 * Detalle de una empresa en el panel admin: sus datos, sus roles internos y sus miembros
 * (auth:sanctum + role:admin). El admin no tiene las restricciones de delegación de la empresa:
 * gestiona cualquier rol y miembro, salvo que al owner no se le asigna rol ni se le desactiva
 * (primero se transfiere la propiedad).
 */
class CompanyTeamController extends Controller
{
    /** GET /api/admin/companies/{company} */
    public function show(Company $company): JsonResponse
    {
        $company->load(['sector', 'owner.user'])->loadCount('members');

        return response()->json([
            'data' => new AdminCompanyResource($company),
            'roles' => TeamRoleResource::collection($company->teamRoles()->withCount('members')->orderBy('name')->get()),
            'members' => CompanyMemberResource::collection(
                $company->members()
                    ->with(MemberController::RELATIONS)
                    ->orderByRaw('company_role_id = ? desc', [CompanyRole::idOf(CompanyRole::OWNER)])
                    ->orderBy('created_at')
                    ->get()
            ),
            'permissions' => CompanyPermission::catalog(),
        ]);
    }

    // ---------- Roles ----------

    /** POST /api/admin/companies/{company}/roles */
    public function storeRole(SaveTeamRoleRequest $request, Company $company): JsonResponse
    {
        $role = $company->teamRoles()->create($request->roleData());

        return (new TeamRoleResource($role->loadCount('members')))->response()->setStatusCode(201);
    }

    /** PUT /api/admin/companies/{company}/roles/{role} */
    public function updateRole(SaveTeamRoleRequest $request, Company $company, TeamRole $role): TeamRoleResource
    {
        abort_unless($role->company_id === $company->id, 404);

        $role->update($request->roleData());

        return new TeamRoleResource($role->loadCount('members'));
    }

    /** DELETE /api/admin/companies/{company}/roles/{role} — solo si nadie lo tiene. */
    public function destroyRole(Company $company, TeamRole $role): JsonResponse
    {
        abort_unless($role->company_id === $company->id, 404);

        return TeamRoleController::deleteIfUnused($role);
    }

    // ---------- Miembros ----------

    /** PATCH /api/admin/companies/{company}/members/{member}/role — { team_role_id | null } */
    public function updateMemberRole(Request $request, Company $company, CompanyMember $member): CompanyMemberResource|JsonResponse
    {
        abort_unless($member->company_id === $company->id, 404);
        $role = MemberController::validatedRole($request, $member);

        if ($member->isOwner()) {
            return response()->json(['message' => 'El propietario tiene todos los permisos; no lleva un rol.'], 422);
        }

        $member->update(['team_role_id' => $role?->id]);

        return new CompanyMemberResource($member->load(MemberController::RELATIONS));
    }

    /** PATCH /api/admin/companies/{company}/members/{member}/status — { is_active } */
    public function updateMemberStatus(Request $request, Company $company, CompanyMember $member): CompanyMemberResource|JsonResponse
    {
        abort_unless($member->company_id === $company->id, 404);
        $data = $request->validate(['is_active' => ['required', 'boolean']], [], ['is_active' => 'estado']);

        if ($member->isOwner() && ! $data['is_active']) {
            return response()->json(['message' => 'Para desactivar al propietario, primero transfiere la empresa a otro miembro.'], 422);
        }

        MemberController::setActive($member, $data['is_active']);

        return new CompanyMemberResource($member->load(MemberController::RELATIONS));
    }

    /**
     * POST /api/admin/companies/{company}/owner — { member_id }: transfiere la propiedad.
     * El owner anterior queda como Miembro (sin rol); se le puede asignar uno después.
     */
    public function transferOwnership(Request $request, Company $company): JsonResponse
    {
        $memberId = $request->validate([
            'member_id' => ['required', 'integer', Rule::exists('company_members', 'id')->where('company_id', $company->id)],
        ], ['member_id.exists' => 'Esa persona no es miembro de la empresa.'], ['member_id' => 'miembro'])['member_id'];

        $heir = CompanyMember::with(['user', 'companyRole'])->findOrFail($memberId);

        if ($heir->isOwner()) {
            return response()->json(['message' => 'Esa persona ya es la propietaria.'], 422);
        }

        // Un owner con la cuenta desactivada dejaría a la empresa sin nadie que la gestione.
        if (! $heir->user->is_active) {
            return response()->json(['message' => 'Reactiva primero la cuenta de esa persona.'], 422);
        }

        DB::transaction(fn () => $company->transferOwnershipTo($heir));

        return $this->show($company->fresh());
    }
}
