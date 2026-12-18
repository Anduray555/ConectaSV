<?php

namespace App\Http\Resources;

use App\Models\Application;
use App\Models\Offer;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Un proyecto de seguimiento (oferta de servicio social) visto por la empresa.
 * Necesita `status` cargado y los conteos students_count / finished_count. En el detalle trae
 * además `students`, con las postulaciones seleccionadas y finalizadas.
 */
class TrackingProjectResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'status' => Offer::STATUS_KEYS[$this->status->name] ?? $this->status->name,
            'tracking_type' => $this->tracking_type,
            'modality' => $this->modality,
            'total_hours' => $this->total_hours,
            'hours_per_week' => $this->hours_per_week,
            'start_date' => $this->start_date?->toDateString(),
            'end_date' => $this->end_date?->toDateString(),
            'slots' => $this->slots,
            'students_count' => (int) $this->students_count,
            'finished_count' => (int) $this->finished_count,
            'students' => $this->whenLoaded('applications', fn () => $this->applications->map(fn (Application $a) => [
                'application_id' => $a->id,
                'state' => $a->stateKey(),
                'selected_at' => $a->decided_at?->toIso8601String(),
                'name' => collect([
                    $a->studentProfile->user->first_name, $a->studentProfile->user->second_name,
                    $a->studentProfile->user->first_surname, $a->studentProfile->user->second_surname,
                ])->filter()->implode(' '),
                'avatar_url' => $a->studentProfile->user->avatarUrl(),
                // Seleccionado: la empresa ya ve su correo (Application::contactVisible).
                'email' => $a->studentProfile->user->email,
                'university' => $a->studentProfile->university->only(['id', 'name', 'short_name']),
                'career' => $a->studentProfile->career->only(['id', 'name']),
            ])->values()),
        ];
    }
}
