<?php

namespace App\Support;

use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

/**
 * Inicia la sesión y responde { user }.
 * La usan login, registro y aceptar una invitación, para que las tres respondan igual.
 *
 * La sesión vive en la cookie httpOnly de Laravel (JavaScript no puede leerla, así que un
 * script inyectado no puede robarla). Ya no se devuelve ningún token en el JSON.
 */
class AuthSession
{
    public static function respond(User $user, int $status = 200): JsonResponse
    {
        Auth::guard('web')->login($user);

        // Nuevo id de sesión al iniciar: evita "session fixation" (que alguien nos haga usar un
        // id de sesión que él ya conoce y luego entre con nuestra sesión iniciada).
        request()->session()->regenerate();

        return response()->json([
            'user' => new UserResource(self::loadProfile($user)),
        ], $status);
    }

    /**
     * Cierra TODAS las sesiones del usuario, en todos sus dispositivos. Se usa al suspender
     * una cuenta y al restablecer la contraseña.
     *
     * Las sesiones están en la tabla "sessions" (SESSION_DRIVER=database). Los tokens Bearer
     * ya no se emiten, pero se borran por si quedara alguno.
     */
    public static function endAll(User $user): void
    {
        $user->tokens()->delete();

        if (config('session.driver') === 'database') {
            DB::connection(config('session.connection'))
                ->table(config('session.table', 'sessions'))
                ->where('user_id', $user->id)
                ->delete();
        }
    }

    /** Carga todas las relaciones que UserResource necesita (en pocas consultas). */
    public static function loadProfile(User $user): User
    {
        return $user->load([
            'role',
            'studentProfile.university',
            'studentProfile.career',
            'studentProfile.interests',
            'studentProfile.tags',
            'companyMember.companyRole',
            'companyMember.company.sector',
        ]);
    }
}
