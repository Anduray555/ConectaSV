<?php

namespace App\Http\Requests\Auth;

use App\Http\Requests\Concerns\NormalizesCompanyContact;

class RegisterCompanyRequest extends AuthRequest
{
    use NormalizesCompanyContact;

    public function rules(): array
    {
        return array_merge($this->userRules(), [
            'company_name' => ['required', 'string', 'max:255'],
            'sector_id' => ['required', 'integer', 'exists:sectors,id'],
            'web_site' => ['nullable', 'url', 'max:255'],
            'contact_number' => ['required', 'digits:8'],
            'phone' => ['nullable', 'digits:8'],
        ]);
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
        parent::prepareForValidation();

        // "2290-1234" → "22901234" y "www.empresa.com.sv" → "https://www.empresa.com.sv"
        $this->normalizeCompanyContact(['contact_number', 'phone']);
    }
}
