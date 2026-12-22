<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Postulación de un estudiante a una oferta.
 *
 * Flujo: Pendiente -> En revisión -> Entrevista -> En proceso -> Seleccionado / Rechazado.
 *   - "En revisión" se pone sola cuando la empresa abre la postulación.
 *   - "En proceso" se pone sola cuando llega la hora de su última entrevista pendiente; si la
 *     empresa agenda otra, vuelve a "Entrevista" (como si esperara la primera).
 *   - La empresa puede saltarse pasos (p. ej. de Pendiente a Rechazado).
 *   - Seleccionado y Rechazado son definitivos: así un cupo usado nunca se devuelve.
 *   - Servicio social: Seleccionado -> Finalizado cuando completa sus horas y la empresa lo confirma.
 *   - El estudiante puede retirarse mientras siga en proceso (Retirado también es definitivo).
 */
class Application extends Model
{
    /** Nombre del catálogo application_states -> clave que usa la API. */
    public const STATE_KEYS = [
        ApplicationState::PENDING => 'pending',
        ApplicationState::REVIEWING => 'reviewing',
        ApplicationState::INTERVIEW => 'interview',
        ApplicationState::IN_PROCESS => 'in_process',
        ApplicationState::SELECTED => 'selected',
        ApplicationState::REJECTED => 'rejected',
        ApplicationState::WITHDRAWN => 'withdrawn',
        ApplicationState::FINISHED => 'finished',
    ];

    /**
     * Ocupan un cupo de la oferta: los seleccionados y los que ya finalizaron su servicio social
     * (terminar no libera el cupo: la convocatoria ya se llenó con esa persona).
     */
    public const PLACED = [ApplicationState::SELECTED, ApplicationState::FINISHED];

    /** Estados "en proceso": todavía se pueden mover o retirar. */
    public const IN_PROGRESS = [ApplicationState::PENDING, ApplicationState::REVIEWING, ApplicationState::INTERVIEW, ApplicationState::IN_PROCESS];

    /** Etapa de entrevistas: se gestiona desde la pestaña Entrevistas. */
    public const INTERVIEW_STAGE = [ApplicationState::INTERVIEW, ApplicationState::IN_PROCESS];

    protected $fillable = [
        'offer_id', 'student_profile_id', 'application_state_id', 'cover_letter',
        'rejection_reason',
        'decided_by', 'decided_at', 'withdrawn_at',
    ];

    protected function casts(): array
    {
        return [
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

    /** Entrevistas de la postulación, de la más antigua a la más reciente. */
    public function interviews(): HasMany
    {
        return $this->hasMany(Interview::class)->orderBy('scheduled_at')->orderBy('id');
    }

    /** Bitácora del servicio social (solo ofertas con tracking_type = time_log). */
    public function timeLogs(): HasMany
    {
        return $this->hasMany(TimeLog::class);
    }

    /** Entregas de tareas (solo ofertas con tracking_type = deliverables). */
    public function taskSubmissions(): HasMany
    {
        return $this->hasMany(TaskSubmission::class);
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
        if (in_array($this->state->name, self::PLACED, true)) {
            return true;
        }

        return $this->relationLoaded('interviews') ? $this->interviews->isNotEmpty() : $this->interviews()->exists();
    }

    /**
     * Pasa a "En proceso" las postulaciones en Entrevista cuya última entrevista pendiente ya
     * llegó a su hora (ninguna más por delante). Lo corre `interviews:mark-in-process` cada minuto
     * y también las pantallas que muestran estados, para no depender de que corra schedule:work.
     * Si solo tiene entrevistas canceladas se queda en Entrevista: la empresa decide qué sigue.
     */
    public static function markInProcess(): int
    {
        return static::where('application_state_id', ApplicationState::idOf(ApplicationState::INTERVIEW))
            ->whereHas('interviews', fn ($q) => $q->active()->where('scheduled_at', '<=', now()))
            ->whereDoesntHave('interviews', fn ($q) => $q->active()->where('scheduled_at', '>', now()))
            ->update(['application_state_id' => ApplicationState::idOf(ApplicationState::IN_PROCESS), 'updated_at' => now()]);
    }

    /**
     * Compatibilidad del estudiante con la oferta (el mismo cálculo que ve en Explorar), para
     * CompanyApplicationResource. Necesita cargados studentProfile.tags y offer.tags.
     */
    public function addMatch(): static
    {
        $studentTagIds = $this->studentProfile->tags->pluck('id');
        $this->match = $this->offer->matchFor($studentTagIds);
        $this->matched_tag_ids = $this->offer->tags->pluck('id')->intersect($studentTagIds)->values();

        return $this;
    }

    /** Postulaciones en $names (nombres del catálogo). */
    public function scopeInStates(Builder $query, array $names): Builder
    {
        return $query->whereIn('application_state_id', ApplicationState::whereIn('name', $names)->pluck('id'));
    }
}
