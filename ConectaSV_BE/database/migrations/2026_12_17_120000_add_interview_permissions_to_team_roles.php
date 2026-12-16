<?php

use App\Support\CompanyPermission;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Permisos de la pestaña "Entrevistas". Antes, quien veía Candidatos veía la entrevista y quien
 * podía "Cambiar estado" la reprogramaba; para que nadie pierda acceso:
 *   - con "Ver candidatos": Ver entrevistas.
 *   - con "Cambiar estado": además gestionar entrevistas y todo el CRUD de apuntes.
 * Después el owner los ajusta en Equipo › Roles.
 */
return new class extends Migration
{
    private const FOR_VIEWERS = [CompanyPermission::INTERVIEWS_VIEW];

    private const FOR_MANAGERS = [
        CompanyPermission::INTERVIEWS_VIEW,
        CompanyPermission::INTERVIEWS_MANAGE,
        CompanyPermission::NOTES_VIEW,
        CompanyPermission::NOTES_CREATE,
        CompanyPermission::NOTES_UPDATE,
        CompanyPermission::NOTES_DELETE,
    ];

    public function up(): void
    {
        DB::table('team_roles')->orderBy('id')->each(function ($role) {
            $current = json_decode($role->permissions, true) ?? [];
            $new = match (true) {
                in_array(CompanyPermission::APPLICATIONS_MANAGE, $current, true) => self::FOR_MANAGERS,
                in_array(CompanyPermission::APPLICATIONS_VIEW, $current, true) => self::FOR_VIEWERS,
                default => [],
            };
            if ($new) {
                DB::table('team_roles')->where('id', $role->id)
                    ->update(['permissions' => json_encode(CompanyPermission::normalize(array_merge($current, $new)))]);
            }
        });
    }

    public function down(): void
    {
        DB::table('team_roles')->orderBy('id')->each(function ($role) {
            $permissions = array_values(array_diff(json_decode($role->permissions, true) ?? [], self::FOR_MANAGERS));
            DB::table('team_roles')->where('id', $role->id)->update(['permissions' => json_encode($permissions)]);
        });
    }
};
