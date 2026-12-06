<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Revisión de empresas por el admin: una empresa nueva queda "pending" hasta que un
     * administrador la aprueba ("approved") o la rechaza ("rejected", con motivo).
     */
    public function up(): void
    {
        Schema::table('companies', function (Blueprint $table) {
            $table->string('status', 20)->default('pending')->index();
            $table->timestamp('reviewed_at')->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->text('rejection_reason')->nullable();
        });

        // Las empresas que ya existían se registraron cuando no había revisión: quedan aprobadas.
        DB::table('companies')->update(['status' => 'approved', 'reviewed_at' => now()]);
    }

    public function down(): void
    {
        Schema::table('companies', function (Blueprint $table) {
            $table->dropConstrainedForeignId('reviewed_by');
            $table->dropColumn(['status', 'reviewed_at', 'rejection_reason']);
        });
    }
};
