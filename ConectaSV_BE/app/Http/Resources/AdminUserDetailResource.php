<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Un usuario con todos los campos que se pueden editar desde el panel admin
 * (GET /api/admin/users/{user}). Llena el formulario de edición.
 */
class AdminUserDetailResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $profile = $this->studentProfile;
        $member = $this->companyMember;
        $company = $member?->company;

        return [
            'id' => $this->id,
            'role' => $this->role->name,
            'first_name' => $this->first_name,
            'second_name' => $this->second_name,
            'first_surname' => $this->first_surname,
            'second_surname' => $this->second_surname,
            'email' => $this->email,
            'is_active' => $this->is_active,
            'created_at' => $this->created_at?->toIso8601String(),

            'student' => $profile ? [
                'university_id' => $profile->university_id,
                'career_id' => $profile->career_id,
                'student_code' => $profile->student_code,
                'interests' => $profile->interests->pluck('id'),
            ] : null,

            'company' => $member ? [
                'is_owner' => $member->isOwner(),
                'phone' => $member->phone,
                'id' => $company->id,
                'name' => $company->name,
                'sector_id' => $company->sector_id,
                'web_site' => $company->web_site,
                'contact_number' => $company->contact_number,
                'status' => $company->status,
            ] : null,
        ];
    }
}
