<?php

namespace App\Http\Resources;

use App\Models\Offer;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Una postulación vista por la empresa (Candidatos y Entrevistas). El correo del estudiante solo
 * aparece desde que se le invita a entrevista; el controlador agrega `match`.
 * Necesita cargadas las relaciones state, decider, interviews, offer y studentProfile.
 */
class CompanyApplicationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $profile = $this->studentProfile;
        $user = $profile->user;

        return [
            'id' => $this->id,
            'state' => $this->stateKey(),
            'cover_letter' => $this->cover_letter,
            'created_at' => $this->created_at?->toIso8601String(),
            'decided_at' => $this->decided_at?->toIso8601String(),
            'decided_by' => $this->decider ? trim("{$this->decider->first_name} {$this->decider->first_surname}") : null,
            'withdrawn_at' => $this->withdrawn_at?->toIso8601String(),
            // Todas sus entrevistas (pasadas, pendientes y canceladas), de la más antigua a la más reciente.
            'interviews' => $this->interviews->map->toPublicArray()->values(),
            'rejection_reason' => $this->rejection_reason,
            'match' => $this->match ?? 0,
            'matched_tag_ids' => $this->matched_tag_ids ?? [],
            'student' => [
                'name' => collect([$user->first_name, $user->second_name, $user->first_surname, $user->second_surname])->filter()->implode(' '),
                'avatar_url' => $user->avatarUrl(),
                'email' => $this->contactVisible() ? $user->email : null,
                'university' => $profile->university->only(['id', 'name', 'short_name']),
                'career' => $profile->career->only(['id', 'name']),
                'tags' => $profile->tags->map->only(['id', 'name'])->values(),
            ],
            'offer' => [
                'id' => $this->offer->id,
                'title' => $this->offer->title,
                'type' => $this->offer->type->name,
                'status' => Offer::STATUS_KEYS[$this->offer->status->name] ?? $this->offer->status->name,
                'slots' => $this->offer->slots,
                'remaining_slots' => $this->offer->remainingSlots(),
            ],
        ];
    }
}
