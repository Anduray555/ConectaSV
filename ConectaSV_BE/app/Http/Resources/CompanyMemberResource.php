<?php

namespace App\Http\Resources;

use App\Models\CompanyMember;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Un miembro de la empresa tal como se ve en "Equipo" (y en el detalle de empresa del admin).
 * El `id` es el de company_members (no el del usuario): es el que usan las rutas.
 *
 * @mixin CompanyMember
 */
class CompanyMemberResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $user = $this->user;
        $actor = $request->user()?->companyMember;

        return [
            'id' => $this->id,
            'user_id' => $user->id,
            'full_name' => collect([$user->first_name, $user->second_name, $user->first_surname, $user->second_surname])
                ->filter()
                ->implode(' '),
            'email' => $user->email,
            'phone' => $this->phone,
            'avatar_url' => $user->avatarUrl(),
            // Rol global (owner | member) y rol interno (null = Miembro, sin rol asignado).
            'role' => $this->companyRole->name,
            'team_role' => $this->teamRole?->only(['id', 'name']),
            'is_owner' => $this->isOwner(),
            'is_active' => $user->is_active,
            'joined_at' => $this->created_at?->toIso8601String(),
            // ¿Quien consulta puede cambiarle el rol o desactivarlo? (el admin siempre, salvo al owner)
            'manageable' => $actor ? $actor->canManage($this->resource) : ! $this->isOwner(),
        ];
    }
}
