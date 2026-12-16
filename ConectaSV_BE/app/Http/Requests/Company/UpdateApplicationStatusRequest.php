<?php

namespace App\Http\Requests\Company;

use App\Http\Requests\Concerns\ValidatesInterview;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * PATCH /api/company/applications/{id}/status (Candidatos)
 *   - interview: la PRIMERA entrevista (modalidad, fecha, enlace o ubicación, nota opcional).
 *     Las siguientes se agendan desde la pestaña Entrevistas.
 *   - selected: usa un cupo de la oferta.
 *   - rejected: motivo opcional, visible para el estudiante.
 */
class UpdateApplicationStatusRequest extends FormRequest
{
    use ValidatesInterview;

    public function authorize(): bool
    {
        return true; // auth:sanctum + role:company; el controlador revisa que sea de su empresa.
    }

    public function rules(): array
    {
        return [
            'state' => ['required', Rule::in(['interview', 'selected', 'rejected'])],
            ...$this->interviewRules($this->input('state') === 'interview'),
            'rejection_reason' => ['nullable', 'string', 'max:1000'],
        ];
    }

    public function messages(): array
    {
        return $this->interviewMessages();
    }

    public function attributes(): array
    {
        return ['state' => 'estado', 'rejection_reason' => 'motivo', ...$this->interviewAttributes()];
    }

    protected function prepareForValidation(): void
    {
        $this->normalizeInterview();

        if (is_string($this->input('rejection_reason'))) {
            $value = trim($this->input('rejection_reason'));
            $this->merge(['rejection_reason' => $value === '' ? null : $value]);
        }
    }
}
