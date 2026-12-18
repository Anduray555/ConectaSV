<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Seguimiento del servicio social (DECISIONES.md › Seguimiento, 2026-12-16):
 *   - `offers.tracking_type`: cómo se controla el avance de una oferta de servicio social,
 *     por bitácora de horas (time_log) o por entregables (deliverables). Null en empleos y prácticas.
 *     Las ofertas de servicio social que ya existían quedan con bitácora, el control más simple.
 *   - Estado de postulación "Finalizado": el seleccionado ya completó sus horas y la empresa lo
 *     confirmó; desde ahí no registra más horas ni entregas.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('offers', function (Blueprint $table) {
            $table->string('tracking_type', 20)->nullable()->after('total_hours');
        });

        $socialService = DB::table('offer_types')->where('name', 'Servicio Social')->value('id');
        if ($socialService) {
            DB::table('offers')->where('offer_type_id', $socialService)->update(['tracking_type' => 'time_log']);
        }

        // En una base ya sembrada se agrega el estado nuevo; en una vacía lo crea CatalogSeeder.
        if (DB::table('application_states')->exists() && ! DB::table('application_states')->where('name', 'Finalizado')->exists()) {
            DB::table('application_states')->insert(['name' => 'Finalizado', 'created_at' => now(), 'updated_at' => now()]);
        }
    }

    public function down(): void
    {
        // "Finalizado" vuelve a ser "Seleccionado".
        $finished = DB::table('application_states')->where('name', 'Finalizado')->value('id');
        if ($finished) {
            $selected = DB::table('application_states')->where('name', 'Seleccionado')->value('id');
            DB::table('applications')->where('application_state_id', $finished)->update(['application_state_id' => $selected]);
            DB::table('application_states')->where('id', $finished)->delete();
        }

        Schema::table('offers', function (Blueprint $table) {
            $table->dropColumn('tracking_type');
        });
    }
};
