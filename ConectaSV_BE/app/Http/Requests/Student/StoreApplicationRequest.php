<?php

namespace App\Http\Requests\Student;

use Illuminate\Foundation\Http\FormRequest;

/** POST /api/student/applications — postular a una oferta con una carta opcional. */
class StoreApplicationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // auth:sanctum + role:student ya lo revisan; el controlador revisa la oferta.
    }

    public function rules(): array
    {
        return [
            'offer_id' => ['required', 'integer', 'exists:offers,id'],
            'cover_letter' => ['nullable', 'string', 'max:1000'],
        ];
    }

    public function attributes(): array
    {
        return ['offer_id' => 'oferta', 'cover_letter' => 'mensaje'];
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('cover_letter'))) {
            $letter = trim($this->input('cover_letter'));
            $this->merge(['cover_letter' => $letter === '' ? null : $letter]);
        }
    }
}
