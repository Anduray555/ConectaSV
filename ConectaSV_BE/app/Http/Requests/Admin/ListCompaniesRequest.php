<?php

namespace App\Http\Requests\Admin;

use App\Models\Company;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Filtros de GET /api/admin/companies. Todos son opcionales. */
class ListCompaniesRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // El rol ya lo revisa el middleware role:admin.
    }

    public function rules(): array
    {
        return [
            'status' => ['nullable', Rule::in(Company::STATUSES)],
            'search' => ['nullable', 'string', 'max:100'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
        ];
    }

    public function attributes(): array
    {
        return ['status' => 'estado', 'search' => 'búsqueda', 'per_page' => 'resultados por página'];
    }
}
