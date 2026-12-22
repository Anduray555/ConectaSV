<?php

namespace App\Http\Requests\Company;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Crear o editar una tarea del proyecto. Lo que depende de la oferta (fechas dentro del periodo,
 * suma de horas, horas fijas con entregas) lo revisa ProjectTaskController con la oferta bloqueada.
 */
class SaveProjectTaskRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // la ruta pide tracking.tasks; el controlador revisa la empresa.
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:150'],
            'description' => ['nullable', 'string', 'max:2000'],
            'start_date' => ['required', 'date_format:Y-m-d'],
            'end_date' => ['required', 'date_format:Y-m-d', 'after_or_equal:start_date'],
            'hours' => ['required', 'numeric', 'min:0.5', 'max:2000', 'multiple_of:0.5'],
        ];
    }

    public function messages(): array
    {
        return [
            'name.required' => 'Escribe el nombre de la tarea.',
            'name.max' => 'El nombre no puede pasar de 150 caracteres.',
            'description.max' => 'La descripción no puede pasar de 2000 caracteres.',
            'start_date.required' => 'Indica cuándo empieza.',
            'end_date.required' => 'Indica cuándo termina.',
            '*.date_format' => 'Usa una fecha válida.',
            'end_date.after_or_equal' => 'La fecha fin no puede ser antes del inicio.',
            'hours.required' => 'Indica las horas equivalentes.',
            'hours.numeric' => 'Las horas deben ser un número.',
            'hours.min' => 'El mínimo es media hora.',
            'hours.max' => 'Son demasiadas horas.',
            'hours.multiple_of' => 'Las horas van en medios puntos (1, 1.5, 2...).',
        ];
    }
}
