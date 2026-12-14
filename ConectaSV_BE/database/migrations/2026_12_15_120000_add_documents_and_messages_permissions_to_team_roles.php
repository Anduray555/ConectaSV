<?php

use App\Support\CompanyPermission;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Documentos SS y Mensajes pasan a tener permisos propios. Antes los veía todo miembro con rol,
 * así que a los roles que ya existían se les dan los cuatro permisos nuevos para que nadie pierda
 * acceso; después el owner puede quitarlos desde Equipo › Roles.
 */
return new class extends Migration
{
    private const NEW = [
        CompanyPermission::DOCUMENTS_VIEW,
        CompanyPermission::DOCUMENTS_MANAGE,
        CompanyPermission::MESSAGES_VIEW,
        CompanyPermission::MESSAGES_SEND,
    ];

    public function up(): void
    {
        DB::table('team_roles')->orderBy('id')->each(function ($role) {
            $permissions = CompanyPermission::normalize(array_merge(json_decode($role->permissions, true) ?? [], self::NEW));
            DB::table('team_roles')->where('id', $role->id)->update(['permissions' => json_encode($permissions)]);
        });
    }

    public function down(): void
    {
        DB::table('team_roles')->orderBy('id')->each(function ($role) {
            $permissions = array_values(array_diff(json_decode($role->permissions, true) ?? [], self::NEW));
            DB::table('team_roles')->where('id', $role->id)->update(['permissions' => json_encode($permissions)]);
        });
    }
};
