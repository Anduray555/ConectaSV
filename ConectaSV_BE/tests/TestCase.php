<?php

namespace Tests;

use App\Models\User;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Facades\DB;

abstract class TestCase extends BaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        // Todas las peticiones de los tests llegan "desde el frontend", como en la app real:
        // Sanctum les abre sesión con cookie (login, registro y aceptar invitación lo exigen).
        // En tests Laravel no valida el token CSRF.
        $this->withHeader('Referer', config('app.frontend_url').'/');
    }

    /**
     * Muchos tests se autentican con un token Bearer para cambiar rápido de usuario (la API ya
     * no emite tokens, pero Sanctum los sigue aceptando). Al cambiar de usuario se olvida al
     * anterior: los guards guardan al primer usuario, y la sesión en memoria de los tests
     * sobrevive entre peticiones y haría que Sanctum lo siga encontrando.
     */
    public function withToken(string $token, string $type = 'Bearer')
    {
        $this->forgetSession();

        return parent::withToken($token, $type);
    }

    /**
     * Simula una sesión abierta del usuario en otro dispositivo: una fila en la tabla
     * "sessions", como la guarda Laravel en desarrollo y producción (los tests usan el driver
     * "array", así que aquí se cambia a "database").
     */
    protected function openSessionElsewhere(User $user, string $id): void
    {
        config(['session.driver' => 'database']);

        DB::table('sessions')->insert([
            'id' => $id,
            'user_id' => $user->id,
            'payload' => '',
            'last_activity' => now()->timestamp,
        ]);
    }

    /** Olvida al usuario autenticado y la sesión, como un navegador nuevo. */
    protected function forgetSession(): static
    {
        $this->app['auth']->forgetGuards();

        if ($this->app->resolved('session.store')) {
            $this->app['session.store']->flush();
        }

        return $this;
    }
}
