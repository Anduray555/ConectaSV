<?php

namespace App\Http\Requests\Company;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * PATCH /api/company/applications/{id}/status
 *   - interview: enlace de la reunión y fecha obligatorios, nota opcional. Si ya estaba en
 *     entrevista, sirve para reprogramarla.
 *   - selected: usa un cupo de la oferta.
 *   - rejected: motivo opcional, visible para el estudiante.
 */
class UpdateApplicationStatusRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // auth:sanctum + role:company; el controlador revisa que sea de su empresa.
    }

    public function rules(): array
    {
        $interview = $this->input('state') === 'interview';

        return [
            'state' => ['required', Rule::in(['interview', 'selected', 'rejected'])],
            'interview_url' => [$interview ? 'required' : 'nullable', 'url:http,https', 'max:500'],
            // En el futuro y a más tardar en 6 meses (más lejos casi siempre es un error de dedo).
            'interview_at' => [$interview ? 'required' : 'nullable', 'date', 'after:now', 'before:'.now()->addMonths(6)->toIso8601String()],
            'interview_notes' => ['nullable', 'string', 'max:1000'],
            'rejection_reason' => ['nullable', 'string', 'max:1000'],
        ];
    }

    public function messages(): array
    {
        return [
            'interview_url.required' => 'Pon el enlace de la reunión.',
            'interview_url.url' => 'El enlace debe empezar con http:// o https://.',
            'interview_at.required' => 'Indica la fecha y hora de la entrevista.',
            'interview_at.after' => 'La entrevista debe ser en el futuro.',
            'interview_at.before' => 'La entrevista no puede ser en más de 6 meses.',
        ];
    }

    public function attributes(): array
    {
        return [
            'state' => 'estado', 'interview_url' => 'enlace', 'interview_at' => 'fecha de la entrevista',
            'interview_notes' => 'nota', 'rejection_reason' => 'motivo',
        ];
    }

    protected function prepareForValidation(): void
    {
        foreach (['interview_url', 'interview_notes', 'rejection_reason'] as $field) {
            if (is_string($this->input($field))) {
                $value = trim($this->input($field));
                $this->merge([$field => $value === '' ? null : $value]);
            }
        }
    }
}
