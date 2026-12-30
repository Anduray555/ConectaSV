<?php

namespace App\Http\Requests;

use App\Models\Message;
use Illuminate\Foundation\Http\FormRequest;

/** Mensaje de un chat (estudiante o empresa): solo texto. */
class SendMessageRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // Las rutas revisan rol y permiso; el controlador, que la conversación sea suya.
    }

    public function rules(): array
    {
        return ['body' => ['required', 'string', 'max:'.Message::MAX_LENGTH]];
    }

    public function messages(): array
    {
        return [
            'body.required' => 'Escribe un mensaje.',
            'body.max' => 'El mensaje no puede pasar de '.Message::MAX_LENGTH.' caracteres.',
        ];
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('body'))) {
            $this->merge(['body' => trim($this->input('body'))]);
        }
    }
}
