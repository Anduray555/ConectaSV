<?php

namespace App\Http\Controllers\Company;

use App\Http\Controllers\Controller;
use App\Http\Requests\SaveTeamRoleRequest;
use App\Http\Resources\TeamRoleResource;
use App\Models\TeamRole;
use App\Support\CompanyPermission;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Roles internos de la empresa de quien hace la petición (Equipo › Roles).
 * Ver: cualquiera con algún permiso de Equipo (para elegir rol al invitar o asignar).
 * Crear, editar y borrar: permiso team.roles, y nunca con permisos que uno mismo no tiene.
 */
class TeamRoleController extends Controller
{
    public const GRANT_MESSAGE = 'No puedes dar permisos que tú mismo no tienes.';

    /** GET /api/company/roles — { data: roles, permissions: catálogo agrupado por pantalla } */
    public function index(Request $request): JsonResponse
    {
        $roles = $request->user()->companyMember->company->teamRoles()
            ->withCount('members')
            ->orderBy('name')
            ->get();

        return response()->json([
            'data' => TeamRoleResource::collection($roles),
            'permissions' => CompanyPermission::catalog(),
        ]);
    }

    /** POST /api/company/roles */
    public function store(SaveTeamRoleRequest $request): JsonResponse
    {
        $permissions = $request->permissions();

        if (! $request->user()->companyMember->canGrant($permissions)) {
            return response()->json(['message' => self::GRANT_MESSAGE], 403);
        }

        $role = $request->company()->teamRoles()->create($request->roleData());

        return (new TeamRoleResource($role->loadCount('members')))->response()->setStatusCode(201);
    }

    /** PUT /api/company/roles/{role} */
    public function update(SaveTeamRoleRequest $request, TeamRole $role): TeamRoleResource|JsonResponse
    {
        $actor = $request->user()->companyMember;
        $this->ensureOwnRole($request, $role);
        $permissions = $request->permissions();

        // Ni tocar un rol "superior" al propio, ni subirle permisos que uno no tiene.
        if (! $actor->canGrant($role->permissions) || ! $actor->canGrant($permissions)) {
            return response()->json(['message' => self::GRANT_MESSAGE], 403);
        }

        $role->update($request->roleData());

        return new TeamRoleResource($role->loadCount('members'));
    }

    /** DELETE /api/company/roles/{role} — solo si nadie lo tiene asignado. */
    public function destroy(Request $request, TeamRole $role): JsonResponse
    {
        $this->ensureOwnRole($request, $role);

        if (! $request->user()->companyMember->canGrant($role->permissions)) {
            return response()->json(['message' => self::GRANT_MESSAGE], 403);
        }

        return self::deleteIfUnused($role);
    }

    /** Borra el rol, o responde 422 si hay miembros con él (se reasignan primero). */
    public static function deleteIfUnused(TeamRole $role): JsonResponse
    {
        $inUse = $role->members()->count();

        if ($inUse > 0) {
            return response()->json([
                'message' => $inUse === 1
                    ? 'Un miembro tiene este rol. Asígnale otro antes de borrarlo.'
                    : "{$inUse} miembros tienen este rol. Asígnales otro antes de borrarlo.",
            ], 422);
        }

        $role->delete(); // las invitaciones pendientes con este rol quedan como Miembro

        return response()->json(null, 204);
    }

    /** Un rol de otra empresa responde 404 (como si no existiera). */
    private function ensureOwnRole(Request $request, TeamRole $role): void
    {
        abort_unless($role->company_id === $request->user()->companyMember->company_id, 404);
    }
}
