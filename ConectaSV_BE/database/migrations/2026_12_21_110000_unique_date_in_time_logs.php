<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Bitácora: un solo registro por fecha en cada servicio social (decisión del 2026-12-21).
 * El índice único lo garantiza aunque lleguen dos envíos del formulario a la vez.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('time_logs', function (Blueprint $table) {
            $table->unique(['application_id', 'work_date']);
            $table->dropIndex(['application_id', 'work_date']);
        });
    }

    public function down(): void
    {
        Schema::table('time_logs', function (Blueprint $table) {
            $table->index(['application_id', 'work_date']);
            $table->dropUnique(['application_id', 'work_date']);
        });
    }
};
