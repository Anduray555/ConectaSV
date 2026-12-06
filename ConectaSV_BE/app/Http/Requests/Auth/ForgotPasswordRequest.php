<?php

namespace App\Http\Requests\Auth;

/** Cuerpo de POST /api/auth/forgot-password: { "email": "..." }. */
class ForgotPasswordRequest extends AuthRequest
{
    public function rules(): array
    {
        // Sin "exists:users,email": revelaría qué correos tienen cuenta.
        return [
            'email' => ['required', 'email', 'max:255'],
        ];
    }
}
