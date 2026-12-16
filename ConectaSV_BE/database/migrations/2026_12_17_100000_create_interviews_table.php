<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Pestaña "Entrevistas" (especificación del usuario del 2026-12-15).
 *
 * Una postulación puede tener varias entrevistas (RR. HH., especialista, jefe...), así que salen
 * de `applications` a su propia tabla. Cada una es virtual (con enlace) o presencial (con
 * ubicación) y se puede reprogramar o cancelar mientras no haya pasado.
 *
 * También nace el estado "En proceso": la postulación pasa sola de Entrevista a En proceso cuando
 * llega la hora de su última entrevista pendiente, y ahí se queda hasta que la empresa decida.
 */
return new class extends Migration
{
    public function up(): void
    {
        // En una base ya sembrada se agrega el estado nuevo; en una vacía lo crea CatalogSeeder.
        if (DB::table('application_states')->exists() && ! DB::table('application_states')->where('name', 'En proceso')->exists()) {
            DB::table('application_states')->insert(['name' => 'En proceso', 'created_at' => now(), 'updated_at' => now()]);
        }

        Schema::create('interviews', function (Blueprint $table) {
            $table->id();
            $table->foreignId('application_id')->constrained()->cascadeOnDelete();
            $table->string('modality', 20); // virtual | presencial
            $table->dateTime('scheduled_at');
            $table->string('meeting_url', 500)->nullable(); // solo virtual
            $table->string('location', 300)->nullable();    // solo presencial
            // Nota para el estudiante (la ve él). Los apuntes internos van en candidate_notes.
            $table->text('notes')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->unsignedSmallInteger('times_rescheduled')->default(0);
            $table->timestamp('cancelled_at')->nullable();
            $table->text('cancel_reason')->nullable();
            $table->timestamps();

            $table->index(['application_id', 'scheduled_at']);
        });

        // Las entrevistas que ya existían eran todas por enlace: pasan como virtuales.
        DB::table('applications')->whereNotNull('interview_at')->orderBy('id')->each(function ($a) {
            DB::table('interviews')->insert([
                'application_id' => $a->id,
                'modality' => 'virtual',
                'scheduled_at' => $a->interview_at,
                'meeting_url' => $a->interview_url,
                'notes' => $a->interview_notes,
                'created_by' => $a->decided_by,
                'created_at' => $a->decided_at ?? now(),
                'updated_at' => now(),
            ]);
        });

        Schema::table('applications', function (Blueprint $table) {
            $table->dropColumn(['interview_url', 'interview_at', 'interview_notes']);
        });
    }

    public function down(): void
    {
        Schema::table('applications', function (Blueprint $table) {
            $table->string('interview_url', 500)->nullable();
            $table->dateTime('interview_at')->nullable();
            $table->text('interview_notes')->nullable();
        });

        // Vuelve la última entrevista no cancelada de cada postulación.
        DB::table('interviews')->whereNull('cancelled_at')->orderBy('scheduled_at')->each(function ($i) {
            DB::table('applications')->where('id', $i->application_id)->update([
                'interview_url' => $i->meeting_url ?? '',
                'interview_at' => $i->scheduled_at,
                'interview_notes' => $i->notes,
            ]);
        });

        Schema::dropIfExists('interviews');

        // "En proceso" vuelve a ser "Entrevista".
        $inProcess = DB::table('application_states')->where('name', 'En proceso')->value('id');
        if ($inProcess) {
            $interview = DB::table('application_states')->where('name', 'Entrevista')->value('id');
            DB::table('applications')->where('application_state_id', $inProcess)->update(['application_state_id' => $interview]);
            DB::table('application_states')->where('id', $inProcess)->delete();
        }
    }
};
