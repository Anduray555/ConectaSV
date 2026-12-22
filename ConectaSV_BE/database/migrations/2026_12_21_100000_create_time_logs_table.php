<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Bitácora del servicio social (Seguimiento, parte 2; DECISIONES.md › Seguimiento).
 * Cada fila es una actividad que registra el estudiante seleccionado en una oferta con
 * tracking_type = time_log. Se agrupan por mes (de work_date) para enviarlas y validarlas.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('time_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('application_id')->constrained()->cascadeOnDelete();
            $table->date('work_date');
            // Medios puntos (0.5 a 12): un decimal basta.
            $table->decimal('hours', 4, 1);
            $table->text('activity');
            // Evidencia opcional: archivo en el disco privado y/o un enlace.
            $table->string('evidence_path')->nullable();
            $table->string('evidence_name')->nullable();
            $table->string('evidence_link', 500)->nullable();
            // draft | submitted | validated | returned (TimeLog::STATUSES).
            $table->string('status', 20)->default('draft');
            $table->text('return_comment')->nullable();
            $table->timestamp('submitted_at')->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->timestamps();

            $table->index(['application_id', 'work_date']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('time_logs');
    }
};
