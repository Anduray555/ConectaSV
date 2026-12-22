<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Un registro de la bitácora. El archivo de evidencia no tiene URL pública (está en el disco
 * privado): se descarga con GET .../time-logs/{id}/evidence, que revisa quién lo pide.
 */
class TimeLogResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'work_date' => $this->work_date->toDateString(),
            'hours' => (float) $this->hours,
            'activity' => $this->activity,
            'evidence_name' => $this->evidence_name,
            'has_file' => $this->evidence_path !== null,
            'evidence_link' => $this->evidence_link,
            'status' => $this->status,
            'return_comment' => $this->return_comment,
            // Cuándo lo registró el estudiante (puede ser distinto del día de la actividad).
            'created_at' => $this->created_at?->toIso8601String(),
            'submitted_at' => $this->submitted_at?->toIso8601String(),
            'reviewed_at' => $this->reviewed_at?->toIso8601String(),
            'reviewer' => $this->whenLoaded('reviewer', fn () => $this->reviewer?->fullName()),
        ];
    }
}
