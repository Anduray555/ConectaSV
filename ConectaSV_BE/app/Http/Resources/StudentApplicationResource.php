<?php

namespace App\Http\Resources;

use App\Models\ApplicationState;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** Una postulación vista por el estudiante ("Mis postulaciones"). */
class StudentApplicationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $state = $this->state->name;

        return [
            'id' => $this->id,
            'state' => $this->stateKey(),
            'cover_letter' => $this->cover_letter,
            'created_at' => $this->created_at?->toIso8601String(),
            'decided_at' => $this->decided_at?->toIso8601String(),
            'withdrawn_at' => $this->withdrawn_at?->toIso8601String(),
            'can_withdraw' => $this->isInProgress(),
            // Todas sus entrevistas, incluidas las pasadas y las canceladas (el estudiante solo las ve).
            'interviews' => $this->interviews->map->toPublicArray()->values(),
            'rejection_reason' => $state === ApplicationState::REJECTED ? $this->rejection_reason : null,
            'offer' => new OfferResource($this->offer),
        ];
    }
}
