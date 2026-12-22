<?php

namespace App\Http\Resources;

use App\Models\Application;
use App\Models\OfferType;
use App\Support\CompanyPermission;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'first_name' => $this->first_name,
            'second_name' => $this->second_name,
            'first_surname' => $this->first_surname,
            'second_surname' => $this->second_surname,
            'email' => $this->email,
            'role' => $this->role->name,
            'is_active' => $this->is_active,
            // null = sin foto (el frontend muestra las iniciales).
            'avatar_url' => $this->avatarUrl(),
            'student_profile' => $this->whenLoaded('studentProfile', fn () => [
                'student_code' => $this->studentProfile->student_code,
                'university' => $this->studentProfile->university->only(['id', 'name', 'short_name']),
                'career' => $this->studentProfile->career->only(['id', 'name']),
                'interests' => $this->studentProfile->interests->map->only(['id', 'name'])->values(),
                'tags' => TagResource::collection($this->studentProfile->tags),
                'about' => $this->studentProfile->about,
                // null = aún no pasa por "Completa tu perfil"; el frontend la muestra.
                'onboarded_at' => $this->studentProfile->onboarded_at?->toIso8601String(),
                // Lo seleccionaron (o ya finalizó) en un servicio social: ve "Seguimiento" aunque
                // no haya marcado el interés en Servicio Social (si no, no podría llevar su bitácora).
                'has_social_service' => $this->studentProfile->applications()
                    ->inStates(Application::PLACED)
                    ->whereHas('offer', fn ($q) => $q->where('offer_type_id', OfferType::idOf(OfferType::SOCIAL_SERVICE)))
                    ->exists(),
            ]),
            'company_member' => $this->whenLoaded('companyMember', fn () => [
                'phone' => $this->companyMember->phone,
                'role' => $this->companyMember->companyRole->name,
                // Atajo para el frontend: muestra u oculta lo que solo puede hacer el owner.
                'is_owner' => $this->companyMember->isOwner(),
                // Rol interno (null = Miembro) y sus permisos: el frontend arma el menú y los
                // botones con esto. La protección real está en la API (company.can).
                'team_role' => $this->companyMember->teamRole?->only(['id', 'name']),
                'permissions' => $this->companyMember->permissions(),
                'waiting_for_role' => $this->companyMember->isWaitingForRole(),
                // Para el aviso "hay miembros sin rol": solo a quien puede asignar roles.
                'members_without_role' => $this->companyMember->hasPermission(CompanyPermission::TEAM_ASSIGN)
                    ? $this->companyMember->company->membersWithoutRole()->count()
                    : null,
                // null = el owner aún no pasa por "Invita a tu equipo".
                'onboarded_at' => $this->companyMember->onboarded_at?->toIso8601String(),
                'company' => [
                    'id' => $this->companyMember->company->id,
                    'name' => $this->companyMember->company->name,
                    // pending | approved | rejected (revisión del admin)
                    'status' => $this->companyMember->company->status,
                    'rejection_reason' => $this->companyMember->company->rejection_reason,
                    'logo_url' => $this->companyMember->company->logoUrl(),
                    'web_site' => $this->companyMember->company->web_site,
                    'contact_number' => $this->companyMember->company->contact_number,
                    'sector' => $this->companyMember->company->sector->name,
                    'sector_id' => $this->companyMember->company->sector_id,
                    'description' => $this->companyMember->company->description,
                    'department' => $this->companyMember->company->department,
                    'municipality' => $this->companyMember->company->municipality,
                ],
            ]),
        ];
    }
}
