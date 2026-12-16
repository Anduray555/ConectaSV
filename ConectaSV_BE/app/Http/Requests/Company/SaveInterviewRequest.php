<?php

namespace App\Http\Requests\Company;

use App\Http\Requests\Concerns\ValidatesInterview;
use Illuminate\Foundation\Http\FormRequest;

/**
 * Pestaña Entrevistas: agendar otra entrevista (POST) o reprogramar una pendiente (PUT).
 * Mismas reglas que la primera entrevista.
 */
class SaveInterviewRequest extends FormRequest
{
    use ValidatesInterview;

    public function authorize(): bool
    {
        return true; // auth:sanctum + role:company + company.can; el controlador revisa la empresa.
    }

    public function rules(): array
    {
        return $this->interviewRules();
    }

    public function messages(): array
    {
        return $this->interviewMessages();
    }

    public function attributes(): array
    {
        return $this->interviewAttributes();
    }

    protected function prepareForValidation(): void
    {
        $this->normalizeInterview();
    }
}
