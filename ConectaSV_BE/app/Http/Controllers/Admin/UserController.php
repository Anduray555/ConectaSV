<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ListUsersRequest;
use App\Http\Requests\Admin\SaveUserRequest;
use App\Http\Requests\Admin\UpdateUserStatusRequest;
use App\Http\Resources\AdminUserDetailResource;
use App\Http\Resources\AdminUserResource;
use App\Models\Company;
use App\Models\CompanyRole;
use App\Models\StudentProfile;
use App\Models\User;
use App\Models\UserRole;
use App\Notifications\AccountCreatedNotification;
use App\Support\AuthSession;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Throwable;

/**
 * Gestión de usuarios desde el panel admin. Todas las rutas pasan por auth:sanctum + role:admin.
 * Solo se gestionan estudiantes y empresas: las cuentas admin no aparecen ni se pueden modificar.
 */
class UserController extends Controller
{
    /** Roles que el admin puede ver y gestionar. */
    private const MANAGEABLE_ROLES = [UserRole::STUDENT, UserRole::COMPANY];

    /** GET /api/admin/users — lista paginada con búsqueda y filtros. */
    public function index(ListUsersRequest $request): AnonymousResourceCollection
    {
        $filters = $request->validated();

        $users = $this->manageableUsers()
            ->with(['role', 'studentProfile.university', 'studentProfile.career', 'companyMember.company'])
            ->when($filters['role'] ?? null, fn (Builder $q, string $role) => $q->whereHas('role', fn (Builder $r) => $r->where('name', $role)))
            ->when($filters['status'] ?? null, fn (Builder $q, string $status) => $q->where('is_active', $status === 'active'))
            ->when(trim($filters['search'] ?? ''), fn (Builder $q, string $search) => $this->applySearch($q, $search))
            ->latest()
            ->orderByDesc('id')
            ->paginate($filters['per_page'] ?? 15);

        return AdminUserResource::collection($users);
    }

    /** GET /api/admin/users/{user} — datos completos para el formulario de edición. */
    public function show(User $user): AdminUserDetailResource|JsonResponse
    {
        if ($denied = $this->denyIfNotManageable($user)) {
            return $denied;
        }

        return new AdminUserDetailResource($this->loadDetail($user));
    }

    /**
     * POST /api/admin/users — crea un estudiante o una empresa (con su owner).
     * No se define contraseña: se envía un correo con un enlace para que el usuario la cree.
     * Una empresa creada por un admin queda aprobada desde el inicio.
     */
    public function store(SaveUserRequest $request): JsonResponse
    {
        $data = $request->validated();
        $admin = $request->user();

        $user = DB::transaction(function () use ($data, $admin) {
            // Contraseña aleatoria que nadie conoce: la reemplaza la que elija el usuario.
            $user = User::createWithRole([...$data, 'password' => Str::password(32)], $data['role']);

            if ($data['role'] === UserRole::STUDENT) {
                $profile = $user->studentProfile()->create([
                    'university_id' => $data['university_id'],
                    'career_id' => $data['career_id'],
                    'student_code' => $data['student_code'],
                ]);
                $profile->interests()->sync($data['interests'] ?? []);

                return $user;
            }

            $company = Company::create([
                'sector_id' => $data['sector_id'],
                'name' => $data['company_name'],
                'web_site' => $data['web_site'] ?? null,
                'contact_number' => $data['contact_number'],
                'status' => Company::APPROVED,
                'reviewed_at' => now(),
                'reviewed_by' => $admin->id,
            ]);

            $company->members()->create([
                'user_id' => $user->id,
                'company_role_id' => CompanyRole::where('name', CompanyRole::OWNER)->firstOrFail()->id,
                'phone' => $data['phone'] ?? null,
            ]);

            return $user;
        });

        $emailSent = false;
        try {
            $user->notify(new AccountCreatedNotification(Password::createToken($user)));
            $emailSent = true;
        } catch (Throwable $e) {
            // Si el correo falla, la cuenta igual queda creada; el usuario puede usar
            // "¿Olvidaste tu contraseña?" para recibir otro enlace.
            report($e);
        }

        return response()->json([
            'data' => new AdminUserDetailResource($this->loadDetail($user)),
            'email_sent' => $emailSent,
        ], 201);
    }

    /** PUT /api/admin/users/{user} — edita datos personales y los del perfil o la empresa. */
    public function update(SaveUserRequest $request, User $user): AdminUserDetailResource|JsonResponse
    {
        if ($denied = $this->denyIfNotManageable($user)) {
            return $denied;
        }

        $data = $request->validated();

        DB::transaction(function () use ($request, $user, $data) {
            $user->update([
                'first_name' => $data['first_name'],
                'second_name' => $data['second_name'] ?? null,
                'first_surname' => $data['first_surname'],
                'second_surname' => $data['second_surname'] ?? null,
                'email' => $data['email'],
            ]);

            if ($user->studentProfile) {
                $user->studentProfile->update([
                    'university_id' => $data['university_id'],
                    'career_id' => $data['career_id'],
                    'student_code' => $data['student_code'],
                ]);
                if (array_key_exists('interests', $data)) {
                    $user->studentProfile->interests()->sync($data['interests'] ?? []);
                }
            }

            if ($user->companyMember) {
                $user->companyMember->update(['phone' => $data['phone'] ?? null]);

                if ($request->includesCompany()) {
                    $user->companyMember->company->update([
                        'name' => $data['company_name'],
                        'sector_id' => $data['sector_id'],
                        'web_site' => $data['web_site'] ?? null,
                        'contact_number' => $data['contact_number'],
                    ]);
                }
            }
        });

        return new AdminUserDetailResource($this->loadDetail($user->fresh()));
    }

    /** PATCH /api/admin/users/{user}/status — activa o suspende una cuenta. */
    public function updateStatus(UpdateUserStatusRequest $request, User $user): AdminUserResource|JsonResponse
    {
        if ($denied = $this->denyIfNotManageable($user)) {
            return $denied;
        }

        $user->update(['is_active' => $request->validated('is_active')]);

        // Al suspender se cierran todas sus sesiones: el login ya rechaza cuentas inactivas,
        // pero una sesión abierta antes seguiría funcionando si no se borra.
        if (! $user->is_active) {
            AuthSession::endAll($user);
        }

        return new AdminUserResource($user->load(['role', 'studentProfile.university', 'studentProfile.career', 'companyMember.company']));
    }

    /** GET /api/admin/summary — totales para las tarjetas del panel y los últimos registros. */
    public function summary(): JsonResponse
    {
        $byRole = fn (string $role) => User::whereHas('role', fn (Builder $r) => $r->where('name', $role));

        $recent = $this->manageableUsers()
            ->with(['role', 'studentProfile.university', 'studentProfile.career', 'companyMember.company'])
            ->latest()
            ->orderByDesc('id')
            ->limit(5)
            ->get();

        return response()->json([
            'users' => $this->manageableUsers()->count(),
            'students' => $byRole(UserRole::STUDENT)->count(),
            'active_students' => $byRole(UserRole::STUDENT)->where('is_active', true)->count(),
            'universities' => StudentProfile::distinct()->count('university_id'),
            'companies' => $byRole(UserRole::COMPANY)->count(),
            'pending_companies' => Company::where('status', Company::PENDING)->count(),
            // Para la gráfica "Empresas por estado": siempre trae los tres estados (aunque sean 0).
            'companies_by_status' => array_merge(
                array_fill_keys(Company::STATUSES, 0),
                Company::selectRaw('status, COUNT(*) as total')->groupBy('status')->pluck('total', 'status')->map(fn ($n) => (int) $n)->all(),
            ),
            'suspended' => $this->manageableUsers()->where('is_active', false)->count(),
            'recent' => AdminUserResource::collection($recent),
        ]);
    }

    /** Las cuentas admin no se ven ni se modifican desde este panel. */
    private function denyIfNotManageable(User $user): ?JsonResponse
    {
        if (in_array($user->role->name, self::MANAGEABLE_ROLES, true)) {
            return null;
        }

        return response()->json(['message' => 'Las cuentas de administrador no se pueden modificar desde aquí.'], 403);
    }

    private function loadDetail(User $user): User
    {
        return $user->load(['role', 'studentProfile.interests', 'companyMember.companyRole', 'companyMember.company']);
    }

    private function manageableUsers(): Builder
    {
        return User::query()->whereHas('role', fn (Builder $r) => $r->whereIn('name', self::MANAGEABLE_ROLES));
    }

    /** Busca en nombres, apellidos, correo y nombre de la empresa, sin distinguir mayúsculas. */
    private function applySearch(Builder $query, string $search): Builder
    {
        $term = '%'.mb_strtolower($search).'%';

        return $query->where(function (Builder $q) use ($term) {
            foreach (['first_name', 'second_name', 'first_surname', 'second_surname', 'email'] as $column) {
                $q->orWhereRaw("LOWER({$column}) LIKE ?", [$term]);
            }
            $q->orWhereHas('companyMember.company', fn (Builder $c) => $c->whereRaw('LOWER(name) LIKE ?', [$term]));
        });
    }
}
