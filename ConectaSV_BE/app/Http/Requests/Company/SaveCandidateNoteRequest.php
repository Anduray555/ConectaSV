<?php

namespace App\Http\Requests\Company;

use Illuminate\Foundation\Http\FormRequest;

/** Apunte de un entrevistador: texto obligatorio y puntuación opcional de 1 a 5 estrellas. */
class SaveCandidateNoteRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // auth:sanctum + role:company + company.can; el controlador revisa el resto.
    }

    public function rules(): array
    {
        return [
            'body' => ['required', 'string', 'max:3000'],
            'rating' => ['nullable', 'integer', 'between:1,5'],
        ];
    }

    public function messages(): array
    {
        return [
            'body.required' => 'Escribe el apunte.',
            'body.max' => 'El apunte no puede pasar de 3000 caracteres.',
            'rating.between' => 'La puntuación va de 1 a 5 estrellas.',
        ];
    }

    public function attributes(): array
    {
        return ['body' => 'apunte', 'rating' => 'puntuación'];
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('body'))) {
            $this->merge(['body' => trim($this->input('body'))]);
        }
    }
}
