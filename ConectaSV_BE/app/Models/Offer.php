<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Collection;

class Offer extends Model
{
    public const MODALITIES = ['presencial', 'remoto', 'hibrido'];

    /**
     * Tipo de seguimiento de una oferta de servicio social (DECISIONES.md › Seguimiento):
     *   - time_log: el estudiante registra sus horas en una bitácora y la empresa las valida.
     *   - deliverables: la empresa define tareas con horas equivalentes y valida las entregas.
     * Empleos y prácticas no tienen seguimiento (null).
     */
    public const TRACKING_TIME_LOG = 'time_log';
    public const TRACKING_DELIVERABLES = 'deliverables';
    public const TRACKING_TYPES = [self::TRACKING_TIME_LOG, self::TRACKING_DELIVERABLES];

    /** Nombre del catálogo offer_statuses -> clave que usa la API (draft, published...). */
    public const STATUS_KEYS = [
        OfferStatus::DRAFT => 'draft',
        OfferStatus::PUBLISHED => 'published',
        OfferStatus::CLOSED => 'closed',
        OfferStatus::SUSPENDED => 'suspended',
    ];

    protected $fillable = [
        'company_id', 'created_by', 'offer_type_id', 'offer_status_id',
        'title', 'description', 'modality', 'department', 'municipality', 'salary',
        'hours_per_week', 'total_hours', 'tracking_type', 'start_date', 'end_date', 'application_deadline',
        'slots', 'published_at', 'closed_at',
    ];

    protected function casts(): array
    {
        return [
            'salary' => 'decimal:2',
            'start_date' => 'date',
            'end_date' => 'date',
            'application_deadline' => 'date',
            'published_at' => 'datetime',
            'closed_at' => 'datetime',
        ];
    }

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function type(): BelongsTo
    {
        return $this->belongsTo(OfferType::class, 'offer_type_id');
    }

    public function status(): BelongsTo
    {
        return $this->belongsTo(OfferStatus::class, 'offer_status_id');
    }

    public function tags(): BelongsToMany
    {
        return $this->belongsToMany(Tag::class);
    }

    public function applications(): HasMany
    {
        return $this->hasMany(Application::class);
    }

    /** Tareas del proyecto (solo servicio social con entregables), en el orden del plan. */
    public function tasks(): HasMany
    {
        return $this->hasMany(ProjectTask::class)->orderBy('start_date')->orderBy('end_date')->orderBy('id');
    }

    /**
     * Agrega applications_count (postulaciones sin contar retiradas) y selected_count
     * (seleccionados y finalizados, que son los cupos usados).
     */
    public function scopeWithApplicationCounts(Builder $query): Builder
    {
        return $query->withCount(self::applicationCounts());
    }

    /** Lo mismo que withApplicationCounts, para una oferta ya cargada. */
    public function loadApplicationCounts(): self
    {
        return $this->loadCount(self::applicationCounts());
    }

    private static function applicationCounts(): array
    {
        return [
            'applications as applications_count' => fn (Builder $q) => $q->where('application_state_id', '!=', ApplicationState::idOf(ApplicationState::WITHDRAWN)),
            'applications as selected_count' => fn (Builder $q) => $q->inStates(Application::PLACED),
        ];
    }

    /**
     * Cupos libres. `slots` es el total que pidió la empresa; un cupo se usa solo cuando
     * la empresa selecciona a un candidato (no al postular).
     */
    public function remainingSlots(): int
    {
        $selected = $this->selected_count ?? $this->applications()->inStates(Application::PLACED)->count();

        return max(0, $this->slots - $selected);
    }

    /** % de los tags de la oferta que tiene el estudiante (0 si la oferta no pide tags). */
    public function matchFor(Collection $studentTagIds): int
    {
        $offerTagIds = $this->tags->pluck('id');

        return $offerTagIds->isEmpty()
            ? 0
            : (int) round($offerTagIds->intersect($studentTagIds)->count() / $offerTagIds->count() * 100);
    }

    public function isSocialService(): bool
    {
        return $this->offer_type_id === OfferType::idOf(OfferType::SOCIAL_SERVICE);
    }

    /**
     * El tipo de seguimiento se puede cambiar mientras nadie esté seleccionado: después ya hay
     * registros de horas o entregas que dependen de él (decisión del 2026-12-16).
     */
    public function trackingLocked(): bool
    {
        return ($this->selected_count ?? $this->applications()->inStates(Application::PLACED)->count()) > 0;
    }

    public function hasStatus(string $name): bool
    {
        return $this->offer_status_id === OfferStatus::idOf($name);
    }

    /** Cierra las publicadas cuya fecha límite ya pasó. Devuelve cuántas cerró. */
    public static function closeExpired(?int $companyId = null): int
    {
        return static::expired()
            ->when($companyId, fn (Builder $q) => $q->where('company_id', $companyId))
            ->update(['offer_status_id' => OfferStatus::idOf(OfferStatus::CLOSED), 'closed_at' => now()]);
    }

    /**
     * Ofertas que ven los estudiantes: publicadas, de empresas aprobadas y con plazo abierto.
     * Se excluyen las de empresas sin miembros (owner borrado directo en la base): nadie podría
     * revisar las postulaciones, y la empresa se borra en la siguiente limpieza (Company::prunable).
     */
    public function scopeVisibleToStudents(Builder $query): Builder
    {
        return $query
            ->where('offer_status_id', OfferStatus::idOf(OfferStatus::PUBLISHED))
            ->whereDate('application_deadline', '>=', today())
            ->whereHas('company', fn (Builder $c) => $c->where('status', Company::APPROVED)->has('members'));
    }

    /** Publicadas cuya fecha límite ya pasó: las cierra el comando offers:close-expired. */
    public function scopeExpired(Builder $query): Builder
    {
        return $query
            ->where('offer_status_id', OfferStatus::idOf(OfferStatus::PUBLISHED))
            ->whereDate('application_deadline', '<', today());
    }
}
