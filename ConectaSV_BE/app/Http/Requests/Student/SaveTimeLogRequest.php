<?php

namespace App\Http\Requests\Student;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Registro de la bitácora (crear o editar). Llega como multipart por la evidencia.
 * Aquí van las reglas de forma; las que dependen de la oferta (fecha desde el inicio, tope de
 * 12 h por día) las revisa el controlador.
 */
class SaveTimeLogRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // auth:sanctum + role:student; el controlador revisa que sea su postulación.
    }

    public function rules(): array
    {
        return [
            // El rango (inicio y fin del servicio que fijó la empresa) lo revisa el controlador.
            // De momento se permiten fechas futuras dentro de ese rango para poder probar.
            'work_date' => ['required', 'date_format:Y-m-d'],
            // Medios puntos: 0.5, 1, 1.5 ... 12.
            'hours' => ['required', 'numeric', 'min:0.5', 'max:12', 'multiple_of:0.5'],
            'activity' => ['required', 'string', 'max:1000'],
            // Evidencia opcional: PDF o imagen de hasta 5 MB, y/o un enlace.
            'evidence' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png,webp', 'max:5120'],
            'evidence_link' => ['nullable', 'url:http,https', 'max:500'],
            // Al editar: quitar el archivo que ya tenía.
            'remove_evidence' => ['sometimes', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'work_date.required' => 'Indica la fecha de la actividad.',
            'work_date.date_format' => 'La fecha no es válida.',
            'hours.required' => 'Indica las horas.',
            'hours.numeric' => 'Las horas deben ser un número.',
            'hours.min' => 'El mínimo es media hora.',
            'hours.max' => 'Un registro no puede pasar de 12 horas.',
            'hours.multiple_of' => 'Las horas van en medios puntos (1, 1.5, 2...).',
            'activity.required' => 'Describe la actividad.',
            'activity.max' => 'La actividad no puede pasar de 1000 caracteres.',
            'evidence.file' => 'La evidencia debe ser un archivo.',
            'evidence.mimes' => 'La evidencia debe ser PDF o imagen (JPG, PNG o WebP).',
            'evidence.max' => 'La evidencia no puede pasar de 5 MB.',
            'evidence.uploaded' => 'No se pudo subir la evidencia (máximo 5 MB).',
            'evidence_link.url' => 'El enlace debe empezar con http:// o https://.',
            'evidence_link.max' => 'El enlace es demasiado largo.',
        ];
    }

    public function attributes(): array
    {
        return ['work_date' => 'fecha', 'hours' => 'horas', 'activity' => 'actividad', 'evidence' => 'evidencia', 'evidence_link' => 'enlace'];
    }

    protected function prepareForValidation(): void
    {
        foreach (['activity', 'evidence_link'] as $field) {
            if (is_string($this->input($field))) {
                $value = trim($this->input($field));
                $this->merge([$field => $value === '' ? null : $value]);
            }
        }
    }
}
