<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Roles internos de cada empresa (especificación del 2026-12-14, ver reportes/docs/contexto/DECISIONES.md).
 *
 * - company_roles sigue siendo el rol GLOBAL de la cuenta: owner o member. "recruiter" pasa a
 *   llamarse "member": los reclutadores que ya existían quedan como Miembro (sin rol interno)
 *   hasta que el owner les asigne uno.
 * - team_roles: roles que crea cada empresa, con su lista de permisos (App\Support\CompanyPermission).
 *   "Owner" y "Miembro" no se guardan aquí: son fijos (el owner tiene todo; Miembro = sin rol).
 * - company_members.team_role_id y company_invitations.team_role_id: el rol interno asignado
 *   (null = Miembro).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('team_roles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained()->cascadeOnDelete();
            $table->string('name', 60);
            $table->json('permissions');
            $table->timestamps();

            $table->unique(['company_id', 'name']);
        });

        Schema::table('company_members', function (Blueprint $table) {
            // Sin onDelete: un rol con miembros no se borra (lo revisa la API con un mensaje
            // claro). NO ACTION en vez de RESTRICT para que, al borrar una empresa, Postgres
            // pueda borrar en cascada sus miembros y sus roles en la misma operación.
            $table->foreignId('team_role_id')->nullable()->after('company_role_id')->constrained('team_roles');
        });

        Schema::table('company_invitations', function (Blueprint $table) {
            // Si se borra el rol, la invitación sigue sirviendo: entra como Miembro.
            $table->foreignId('team_role_id')->nullable()->after('company_role_id')->constrained('team_roles')->nullOnDelete();
        });

        DB::table('company_roles')->where('name', 'recruiter')->update(['name' => 'member']);
    }

    public function down(): void
    {
        DB::table('company_roles')->where('name', 'member')->update(['name' => 'recruiter']);

        Schema::table('company_invitations', function (Blueprint $table) {
            $table->dropConstrainedForeignId('team_role_id');
        });

        Schema::table('company_members', function (Blueprint $table) {
            $table->dropConstrainedForeignId('team_role_id');
        });

        Schema::dropIfExists('team_roles');
    }
};
