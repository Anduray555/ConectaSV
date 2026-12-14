<?php

namespace App\Http\Controllers\Company;

use App\Http\Controllers\Controller;
use App\Http\Resources\CompanyMemberResource;
use App\Models\CompanyMember;
use App\Models\CompanyRole;
use App\Models\TeamRole;
use App\Support\AuthSession;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;

/**
 * Miembros de la empresa de quien hace la petición (pantalla "Equipo").
 * Ver: algún permiso de Equipo. Activar/desactivar: team.invite. Asignar rol: team.assign.
 * En las dos acciones rige CompanyMember::canManage (ni al owner, ni a sí mismo, ni a alguien
 * con permisos que uno no tiene).
 */
class MemberController extends Controller
{
    public const RELATIONS = ['user', 'companyRole', 'teamRole'];

    /** GET /api/company/members — el owner primero, luego el resto por antigüedad. */
    public function index(Request $request): AnonymousResourceCollection
    {
        $members = $request->user()->companyMember->company->members()
            ->with(self::RELATIONS)
            // El owner arriba: ordena por "¿es owner?" (los true primero) y luego por fecha.
            ->orderByRaw('company_role_id = ? desc', [CompanyRole::idOf(CompanyRole::OWNER)])
            ->orderBy('created_at')
            ->get();

        return CompanyMemberResource::collection($members);
    }

    /**
     * PATCH /api/company/members/{member}/status — { "is_active": false|true }.
     * Quitar a alguien del equipo = desactivar su cuenta (se conserva todo lo que hizo).
     */
    public function updateStatus(Request $request, CompanyMember $member): CompanyMemberResource|JsonResponse
    {
        $data = $request->validate(['is_active' => ['required', 'boolean']], [], ['is_active' => 'estado']);
        $actor = $request->user()->companyMember;

        // Un miembro de OTRA empresa se trata como inexistente (404): no se revela que existe.
        abort_if($member->company_id !== $actor->company_id, 404);

        if ($member->isOwner()) {
            return response()->json(['message' => 'La cuenta del propietario no se puede desactivar desde aquí.'], 422);
        }

        if (! $actor->canManage($member)) {
            return response()->json(['message' => 'No puedes desactivar a alguien con permisos que tú no tienes.'], 403);
        }

        self::setActive($member, $data['is_active']);

        return new CompanyMemberResource($member->load(self::RELATIONS));
    }

    /** PATCH /api/company/members/{member}/role — { "team_role_id": id | null (Miembro) }. */
    public function updateRole(Request $request, CompanyMember $member): CompanyMemberResource|JsonResponse
    {
        $actor = $request->user()->companyMember;
        abort_if($member->company_id !== $actor->company_id, 404);

        $role = self::validatedRole($request, $member);

        if ($member->isOwner()) {
            return response()->json(['message' => 'El propietario tiene todos los permisos; no lleva un rol.'], 422);
        }

        if (! $actor->canManage($member) || ($role && ! $actor->canGrant($role->permissions))) {
            return response()->json(['message' => 'No puedes asignar permisos que tú mismo no tienes.'], 403);
        }

        $member->update(['team_role_id' => $role?->id]);

        return new CompanyMemberResource($member->load(self::RELATIONS));
    }

    /** Valida { team_role_id } contra los roles de la empresa del miembro. */
    public static function validatedRole(Request $request, CompanyMember $member): ?TeamRole
    {
        $id = $request->validate([
            'team_role_id' => ['present', 'nullable', 'integer', Rule::exists('team_roles', 'id')->where('company_id', $member->company_id)],
        ], ['team_role_id.exists' => 'Ese rol no existe en la empresa.'], ['team_role_id' => 'rol'])['team_role_id'];

        return $id ? TeamRole::find($id) : null;
    }

    /** Activa o desactiva la cuenta. Al desactivar se cierran todas sus sesiones. */
    public static function setActive(CompanyMember $member, bool $active): void
    {
        $user = $member->user;
        $user->update(['is_active' => $active]);

        // El login ya rechaza cuentas inactivas, pero una sesión abierta antes seguiría
        // funcionando si no se borra.
        if (! $active) {
            AuthSession::endAll($user);
        }
    }
}
