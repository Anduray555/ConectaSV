<?php

namespace App\Http\Requests\Student;

use Illuminate\Foundation\Http\FormRequest;

/** Cuerpo de PUT /api/student/tags: { "tag_ids": [1, 5, 9] }. */
class SyncStudentTagsRequest extends FormRequest
{
    /**
     * Máximo de tags por estudiante (subió de 10 a 20 el 2026-12-15). Público para que el
     * controlador o los tests lo reutilicen. En el frontend: MAX_HABILIDADES (utils/habilidades.js).
     */
    public const MAX_TAGS = 20;

    public function authorize(): bool
    {
        return true; // El rol ya lo revisa el middleware role:student.
    }

    public function rules(): array
    {
        return [
            // "present" (y no "required"): debe venir la clave, pero se acepta [] para quitar todos.
            'tag_ids' => ['present', 'array', 'max:'.self::MAX_TAGS],
            'tag_ids.*' => ['integer', 'distinct', 'exists:tags,id'],
        ];
    }

    public function messages(): array
    {
        return [
            'tag_ids.max' => 'Puedes elegir como máximo '.self::MAX_TAGS.' etiquetas.',
            'tag_ids.*.exists' => 'Una de las etiquetas seleccionadas no existe.',
            'tag_ids.*.distinct' => 'Hay etiquetas repetidas.',
        ];
    }

    public function attributes(): array
    {
        return ['tag_ids' => 'etiquetas'];
    }
}
