<?php

namespace App\Models;

use App\Support\PublicImage;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Prunable;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Company extends Model
{
    // Limpieza automática (php artisan model:prune, programada cada hora en routes/console.php).
    use Prunable;

    /** Estados de revisión: una empresa nueva espera a que un admin la apruebe. */
    public const PENDING = 'pending';
    public const APPROVED = 'approved';
    public const REJECTED = 'rejected';

    public const STATUSES = [self::PENDING, self::APPROVED, self::REJECTED];

    protected $fillable = [
        'sector_id', 'name', 'web_site', 'contact_number', 'logo_path',
        'description', 'department', 'municipality',
        'status', 'reviewed_at', 'reviewed_by', 'rejection_reason',
    ];

    protected function casts(): array
    {
        return ['reviewed_at' => 'datetime'];
    }

    public function sector(): BelongsTo
    {
        return $this->belongsTo(Sector::class);
    }

    public function members(): HasMany
    {
        return $this->hasMany(CompanyMember::class);
    }

    /** El miembro owner: quien registró la empresa. */
    public function owner(): HasOne
    {
        return $this->hasOne(CompanyMember::class)
            ->whereHas('companyRole', fn ($q) => $q->where('name', CompanyRole::OWNER));
    }

    public function offers(): HasMany
    {
        return $this->hasMany(Offer::class);
    }

    public function invitations(): HasMany
    {
        return $this->hasMany(CompanyInvitation::class);
    }

    /** El administrador que aprobó o rechazó la empresa. */
    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    /**
     * Qué pasa con la empresa cuando su owner se elimina (lo llama User::booted):
     *   - si tiene otros miembros, el más antiguo (activo primero) pasa a ser owner;
     *   - si no queda nadie, la empresa se elimina con su logo.
     */
    public function handOverFrom(CompanyMember $leaving): void
    {
        $heir = $this->members()
            ->whereKeyNot($leaving->id)
            ->join('users', 'users.id', '=', 'company_members.user_id')
            ->orderByDesc('users.is_active')
            ->orderBy('company_members.created_at')
            ->orderBy('company_members.id')
            ->select('company_members.*')
            ->first();

        if (! $heir) {
            PublicImage::delete($this->logo_path);
            $this->delete(); // la FK borra miembros e invitaciones (cascade)

            return;
        }

        $heir->update(['company_role_id' => CompanyRole::where('name', CompanyRole::OWNER)->value('id'), 'team_role_id' => null]);
    }

    /**
     * Pasa la propiedad a otro miembro (lo hace el admin). El owner anterior queda como Miembro
     * sin rol interno; el admin o el nuevo owner le asignan uno después.
     */
    public function transferOwnershipTo(CompanyMember $heir): void
    {
        $this->members()->whereKeyNot($heir->id)
            ->where('company_role_id', CompanyRole::idOf(CompanyRole::OWNER))
            ->update(['company_role_id' => CompanyRole::idOf(CompanyRole::MEMBER), 'team_role_id' => null]);

        $heir->update(['company_role_id' => CompanyRole::idOf(CompanyRole::OWNER), 'team_role_id' => null]);
    }

    /** Miembros activos que esperan rol (para el aviso a quien asigna roles). */
    public function membersWithoutRole(): HasMany
    {
        return $this->members()
            ->whereNull('team_role_id')
            ->where('company_role_id', '!=', CompanyRole::idOf(CompanyRole::OWNER))
            ->whereHas('user', fn ($q) => $q->where('is_active', true));
    }

    public function teamRoles(): HasMany
    {
        return $this->hasMany(TeamRole::class);
    }

    /**
     * Empresas sin ningún miembro. Pasa si se borra al owner directo en la base de datos
     * (ahí no corre handOverFrom). Se da 1 hora de margen por si un registro está en curso.
     */
    public function prunable(): Builder
    {
        return static::whereDoesntHave('members')->where('created_at', '<', now()->subHour());
    }

    /** Antes de borrar cada empresa huérfana, se borra también su logo. */
    protected function pruning(): void
    {
        PublicImage::delete($this->logo_path);
    }

    public function isApproved(): bool
    {
        return $this->status === self::APPROVED;
    }

    /** URL pública del logo, o null si no tiene. */
    public function logoUrl(): ?string
    {
        return PublicImage::url($this->logo_path);
    }
}
