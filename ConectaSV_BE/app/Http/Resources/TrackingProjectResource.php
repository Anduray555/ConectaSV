<?php

namespace App\Http\Resources;

use App\Models\Application;
use App\Models\Offer;
use App\Models\ProjectTask;
use App\Models\TaskSubmission;
use App\Support\DeliveryBook;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Un proyecto de seguimiento (oferta de servicio social) visto por la empresa.
 * Necesita `status` cargado y los conteos students_count / finished_count. En el detalle trae
 * además `students`, con las postulaciones seleccionadas y finalizadas, y `tasks` si es con entregables.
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
            'tasks' => $this->whenLoaded('tasks', fn () => $this->tasksData()),
            'students' => $this->whenLoaded('applications', fn () => $this->applications->map(fn (Application $a) => [
                'application_id' => $a->id,
                'state' => $a->stateKey(),
                'selected_at' => $a->decided_at?->toIso8601String(),
                'name' => $a->studentProfile->user->fullName(),
                // Horas validadas y por validar: de la bitácora (los borradores no se ven) o de las tareas.
                ...$this->hours($a),
                'avatar_url' => $a->studentProfile->user->avatarUrl(),
                // Seleccionado: la empresa ya ve su correo (Application::contactVisible).
                'email' => $a->studentProfile->user->email,
                'university' => $a->studentProfile->university->only(['id', 'name', 'short_name']),
                'career' => $a->studentProfile->career->only(['id', 'name']),
            ])->values()),
        ];
    }

    private function hours(Application $a): array
    {
        if (! $this->resource->relationLoaded('tasks')) {
            return [
                'validated_hours' => (float) ($a->validated_hours ?? 0),
                'submitted_hours' => (float) ($a->submitted_hours ?? 0),
            ];
        }

        $sum = fn (string $status) => (float) $this->tasks
            ->filter(fn (ProjectTask $t) => DeliveryBook::status($t->submissions->where('application_id', $a->id)) === $status)
            ->sum('hours');

        return ['validated_hours' => $sum(TaskSubmission::ACCEPTED), 'submitted_hours' => $sum(TaskSubmission::SUBMITTED)];
    }

    /**
     * Las tareas con el estado de cada estudiante (`progress`, por application_id): lo usan la
     * pestaña Tareas y el Gantt. `locked`: ya tiene entregas (horas fijas y no se borra).
     */
    private function tasksData(): array
    {
        return $this->tasks->map(fn (ProjectTask $t) => [
            'id' => $t->id,
            'name' => $t->name,
            'description' => $t->description,
            'start_date' => $t->start_date->toDateString(),
            'end_date' => $t->end_date->toDateString(),
            'hours' => $t->hours,
            'locked' => $t->submissions->isNotEmpty(),
            'progress' => $this->applications->map(function (Application $a) use ($t) {
                $status = DeliveryBook::status($t->submissions->where('application_id', $a->id));

                return ['application_id' => $a->id, 'status' => $status, 'overdue' => DeliveryBook::overdue($t, $status)];
            })->values(),
        ])->values()->all();
    }
}
