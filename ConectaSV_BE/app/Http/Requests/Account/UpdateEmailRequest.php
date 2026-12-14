<?php

namespace App\Http\Requests\Account;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * PUT /api/me/email — cambiar el correo con el que se inicia sesión.
 * Pide la contraseña actual: si alguien deja la sesión abierta, no puede quedarse con la cuenta.
 */
class UpdateEmailRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->email)) {
            $this->merge(['email' => mb_strtolower(trim($this->email))]);
        }
    }

    public function rules(): array
    {
        return [
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($this->user()->id)],
            'current_password' => ['required', 'string', 'current_password'],
        ];
    }

    public function messages(): array
    {
        return [
            'email.unique' => 'Ese correo ya está registrado en ConectaSV.',
            'current_password.current_password' => 'La contraseña actual no es correcta.',
        ];
    }

    public function attributes(): array
    {
        return ['email' => 'correo electrónico', 'current_password' => 'contraseña actual'];
    }
}
