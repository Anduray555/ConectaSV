<?php

namespace App\Http\Requests\Admin;

use App\Models\Company;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Cuerpo de PATCH /api/admin/companies/{company}/review. */
class ReviewCompanyRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // El rol ya lo revisa el middleware role:admin.
    }

    public function rules(): array
    {
        return [
            'decision' => ['required', Rule::in([Company::APPROVED, Company::REJECTED])],
            // Al rechazar, el motivo es obligatorio: se le envía al owner por correo.
            'reason' => ['nullable', 'required_if:decision,'.Company::REJECTED, 'string', 'max:500'],
        ];
    }

    public function attributes(): array
    {
        return ['decision' => 'decisión', 'reason' => 'motivo'];
    }

    public function messages(): array
    {
        return ['reason.required_if' => 'Escribe el motivo del rechazo.'];
    }
}
