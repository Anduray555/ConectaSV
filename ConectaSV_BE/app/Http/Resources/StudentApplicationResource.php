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
            // Los datos de la entrevista solo importan mientras está en esa etapa.
            'interview' => $state === ApplicationState::INTERVIEW ? [
                'url' => $this->interview_url,
                'at' => $this->interview_at?->toIso8601String(),
                'notes' => $this->interview_notes,
            ] : null,
            'rejection_reason' => $state === ApplicationState::REJECTED ? $this->rejection_reason : null,
            'offer' => new OfferResource($this->offer),
        ];
    }
}
