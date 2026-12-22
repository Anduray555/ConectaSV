<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Registro de la bitácora de servicio social (DECISIONES.md › Seguimiento).
 *
 * Flujo: Borrador -> Enviado (el estudiante lo envía solo o con todo el mes) -> Validado, o
 * Devuelto con comentario (lo corrige y lo reenvía). Un registro validado ya no se toca.
 * Un solo registro por fecha en cada servicio social (índice único).
 * La empresa no ve los borradores: son del estudiante hasta que los envía.
 */
class TimeLog extends Model
{
    public const DRAFT = 'draft';

    public const SUBMITTED = 'submitted';

    public const VALIDATED = 'validated';

    public const RETURNED = 'returned';

    public const STATUSES = [self::DRAFT, self::SUBMITTED, self::VALIDATED, self::RETURNED];

    /** El estudiante los puede editar, borrar y enviar. */
    public const EDITABLE = [self::DRAFT, self::RETURNED];

    /** Tope de horas por día sumando todos sus registros (decisión del 2026-12-16). */
    public const MAX_HOURS_PER_DAY = 12;

    protected $fillable = [
        'application_id', 'work_date', 'hours', 'activity',
        'evidence_path', 'evidence_name', 'evidence_link',
        'status', 'return_comment', 'submitted_at', 'reviewed_by', 'reviewed_at',
    ];

    protected function casts(): array
    {
        return [
            'work_date' => 'date',
            'hours' => 'float',
            'submitted_at' => 'datetime',
            'reviewed_at' => 'datetime',
        ];
    }

    public function application(): BelongsTo
    {
        return $this->belongsTo(Application::class);
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    public function isEditable(): bool
    {
        return in_array($this->status, self::EDITABLE, true);
    }

    /** "2026-12": el mes al que pertenece (por la fecha de la actividad). */
    public function month(): string
    {
        return $this->work_date->format('Y-m');
    }

    /** Registros de un mes "YYYY-MM". */
    public function scopeInMonth(Builder $query, string $month): Builder
    {
        $start = Carbon::createFromFormat('!Y-m', $month);

        return $query->whereBetween('work_date', [$start->toDateString(), $start->copy()->endOfMonth()->toDateString()]);
    }

    /** Lo que ve la empresa: todo menos los borradores. */
    public function scopeVisibleToCompany(Builder $query): Builder
    {
        return $query->where('status', '!=', self::DRAFT);
    }
}
