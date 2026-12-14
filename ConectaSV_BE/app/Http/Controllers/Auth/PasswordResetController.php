<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ForgotPasswordRequest;
use App\Http\Requests\Auth\ResetPasswordRequest;
use App\Models\User;
use App\Support\AuthSession;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Password;
use Illuminate\Validation\ValidationException;
use Throwable;

/**
 * "Olvidé mi contraseña" con el Password Broker de Laravel (Password::...).
 * El broker se encarga de: crear el token, guardarlo cifrado en password_reset_tokens,
 * revisar que no haya vencido (60 min) y limitar a un correo por minuto por cuenta.
 */
class PasswordResetController extends Controller
{
    /** Respuesta idéntica exista o no la cuenta: así no se puede averiguar quién está registrado. */
    private const GENERIC_MESSAGE = 'Si el correo está registrado, te enviamos un enlace para restablecer tu contraseña.';

    /** POST /api/auth/forgot-password */
    public function forgot(ForgotPasswordRequest $request): JsonResponse
    {
        $email = $request->validated('email');
        $user = User::where('email', $email)->first();

        // Solo se envía a cuentas activas: una desactivada no podría iniciar sesión de todos modos.
        if ($user?->is_active) {
            try {
                // Devuelve un "estado" (enviado, limitado por tiempo...). No se lo mostramos
                // al usuario para que la respuesta sea siempre la misma.
                Password::sendResetLink(['email' => $email]);
            } catch (Throwable $e) {
                // Si el servidor de correo falla, se registra en el log; la respuesta no cambia.
                report($e);
            }
        }

        return response()->json(['message' => self::GENERIC_MESSAGE]);
    }

    /** POST /api/auth/reset-password */
    public function reset(ResetPasswordRequest $request): JsonResponse
    {
        $status = Password::reset(
            $request->validated(),
            // Solo se ejecuta si el token es válido y no venció.
            function (User $user, string $password) {
                // El cast "hashed" del modelo encripta la contraseña al guardar.
                $user->forceFill(['password' => $password])->save();

                // Se cierran TODAS sus sesiones: si alguien más tenía acceso, lo pierde.
                // (Además, Sanctum cierra en la siguiente petición cualquier sesión que guardó
                // el hash de la contraseña anterior: middleware AuthenticateSession.)
                AuthSession::endAll($user);

                event(new PasswordReset($user));
            },
        );

        if ($status !== Password::PASSWORD_RESET) {
            // Token inválido, vencido o ya usado (el broker lo borra al usarse).
            throw ValidationException::withMessages([
                'token' => ['El enlace no es válido o ya venció. Solicita uno nuevo.'],
            ]);
        }

        return response()->json(['message' => 'Tu contraseña se actualizó. Ya puedes iniciar sesión.']);
    }
}
