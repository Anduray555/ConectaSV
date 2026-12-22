<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Entrega de un estudiante en una tarea. Flujo: Enviada -> Terminada (suma las horas de la tarea) o
 * Devuelta con comentario; para corregir se sube una versión nueva y la anterior queda en el historial.
 * El estado de la tarea para el estudiante es el de su última versión.
 */
class TaskSubmission extends Model
{
    public const SUBMITTED = 'submitted';

    public const RETURNED = 'returned';

    public const ACCEPTED = 'accepted';

    /** El día de la entrega se compara con el plazo en hora local (la app guarda en UTC). */
    public const TIMEZONE = 'America/El_Salvador';

    protected $fillable = [
        'project_task_id', 'application_id', 'version', 'file_path', 'file_name', 'link', 'comment',
        'status', 'return_comment', 'reviewed_by', 'reviewed_at',
    ];

    protected function casts(): array
    {
        return ['version' => 'integer', 'reviewed_at' => 'datetime'];
    }

    public function task(): BelongsTo
    {
        return $this->belongsTo(ProjectTask::class, 'project_task_id');
    }

    public function application(): BelongsTo
    {
        return $this->belongsTo(Application::class);
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    /** Entregada después de la fecha fin. Si la empresa amplía la fecha, deja de ser tardía. */
    public function isLate(ProjectTask $task): bool
    {
        return $this->created_at->copy()->setTimezone(self::TIMEZONE)->toDateString() > $task->end_date->toDateString();
    }
}
