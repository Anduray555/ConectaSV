<?php

namespace App\Models;

use Carbon\CarbonInterface;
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

    /** La app guarda en UTC; los textos para el estudiante van en su hora local. */
    public const TIMEZONE = 'America/El_Salvador';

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

    // Mensajes que recibe el estudiante en el chat (los mismos datos del correo).

    public function invitationMessage(): string
    {
        return implode("\n", ["Te invitamos a una entrevista para «{$this->application->offer->title}».", ...$this->details()]);
    }

    /** $before: la fecha que tenía. Con varias entrevistas pendientes, dice cuál cambió. */
    public function rescheduledMessage(CarbonInterface $before): string
    {
        return implode("\n", [
            "Cambiamos tu entrevista para «{$this->application->offer->title}». Estos son los datos nuevos:",
            ...$this->details(),
            // Si solo cambió el lugar, el enlace o la nota, no hay fecha anterior que mostrar.
            ...($before->equalTo($this->scheduled_at) ? [] : ['Fecha anterior: '.self::day($before).', '.self::hour($before)]),
        ]);
    }

    public function cancelledMessage(): string
    {
        return implode("\n", array_filter([
            "Cancelamos tu entrevista para «{$this->application->offer->title}».",
            'Era el '.self::day($this->scheduled_at).', '.self::hour($this->scheduled_at),
            $this->cancel_reason ? "Motivo: {$this->cancel_reason}" : null,
            'Tu postulación sigue abierta; te avisaremos qué sigue.',
        ]));
    }

    /** @return list<string> */
    private function details(): array
    {
        return array_values(array_filter([
            'Fecha: '.self::day($this->scheduled_at),
            'Hora: '.self::hour($this->scheduled_at),
            $this->modality === self::VIRTUAL ? 'Modalidad: virtual' : 'Modalidad: presencial',
            $this->modality === self::VIRTUAL ? "Enlace: {$this->meeting_url}" : "Lugar: {$this->location}",
            $this->notes ? "Nota: {$this->notes}" : null,
        ]));
    }

    private static function day(CarbonInterface $date): string
    {
        return $date->copy()->timezone(self::TIMEZONE)->locale('es')->translatedFormat('l j \\d\\e F \\d\\e Y');
    }

    private static function hour(CarbonInterface $date): string
    {
        return $date->copy()->timezone(self::TIMEZONE)->format('h:i A').' (hora de El Salvador)';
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
