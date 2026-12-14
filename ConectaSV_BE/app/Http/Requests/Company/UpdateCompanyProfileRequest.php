<?php

namespace App\Http\Requests\Company;

use App\Http\Requests\Concerns\NormalizesCompanyContact;
use App\Support\Departments;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * PUT /api/company/profile — datos de la empresa (permiso "Editar datos y logo", company.edit).
 * Una empresa aprobada sigue aprobada aunque cambie su nombre o sector (decisión del 2026-12-15).
 */
class UpdateCompanyProfileRequest extends FormRequest
{
    use NormalizesCompanyContact;

    public function authorize(): bool
    {
        return true; // Lo decide el middleware company.can:company.edit.
    }

    protected function prepareForValidation(): void
    {
        foreach (['company_name', 'description', 'municipality'] as $field) {
            if (is_string($this->input($field))) {
                $value = trim($this->input($field));
                $this->merge([$field => $value === '' ? null : $value]);
            }
        }

        if ($this->input('department') === '') {
            $this->merge(['department' => null]);
        }

        $this->normalizeCompanyContact();
    }

    public function rules(): array
    {
        return [
            'company_name' => ['required', 'string', 'max:255'],
            'sector_id' => ['required', 'integer', 'exists:sectors,id'],
            'web_site' => ['nullable', 'url', 'max:255'],
            'contact_number' => ['required', 'digits:8'],
            'description' => ['nullable', 'string', 'max:1000'],
            'department' => ['nullable', Rule::in(Departments::ALL)],
            // El municipio solo tiene sentido con un departamento.
            'municipality' => ['nullable', 'string', 'max:80', 'required_with:department'],
        ];
    }

    public function messages(): array
    {
        return [
            'contact_number.digits' => 'El teléfono debe tener 8 dígitos.',
            'web_site.url' => 'Ingresa un sitio web válido.',
            'department.in' => 'Elige un departamento de la lista.',
            'description.max' => 'La descripción admite hasta 1000 caracteres.',
        ];
    }

    public function attributes(): array
    {
        return [
            'company_name' => 'nombre de la empresa',
            'sector_id' => 'sector',
            'web_site' => 'sitio web',
            'contact_number' => 'teléfono de contacto',
            'description' => 'descripción',
            'department' => 'departamento',
            'municipality' => 'municipio',
        ];
    }

    /** Columnas de companies a guardar. */
    public function companyData(): array
    {
        return [
            'name' => $this->validated('company_name'),
            'sector_id' => $this->validated('sector_id'),
            'web_site' => $this->validated('web_site'),
            'contact_number' => $this->validated('contact_number'),
            'description' => $this->validated('description'),
            'department' => $this->validated('department'),
            'municipality' => $this->validated('department') ? $this->validated('municipality') : null,
        ];
    }
}
