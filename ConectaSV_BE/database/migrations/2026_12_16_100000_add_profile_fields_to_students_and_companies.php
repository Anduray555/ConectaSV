<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Campos que se editan desde los perfiles (decisión del 2026-12-15):
 * - student_profiles.about: "Sobre mí" del estudiante (opcional, hasta 500 caracteres).
 * - companies.description: "Sobre la empresa" (opcional, hasta 1000), visible para los estudiantes.
 * - companies.department / municipality: ubicación de la empresa, con el mismo catálogo de
 *   departamentos que las ofertas (App\Support\Departments).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('student_profiles', function (Blueprint $table) {
            $table->text('about')->nullable();
        });

        Schema::table('companies', function (Blueprint $table) {
            $table->text('description')->nullable();
            $table->string('department', 40)->nullable();
            $table->string('municipality', 80)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('student_profiles', function (Blueprint $table) {
            $table->dropColumn('about');
        });

        Schema::table('companies', function (Blueprint $table) {
            $table->dropColumn(['description', 'department', 'municipality']);
        });
    }
};
