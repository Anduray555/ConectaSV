<?php

namespace App\Http\Requests\Company;

use App\Http\Requests\Concerns\NormalizesCompanyContact;
use Illuminate\Foundation\Http\FormRequest;

/** Datos corregidos que la empresa envía al pedir una nueva revisión. */
class RequestReviewRequest extends FormRequest
{
    use NormalizesCompanyContact;

    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'company_name' => ['required', 'string', 'max:255'],
            'sector_id' => ['required', 'integer', 'exists:sectors,id'],
            'web_site' => ['nullable', 'url', 'max:255'],
            'contact_number' => ['required', 'digits:8'],
        ];
    }

    public function messages(): array
    {
        return [
            'contact_number.digits' => 'El teléfono debe tener 8 dígitos.',
            'web_site.url' => 'Ingresa un sitio web válido.',
        ];
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->company_name)) {
            $this->merge(['company_name' => trim($this->company_name)]);
        }

        $this->normalizeCompanyContact();
    }
}
