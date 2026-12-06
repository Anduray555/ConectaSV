<?php

namespace App\Http\Requests\Concerns;

/**
 * Limpia los datos de contacto de una empresa antes de validarlos.
 * Lo usan el registro de empresa y la solicitud de nueva revisión.
 */
trait NormalizesCompanyContact
{
    protected function normalizeCompanyContact(array $phoneFields = ['contact_number']): void
    {
        // "2290-1234" o "2290 1234" → "22901234"
        foreach ($phoneFields as $field) {
            if (is_string($this->input($field))) {
                $this->merge([$field => preg_replace('/\D/', '', $this->input($field))]);
            }
        }

        // "www.empresa.com.sv" → "https://www.empresa.com.sv"
        $web = is_string($this->web_site) ? trim($this->web_site) : $this->web_site;
        if (is_string($web) && $web !== '' && ! preg_match('#^https?://#i', $web)) {
            $web = 'https://'.$web;
        }
        $this->merge(['web_site' => $web === '' ? null : $web]);
    }
}
