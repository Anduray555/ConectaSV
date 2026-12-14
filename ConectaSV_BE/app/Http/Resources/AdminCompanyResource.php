<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** Una empresa tal como la ve el panel de administración. */
class AdminCompanyResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $owner = $this->owner?->user;

        return [
            'id' => $this->id,
            'name' => $this->name,
            'sector' => $this->sector?->name,
            'web_site' => $this->web_site,
            'description' => $this->description,
            'department' => $this->department,
            'municipality' => $this->municipality,
            'contact_number' => $this->contact_number,
            'logo_url' => $this->logoUrl(),
            'status' => $this->status,
            'rejection_reason' => $this->rejection_reason,
            'reviewed_at' => $this->reviewed_at?->toIso8601String(),
            'members_count' => $this->whenCounted('members'),
            'owner' => $owner ? [
                'name' => trim("{$owner->first_name} {$owner->first_surname}"),
                'email' => $owner->email,
            ] : null,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
