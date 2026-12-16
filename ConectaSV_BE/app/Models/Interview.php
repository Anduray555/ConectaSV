<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Una entrevista de una postulación. Virtual (con enlace) o presencial (con ubicación).
 *
 * Situación (no se guarda, se calcula con la fecha):
 *   - upcoming: todavía no llega su hora. Se puede reprogramar o cancelar.
 *   - done: ya pasó su hora ("realizada"). No se toca; para otra, se agenda una nueva.
 *   - cancelled: la empresa la canceló antes de que pasara.
 */
class Interview extends Model
{
    public const VIRTUAL = 'virtual';
    public const IN_PERSON = 'presencial';
    public const MODALITIES = [self::VIRTUAL, self::IN_PERSON];

    protected $fillable = [
        'application_id', 'modality', 'scheduled_at', 'meeting_url', 'location', 'notes',
        'created_by', 'times_rescheduled', 'cancelled_at', 'cancel_reason',
    ];

    protected function casts(): array
    {
        return [
            'scheduled_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }

    public function application(): BelongsTo
    {
        return $this->belongsTo(Application::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /** No canceladas. */
    public function scopeActive(Builder $query): Builder
    {
        return $query->whereNull('cancelled_at');
    }

    public function status(): string
    {
        return match (true) {
            $this->cancelled_at !== null => 'cancelled',
            $this->scheduled_at->isFuture() => 'upcoming',
            default => 'done',
        };
    }

    public function isUpcoming(): bool
    {
        return $this->status() === 'upcoming';
    }

    /** Datos que comparten la empresa y el estudiante (la nota es para el estudiante). */
    public function toPublicArray(): array
    {
        return [
            'id' => $this->id,
            'status' => $this->status(),
            'modality' => $this->modality,
            'at' => $this->scheduled_at->toIso8601String(),
            'meeting_url' => $this->meeting_url,
            'location' => $this->location,
            'notes' => $this->notes,
            'rescheduled' => $this->times_rescheduled > 0,
            'cancelled_at' => $this->cancelled_at?->toIso8601String(),
            'cancel_reason' => $this->cancel_reason,
        ];
    }
}
