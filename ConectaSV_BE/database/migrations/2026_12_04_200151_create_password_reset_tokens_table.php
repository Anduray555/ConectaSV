<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Tabla estándar de Laravel para "olvidé mi contraseña" (la usa el Password Broker).
        // Una fila por correo: pedir otro enlace reemplaza el anterior.
        // `token` guarda un HASH del token (Laravel lo cifra), igual que company_invitations.
        // `created_at` sirve para saber si venció (config/auth.php: 'expire' => 60 minutos).
        Schema::create('password_reset_tokens', function (Blueprint $table) {
            $table->string('email')->primary();
            $table->string('token');
            $table->timestamp('created_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('password_reset_tokens');
    }
};
