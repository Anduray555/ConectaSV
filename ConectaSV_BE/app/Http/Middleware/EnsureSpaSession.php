<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Deja pasar solo peticiones que vienen del frontend de ConectaSV (las que Sanctum marca como
 * "stateful" y a las que les abre una sesión con cookie).
 *
 * Se pone en las rutas que INICIAN sesión (login, registro, aceptar invitación): la sesión vive
 * en una cookie httpOnly, así que una petición que no viene del frontend (Postman, otro sitio,
 * un script) no tendría dónde guardarla. Mejor rechazarla antes de crear nada.
 */
class EnsureSpaSession
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! $request->hasSession()) {
            return response()->json(['message' => 'Inicia sesión desde la aplicación web de ConectaSV.'], 400);
        }

        return $next($request);
    }
}
