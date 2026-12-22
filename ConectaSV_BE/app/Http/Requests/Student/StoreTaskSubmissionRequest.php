<?php

namespace App\Http\Requests\Student;

use Illuminate\Foundation\Http\FormRequest;

/** Entrega de una tarea (multipart): archivo y/o enlace, al menos uno, y comentario opcional. */
class StoreTaskSubmissionRequest extends FormRequest
{
    public const EXTENSIONS = 'pdf,jpg,jpeg,png,webp,doc,docx,xls,xlsx,ppt,pptx,zip';

    public function authorize(): bool
    {
        return true; // el controlador revisa que sea su postulación.
    }

    public function rules(): array
    {
        return [
            // extensions revisa el nombre y mimes el contenido.
            'file' => ['nullable', 'required_without:link', 'file', 'extensions:'.self::EXTENSIONS, 'mimes:'.self::EXTENSIONS, 'max:10240'],
            'link' => ['nullable', 'url:http,https', 'max:500'],
            'comment' => ['nullable', 'string', 'max:1000'],
        ];
    }

    public function messages(): array
    {
        return [
            'file.required_without' => 'Sube un archivo o escribe un enlace.',
            'file.extensions' => 'Usa PDF, imagen, Word, Excel, PowerPoint o ZIP.',
            'file.mimes' => 'Usa PDF, imagen, Word, Excel, PowerPoint o ZIP.',
            'file.max' => 'El archivo no puede pasar de 10 MB.',
            'file.uploaded' => 'No se pudo subir el archivo (máximo 10 MB).',
            'link.url' => 'El enlace debe empezar con http:// o https://.',
            'link.max' => 'El enlace es demasiado largo.',
            'comment.max' => 'El comentario no puede pasar de 1000 caracteres.',
        ];
    }
}
