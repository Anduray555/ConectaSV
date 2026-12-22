<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Reporte que la empresa sube para una tarea terminada de un estudiante (uno por pareja). */
class TaskReport extends Model
{
    protected $fillable = ['project_task_id', 'application_id', 'uploaded_by', 'file_path', 'file_name'];

    public function task(): BelongsTo
    {
        return $this->belongsTo(ProjectTask::class, 'project_task_id');
    }

    public function application(): BelongsTo
    {
        return $this->belongsTo(Application::class);
    }
}
