<?php

namespace App\Http\Requests;

use App\Models\Company;
use App\Models\TeamRole;
use App\Support\CompanyPermission;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Crear o editar un rol interno: { name, description?, permissions: [...] }.
 * Lo usan la empresa (Equipo › Roles) y el admin (detalle de empresa). La empresa sale de la
 * ruta {company} (admin) o de la cuenta que hace la petición.
 */
class SaveTeamRoleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // Lo deciden los middlewares de cada ruta.
    }

    protected function prepareForValidation(): void
    {
        // Un rol de otra empresa responde 404 antes de validar (no se revela que existe).
        $role = $this->route('role');
        abort_if($role instanceof TeamRole && $role->company_id !== $this->company()->id, 404);

        if (is_string($this->name)) {
            $this->merge(['name' => preg_replace('/\s+/', ' ', trim($this->name))]);
        }

        // Descripción vacía = sin descripción.
        if (is_string($this->description)) {
            $description = preg_replace('/\s+/', ' ', trim($this->description));
            $this->merge(['description' => $description === '' ? null : $description]);
        }
    }

    public function rules(): array
    {
        $role = $this->route('role');

        return [
            'name' => [
                'required', 'string', 'min:2', 'max:60',
                Rule::unique('team_roles', 'name')
                    ->where('company_id', $this->company()->id)
                    ->ignore($role instanceof TeamRole ? $role->id : null),
                function (string $attribute, mixed $value, Closure $fail) {
                    if (in_array(mb_strtolower($value), TeamRole::RESERVED_NAMES, true)) {
                        $fail('Ese nombre es de un rol fijo. Elige otro.');
                    }
                },
            ],
            'description' => ['nullable', 'string', 'max:160'],
            'permissions' => ['required', 'array', 'min:1'],
            'permissions.*' => ['string', 'distinct', Rule::in(CompanyPermission::all())],
        ];
    }

    public function messages(): array
    {
        return [
            'name.unique' => 'Ya existe un rol con ese nombre en la empresa.',
            'permissions.required' => 'Marca al menos un permiso.',
            'permissions.min' => 'Marca al menos un permiso.',
            'permissions.*.in' => 'Hay un permiso que no existe.',
        ];
    }

    public function attributes(): array
    {
        return ['name' => 'nombre', 'description' => 'descripción', 'permissions' => 'permisos'];
    }

    public function company(): Company
    {
        return $this->route('company') ?? $this->user()->companyMember->company;
    }

    /** Datos para guardar el rol: nombre, descripción y permisos normalizados. */
    public function roleData(): array
    {
        return [
            'name' => $this->validated('name'),
            'description' => $this->validated('description'),
            'permissions' => $this->permissions(),
        ];
    }

    /** Permisos completos (con lo que cada uno requiere) y en el orden del catálogo. */
    public function permissions(): array
    {
        return CompanyPermission::normalize($this->validated('permissions'));
    }
}
