<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Tarea (entregable) de un proyecto de servicio social (DECISIONES.md › Seguimiento). Es del
 * proyecto: la misma para todos los seleccionados. Desde la primera entrega sus horas quedan fijas
 * y no se puede borrar; nombre, descripción y fechas sí se editan.
 */
class ProjectTask extends Model
{
    protected $fillable = ['offer_id', 'created_by', 'name', 'description', 'start_date', 'end_date', 'hours'];

    protected function casts(): array
    {
        return ['start_date' => 'date', 'end_date' => 'date', 'hours' => 'float'];
    }

    public function offer(): BelongsTo
    {
        return $this->belongsTo(Offer::class);
    }

    public function submissions(): HasMany
    {
        return $this->hasMany(TaskSubmission::class);
    }

    public function reports(): HasMany
    {
        return $this->hasMany(TaskReport::class);
    }
}
