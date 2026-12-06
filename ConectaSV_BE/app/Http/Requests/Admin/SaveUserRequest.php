<?php

namespace App\Http\Requests\Admin;

use App\Http\Requests\Concerns\NormalizesCompanyContact;
use App\Models\User;
use App\Models\UserRole;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Datos para crear (POST /api/admin/users) o editar (PUT /api/admin/users/{user}) un usuario.
 *
 * - Al crear se elige el rol (student | company). Al editar el rol no cambia.
 * - No incluye contraseña: el usuario recibe un correo para crearla.
 * - Estudiante: universidad, carrera (de esa universidad), carné e intereses (opcionales).
 * - Empresa: datos de la empresa. Al editar solo se piden si el usuario es el owner;
 *   un reclutador solo tiene datos personales.
 */
class SaveUserRequest extends FormRequest
{
    use NormalizesCompanyContact;

    public function authorize(): bool
    {
        return true; // El rol ya lo revisa el middleware role:admin.
    }

    /** Usuario que se edita (null al crear). */
    public function editedUser(): ?User
    {
        $user = $this->route('user');

        return $user instanceof User ? $user : null;
    }

    /** Rol del usuario: el elegido al crear o el que ya tiene al editar. */
    public function roleName(): ?string
    {
        return $this->editedUser()?->role->name ?? $this->input('role');
    }

    /** true si hay que validar y guardar los datos de la empresa. */
    public function includesCompany(): bool
    {
        if ($this->roleName() !== UserRole::COMPANY) {
            return false;
        }

        $member = $this->editedUser()?->companyMember;

        return ! $this->editedUser() || ($member?->isOwner() ?? false);
    }

    public function rules(): array
    {
        $user = $this->editedUser();

        $rules = [
            'first_name' => ['required', 'string', 'max:100'],
            'second_name' => ['nullable', 'string', 'max:100'],
            'first_surname' => ['required', 'string', 'max:100'],
            'second_surname' => ['nullable', 'string', 'max:100'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user?->id)],
        ];

        if (! $user) {
            $rules['role'] = ['required', Rule::in([UserRole::STUDENT, UserRole::COMPANY])];
        }

        if ($this->roleName() === UserRole::STUDENT) {
            $rules += [
                'university_id' => ['required', 'integer', 'exists:universities,id'],
                'career_id' => [
                    'required',
                    'integer',
                    Rule::exists('careers', 'id')->where('university_id', $this->input('university_id')),
                ],
                'student_code' => [
                    'required',
                    'string',
                    'max:10',
                    Rule::unique('student_profiles', 'student_code')
                        ->where('university_id', $this->input('university_id'))
                        ->ignore($user?->studentProfile?->id),
                ],
                'interests' => ['nullable', 'array'],
                'interests.*' => ['integer', 'distinct', 'exists:offer_types,id'],
            ];
        }

        if ($this->roleName() === UserRole::COMPANY) {
            $rules['phone'] = ['nullable', 'digits:8'];
        }

        if ($this->includesCompany()) {
            $rules += [
                'company_name' => ['required', 'string', 'max:255'],
                'sector_id' => ['required', 'integer', 'exists:sectors,id'],
                'web_site' => ['nullable', 'url', 'max:255'],
                'contact_number' => ['required', 'digits:8'],
            ];
        }

        return $rules;
    }

    public function messages(): array
    {
        return [
            'career_id.exists' => 'La carrera no pertenece a la universidad elegida.',
            'student_code.unique' => 'Este carné ya está registrado en esa universidad.',
            'contact_number.digits' => 'El teléfono debe tener 8 dígitos.',
            'phone.digits' => 'El teléfono debe tener 8 dígitos.',
            'web_site.url' => 'Ingresa un sitio web válido.',
        ];
    }

    public function attributes(): array
    {
        return [
            'first_name' => 'nombre',
            'second_name' => 'segundo nombre',
            'first_surname' => 'apellido',
            'second_surname' => 'segundo apellido',
            'email' => 'correo electrónico',
            'role' => 'tipo de usuario',
            'university_id' => 'universidad',
            'career_id' => 'carrera',
            'student_code' => 'carné',
            'interests' => 'intereses',
            'company_name' => 'nombre de la empresa',
            'sector_id' => 'sector',
            'web_site' => 'sitio web',
            'contact_number' => 'teléfono de contacto',
            'phone' => 'teléfono',
        ];
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->email)) {
            $this->merge(['email' => mb_strtolower(trim($this->email))]);
        }

        if (is_string($this->student_code)) {
            $this->merge(['student_code' => mb_strtoupper(trim($this->student_code))]);
        }

        if (is_string($this->company_name)) {
            $this->merge(['company_name' => trim($this->company_name)]);
        }

        $this->normalizeCompanyContact(['contact_number', 'phone']);
    }
}
