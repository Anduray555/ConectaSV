<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Postulación de un estudiante a una oferta.
 *
 * Flujo: Pendiente -> En revisión -> Entrevista -> Seleccionado / Rechazado.
 *   - "En revisión" se pone sola cuando la empresa abre la postulación.
 *   - La empresa puede saltarse pasos (p. ej. de Pendiente a Rechazado).
 *   - Seleccionado y Rechazado son definitivos: así un cupo usado nunca se devuelve.
 *   - El estudiante puede retirarse mientras siga en proceso (Retirado también es definitivo).
 */
class Application extends Model
{
    /** Nombre del catálogo application_states -> clave que usa la API. */
    public const STATE_KEYS = [
        ApplicationState::PENDING => 'pending',
        ApplicationState::REVIEWING => 'reviewing',
        ApplicationState::INTERVIEW => 'interview',
        ApplicationState::SELECTED => 'selected',
        ApplicationState::REJECTED => 'rejected',
        ApplicationState::WITHDRAWN => 'withdrawn',
    ];

    /** Estados "en proceso": todavía se pueden mover o retirar. */
    public const IN_PROGRESS = [ApplicationState::PENDING, ApplicationState::REVIEWING, ApplicationState::INTERVIEW];

    protected $fillable = [
        'offer_id', 'student_profile_id', 'application_state_id', 'cover_letter',
        'interview_url', 'interview_at', 'interview_notes', 'rejection_reason',
        'decided_by', 'decided_at', 'withdrawn_at',
    ];

    protected function casts(): array
    {
        return [
            'interview_at' => 'datetime',
            'decided_at' => 'datetime',
            'withdrawn_at' => 'datetime',
        ];
    }

    public function offer(): BelongsTo
    {
        return $this->belongsTo(Offer::class);
    }

    public function studentProfile(): BelongsTo
    {
        return $this->belongsTo(StudentProfile::class);
    }

    public function state(): BelongsTo
    {
        return $this->belongsTo(ApplicationState::class, 'application_state_id');
    }

    public function decider(): BelongsTo
    {
        return $this->belongsTo(User::class, 'decided_by');
    }

    public function hasState(string $name): bool
    {
        return $this->application_state_id === ApplicationState::idOf($name);
    }

    public function isInProgress(): bool
    {
        return in_array($this->state->name, self::IN_PROGRESS, true);
    }

    public function stateKey(): string
    {
        return self::STATE_KEYS[$this->state->name];
    }

    /**
     * La empresa ve el correo del estudiante solo desde que lo invita a entrevista
     * (o si lo selecciona directo): antes solo ve su perfil académico y habilidades.
     */
    public function contactVisible(): bool
    {
        return $this->interview_at !== null || $this->state->name === ApplicationState::SELECTED;
    }

    /** Postulaciones en $names (nombres del catálogo). */
    public function scopeInStates(Builder $query, array $names): Builder
    {
        return $query->whereIn('application_state_id', ApplicationState::whereIn('name', $names)->pluck('id'));
    }
}
