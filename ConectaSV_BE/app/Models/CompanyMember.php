<?php

namespace App\Models;

use App\Support\CompanyPermission;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CompanyMember extends Model
{
    protected $fillable = ['company_id', 'user_id', 'company_role_id', 'team_role_id', 'phone', 'onboarded_at'];

    protected function casts(): array
    {
        return ['onboarded_at' => 'datetime'];
    }

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** Rol GLOBAL: owner o member. */
    public function companyRole(): BelongsTo
    {
        return $this->belongsTo(CompanyRole::class);
    }

    /** Rol interno de la empresa; null = "Miembro" (sin rol asignado). */
    public function teamRole(): BelongsTo
    {
        return $this->belongsTo(TeamRole::class);
    }

    public function isOwner(): bool
    {
        return $this->companyRole?->name === CompanyRole::OWNER;
    }

    /** Miembro sin rol interno: solo ve Dashboard y Perfil de empresa. */
    public function isWaitingForRole(): bool
    {
        return ! $this->isOwner() && $this->team_role_id === null;
    }

    // ---------- Permisos ----------

    /** @return list<string> El owner tiene todos; un miembro, los de su rol (ninguno sin rol). */
    public function permissions(): array
    {
        if ($this->isOwner()) {
            return CompanyPermission::all();
        }

        return $this->teamRole?->permissions ?? [];
    }

    public function hasPermission(string $permission): bool
    {
        return in_array($permission, $this->permissions(), true);
    }

    /** @param  list<string>  $permissions */
    public function hasAnyPermission(array $permissions): bool
    {
        return array_intersect($permissions, $this->permissions()) !== [];
    }

    /**
     * Regla de seguridad de la delegación: nadie da permisos que él mismo no tiene.
     *
     * @param  list<string>  $permissions
     */
    public function canGrant(array $permissions): bool
    {
        return array_diff($permissions, $this->permissions()) === [];
    }

    /**
     * ¿Puede cambiarle el rol o desactivar a $target? Nunca al owner ni a sí mismo, y solo a
     * quien no tenga permisos que él no tiene (un reclutador no puede degradar a su jefe).
     */
    public function canManage(CompanyMember $target): bool
    {
        return $target->company_id === $this->company_id
            && ! $target->is($this)
            && ! $target->isOwner()
            && $this->canGrant($target->permissions());
    }
}
