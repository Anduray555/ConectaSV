<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CompanyRole extends Model
{
    public const OWNER = 'owner';
    // Rol global de quien entra por invitación. Antes se llamaba "recruiter"; lo que puede
    // hacer lo decide su rol interno (TeamRole).
    public const MEMBER = 'member';

    protected $fillable = ['name'];

    public static function idOf(string $name): int
    {
        return self::where('name', $name)->firstOrFail()->id;
    }

    public function companyMembers(): HasMany
    {
        return $this->hasMany(CompanyMember::class);
    }
}
