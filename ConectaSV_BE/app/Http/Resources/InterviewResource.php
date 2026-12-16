<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Una fila de la pestaña Entrevistas: la entrevista con lo justo del candidato y la oferta.
 * Necesita cargadas creator, application.state, application.offer.type y
 * application.studentProfile (user, university, career).
 */
class InterviewResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $application = $this->application;
        $profile = $application->studentProfile;
        $user = $profile->user;

        return [
            ...$this->toPublicArray(),
            'created_by' => $this->creator ? trim("{$this->creator->first_name} {$this->creator->first_surname}") : null,
            'application' => [
                'id' => $application->id,
                'state' => $application->stateKey(),
                'student' => [
                    'name' => collect([$user->first_name, $user->second_name, $user->first_surname, $user->second_surname])->filter()->implode(' '),
                    'avatar_url' => $user->avatarUrl(),
                    'university' => $profile->university->only(['id', 'name', 'short_name']),
                    'career' => $profile->career->only(['id', 'name']),
                ],
                'offer' => [
                    'id' => $application->offer->id,
                    'title' => $application->offer->title,
                    'type' => $application->offer->type->name,
                ],
            ],
        ];
    }
}
