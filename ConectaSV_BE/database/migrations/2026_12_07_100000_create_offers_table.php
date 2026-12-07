<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Ofertas de empleo, práctica y servicio social, y los tags que piden.
 * Las reglas que dependen del tipo (horas, salario, fecha de fin) viven en SaveOfferRequest.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('offers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained()->cascadeOnDelete();
            // Quién la creó (owner o reclutador). Si se borra su cuenta, la oferta se queda.
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('offer_type_id')->constrained()->restrictOnDelete();
            $table->foreignId('offer_status_id')->constrained()->restrictOnDelete();

            $table->string('title', 150);
            $table->text('description');

            // presencial | remoto | hibrido. La ubicación no aplica si es remoto.
            $table->string('modality', 20);
            $table->string('department', 40)->nullable();
            $table->string('municipality', 80)->nullable();

            // USD. Salario (empleo) o ayuda económica (práctica). Servicio social: siempre null.
            $table->decimal('salary', 10, 2)->nullable();

            // Empleo: horas por semana. Práctica y servicio social: total de horas (+ semana opcional).
            $table->unsignedSmallInteger('hours_per_week')->nullable();
            $table->unsignedSmallInteger('total_hours')->nullable();

            // Periodo del trabajo y fecha límite para postular (al pasar, la oferta se cierra sola).
            $table->date('start_date');
            $table->date('end_date')->nullable();
            $table->date('application_deadline');

            $table->unsignedSmallInteger('slots');

            $table->timestamp('published_at')->nullable();
            $table->timestamp('closed_at')->nullable();
            $table->timestamps();

            $table->index(['offer_status_id', 'application_deadline']);
        });

        Schema::create('offer_tag', function (Blueprint $table) {
            $table->foreignId('offer_id')->constrained()->cascadeOnDelete();
            $table->foreignId('tag_id')->constrained()->restrictOnDelete();
            $table->primary(['offer_id', 'tag_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('offer_tag');
        Schema::dropIfExists('offers');
    }
};
