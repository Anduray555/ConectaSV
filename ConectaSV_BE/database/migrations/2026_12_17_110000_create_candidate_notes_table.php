<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Apuntes de los entrevistadores sobre un candidato. Son del estudiante DENTRO de la empresa (no
 * de una postulación): si postula a dos ofertas de la misma empresa, se ven en ambas. Se guarda la
 * postulación de la que salió cada apunte para mostrar de qué oferta era. El estudiante no los ve.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('candidate_notes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained()->cascadeOnDelete();
            $table->foreignId('student_profile_id')->constrained()->cascadeOnDelete();
            $table->foreignId('application_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('author_id')->nullable()->constrained('users')->nullOnDelete();
            $table->text('body');
            $table->unsignedTinyInteger('rating')->nullable(); // 1 a 5 estrellas, opcional
            $table->timestamps();

            $table->index(['company_id', 'student_profile_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('candidate_notes');
    }
};
