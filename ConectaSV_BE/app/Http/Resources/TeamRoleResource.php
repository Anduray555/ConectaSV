<?php

namespace App\Http\Resources;

use App\Models\TeamRole;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Rol interno de una empresa.
 * `editable`: si quien consulta puede editarlo, borrarlo o asignarlo (no tiene permisos que él
 * no tenga). Para el admin siempre es true.
 *
 * @mixin TeamRole
 */
class TeamRoleResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $actor = $request->user()?->companyMember;

        return [
            'id' => $this->id,
            'name' => $this->name,
            'description' => $this->description,
            'permissions' => $this->permissions,
            'members_count' => $this->whenCounted('members'),
            'editable' => $actor ? $actor->canGrant($this->permissions) : true,
        ];
    }
}
