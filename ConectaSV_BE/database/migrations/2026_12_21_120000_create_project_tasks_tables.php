<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Entregables del servicio social (Seguimiento, parte 3; DECISIONES.md › Seguimiento).
 *   - project_tasks: tareas del proyecto (oferta), iguales para todos sus seleccionados.
 *   - task_submissions: entregas de cada estudiante. Cada corrección es una versión nueva: las
 *     anteriores se conservan con su comentario.
 *   - task_reports: reporte que la empresa sube por tarea y estudiante (el PDF no se guarda).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('project_tasks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('offer_id')->constrained()->cascadeOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('name', 150);
            $table->text('description')->nullable();
            $table->date('start_date');
            $table->date('end_date');
            // Medios puntos. La suma de las tareas no pasa de offers.total_hours.
            $table->decimal('hours', 6, 1);
            $table->timestamps();

            $table->index(['offer_id', 'start_date']);
        });

        Schema::create('task_submissions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_task_id')->constrained()->cascadeOnDelete();
            $table->foreignId('application_id')->constrained()->cascadeOnDelete();
            $table->unsignedSmallInteger('version');
            // Archivo en el disco privado y/o un enlace (al menos uno).
            $table->string('file_path')->nullable();
            $table->string('file_name')->nullable();
            $table->string('link', 500)->nullable();
            $table->text('comment')->nullable();
            // submitted | returned | accepted (TaskSubmission).
            $table->string('status', 20)->default('submitted');
            $table->text('return_comment')->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->timestamps();

            // Un doble clic no crea dos veces la misma versión.
            $table->unique(['project_task_id', 'application_id', 'version']);
            $table->index('application_id');
        });

        Schema::create('task_reports', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_task_id')->constrained()->cascadeOnDelete();
            $table->foreignId('application_id')->constrained()->cascadeOnDelete();
            $table->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('file_path');
            $table->string('file_name');
            $table->timestamps();

            $table->unique(['project_task_id', 'application_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('task_reports');
        Schema::dropIfExists('task_submissions');
        Schema::dropIfExists('project_tasks');
    }
};
