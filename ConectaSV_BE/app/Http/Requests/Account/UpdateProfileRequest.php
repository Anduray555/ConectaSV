<?php

namespace App\Http\Requests\Account;

use App\Models\UserRole;
use Illuminate\Foundation\Http\FormRequest;

/**
 * PUT /api/me/profile — datos personales del usuario autenticado (cualquier rol).
 *
 * - Todos: nombres y apellidos.
 * - Miembro de empresa: su teléfono (opcional).
 * - Estudiante: "Sobre mí" (opcional) e intereses (al menos uno, como en el registro).
 *   Universidad, carrera y carné no se editan aquí (decisión del 2026-12-15).
 * El correo y la contraseña tienen sus propias rutas porque piden la contraseña actual.
 */
class UpdateProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // Cada quien edita solo lo suyo: no hay id en la ruta.
    }

    protected function prepareForValidation(): void
    {
        // Espacios sobrantes fuera; un campo opcional vacío se guarda como null.
        foreach (['first_name', 'second_name', 'first_surname', 'second_surname', 'about'] as $field) {
            if (is_string($this->input($field))) {
                $value = trim($this->input($field));
                $this->merge([$field => $value === '' ? null : $value]);
            }
        }

        // "7012-3456" → "70123456"
        if (is_string($this->input('phone'))) {
            $phone = preg_replace('/\D/', '', $this->input('phone'));
            $this->merge(['phone' => $phone === '' ? null : $phone]);
        }
    }

    public function rules(): array
    {
        $rules = [
            'first_name' => ['required', 'string', 'max:100'],
            'second_name' => ['nullable', 'string', 'max:100'],
            'first_surname' => ['required', 'string', 'max:100'],
            'second_surname' => ['nullable', 'string', 'max:100'],
        ];

        $role = $this->user()->role->name;

        if ($role === UserRole::COMPANY) {
            $rules['phone'] = ['nullable', 'digits:8'];
        }

        if ($role === UserRole::STUDENT) {
            $rules += [
                'about' => ['nullable', 'string', 'max:500'],
                'interests' => ['required', 'array', 'min:1'],
                'interests.*' => ['integer', 'distinct', 'exists:offer_types,id'],
            ];
        }

        return $rules;
    }

    public function messages(): array
    {
        return [
            'phone.digits' => 'El teléfono debe tener 8 dígitos.',
            'interests.required' => 'Selecciona al menos un tipo de oportunidad.',
            'interests.min' => 'Selecciona al menos un tipo de oportunidad.',
            'about.max' => '"Sobre mí" admite hasta 500 caracteres.',
        ];
    }

    public function attributes(): array
    {
        return [
            'first_name' => 'nombre',
            'second_name' => 'segundo nombre',
            'first_surname' => 'apellido',
            'second_surname' => 'segundo apellido',
            'phone' => 'teléfono',
            'about' => 'sobre mí',
            'interests' => 'intereses',
        ];
    }
}
