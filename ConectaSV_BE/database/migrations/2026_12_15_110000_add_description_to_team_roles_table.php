<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Descripción breve y opcional de cada rol interno (p. ej. "Publica ofertas y coordina
 * entrevistas"), para que el equipo sepa para qué es cada rol sin revisar sus permisos.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('team_roles', function (Blueprint $table) {
            $table->string('description', 160)->nullable()->after('name');
        });
    }

    public function down(): void
    {
        Schema::table('team_roles', function (Blueprint $table) {
            $table->dropColumn('description');
        });
    }
};
