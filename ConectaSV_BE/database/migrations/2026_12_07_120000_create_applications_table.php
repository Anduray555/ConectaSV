<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Postulaciones de estudiantes a ofertas. Un estudiante postula una sola vez por oferta
 * (aunque se retire), por eso el índice único.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('applications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('offer_id')->constrained()->cascadeOnDelete();
            $table->foreignId('student_profile_id')->constrained()->cascadeOnDelete();
            $table->foreignId('application_state_id')->constrained()->restrictOnDelete();

            // Carta o mensaje opcional del estudiante.
            $table->text('cover_letter')->nullable();

            // Entrevista: la empresa pone enlace y fecha (obligatorios) y una nota opcional.
            $table->string('interview_url', 500)->nullable();
            $table->dateTime('interview_at')->nullable();
            $table->text('interview_notes')->nullable();

            // Motivo de rechazo opcional, visible para el estudiante.
            $table->text('rejection_reason')->nullable();

            // Quién de la empresa tomó la última decisión (owner o reclutador).
            $table->foreignId('decided_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('decided_at')->nullable();
            $table->timestamp('withdrawn_at')->nullable();
            $table->timestamps();

            $table->unique(['offer_id', 'student_profile_id']);
            $table->index(['offer_id', 'application_state_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('applications');
    }
};
