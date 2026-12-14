<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Rol interno creado por una empresa (p. ej. "Reclutador Jr."), con su lista de permisos
 * (App\Support\CompanyPermission). Los roles fijos "Owner" y "Miembro" no son filas de esta tabla.
 */
class TeamRole extends Model
{
    /** Nombres que no puede usar un rol propio, para no confundirse con los fijos. */
    public const RESERVED_NAMES = ['owner', 'miembro', 'member', 'propietario'];

    protected $fillable = ['company_id', 'name', 'description', 'permissions'];

    protected function casts(): array
    {
        return ['permissions' => 'array'];
    }

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    public function members(): HasMany
    {
        return $this->hasMany(CompanyMember::class);
    }
}
