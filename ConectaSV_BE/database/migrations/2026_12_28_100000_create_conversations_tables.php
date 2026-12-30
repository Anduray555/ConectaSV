<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Mensajería entre empresa y estudiante (DECISIONES.md › Mensajes):
 *   - conversations: una por postulación; se crea con el primer mensaje de la empresa.
 *   - messages: solo texto, no se editan ni se borran.
 *   - conversation_reads: hasta qué mensaje leyó cada persona (para "sin leer" y "Visto").
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('conversations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('application_id')->unique()->constrained()->cascadeOnDelete();
            // Copia de la fecha del último mensaje: ordena la bandeja sin recorrer todos los mensajes.
            $table->timestamp('last_message_at')->nullable()->index();
            $table->timestamps();
        });

        Schema::create('messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('conversation_id')->constrained()->cascadeOnDelete();
            // Si se borra la cuenta de un miembro de la empresa, sus mensajes se conservan.
            $table->foreignId('sender_id')->nullable()->constrained('users')->nullOnDelete();
            // De qué lado salió: no se puede deducir de sender_id si la cuenta ya no existe.
            $table->boolean('from_company');
            $table->text('body');
            $table->timestamp('created_at');

            $table->index(['conversation_id', 'id']);
        });

        Schema::create('conversation_reads', function (Blueprint $table) {
            $table->id();
            $table->foreignId('conversation_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->unsignedBigInteger('last_read_message_id');
            $table->timestamps();

            $table->unique(['conversation_id', 'user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('conversation_reads');
        Schema::dropIfExists('messages');
        Schema::dropIfExists('conversations');
    }
};
