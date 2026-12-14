<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Paso de tokens en localStorage a sesión en cookie httpOnly.
 *
 * - Tabla "sessions" (SESSION_DRIVER=database): guardar las sesiones en la base permite
 *   cerrar todas las de un usuario (al suspenderlo o al restablecer su contraseña) con un
 *   simple DELETE por user_id.
 * - Se borran los tokens Bearer emitidos antes: los que quedaron guardados en el localStorage
 *   de algún navegador dejan de servir. Todos inician sesión de nuevo una vez.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('sessions', function (Blueprint $table) {
            $table->string('id')->primary();
            $table->foreignId('user_id')->nullable()->index();
            $table->string('ip_address', 45)->nullable();
            $table->text('user_agent')->nullable();
            $table->longText('payload');
            $table->integer('last_activity')->index();
        });

        DB::table('personal_access_tokens')->delete();
    }

    public function down(): void
    {
        Schema::dropIfExists('sessions');
    }
};
