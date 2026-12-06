<?php

namespace App\Http\Requests\Auth;

/** Cuerpo de POST /api/auth/reset-password: { token, email, password, password_confirmation }. */
class ResetPasswordRequest extends AuthRequest
{
    public function rules(): array
    {
        return [
            'token' => ['required', 'string'],
            'email' => ['required', 'email', 'max:255'],
            // Mismas reglas que al registrarse.
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ];
    }
}
