<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class Offer extends Model
{
    public const MODALITIES = ['presencial', 'remoto', 'hibrido'];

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
        'hours_per_week', 'total_hours', 'start_date', 'end_date', 'application_deadline',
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

    /** Ofertas que ven los estudiantes: publicadas, de empresas aprobadas y con plazo abierto. */
    public function scopeVisibleToStudents(Builder $query): Builder
    {
        return $query
            ->where('offer_status_id', OfferStatus::idOf(OfferStatus::PUBLISHED))
            ->whereDate('application_deadline', '>=', today())
            ->whereHas('company', fn (Builder $c) => $c->where('status', Company::APPROVED));
    }

    /** Publicadas cuya fecha límite ya pasó: las cierra el comando offers:close-expired. */
    public function scopeExpired(Builder $query): Builder
    {
        return $query
            ->where('offer_status_id', OfferStatus::idOf(OfferStatus::PUBLISHED))
            ->whereDate('application_deadline', '<', today());
    }
}
