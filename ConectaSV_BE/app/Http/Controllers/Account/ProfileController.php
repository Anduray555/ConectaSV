<?php

namespace App\Http\Controllers\Account;

use App\Http\Controllers\Controller;
use App\Http\Requests\Account\UpdateEmailRequest;
use App\Http\Requests\Account\UpdatePasswordRequest;
use App\Http\Requests\Account\UpdateProfileRequest;
use App\Http\Resources\UserResource;
use App\Models\UserRole;
use App\Support\AuthSession;
use Illuminate\Support\Facades\DB;

/**
 * Perfil propio del usuario autenticado (estudiante, miembro de empresa o admin).
 * Rutas con auth:sanctum bajo /api/me. Cada una responde el usuario actualizado (UserResource).
 */
class ProfileController extends Controller
{
    /** PUT /api/me/profile — nombres; teléfono (empresa); "Sobre mí" e intereses (estudiante). */
    public function update(UpdateProfileRequest $request): UserResource
    {
        $user = $request->user();

        DB::transaction(function () use ($request, $user) {
            $user->update($request->safe()->only(['first_name', 'second_name', 'first_surname', 'second_surname']));

            if ($user->role->name === UserRole::COMPANY && $user->companyMember) {
                $user->companyMember->update(['phone' => $request->validated('phone')]);
            }

            if ($user->role->name === UserRole::STUDENT && $user->studentProfile) {
                $user->studentProfile->update(['about' => $request->validated('about')]);
                $user->studentProfile->interests()->sync($request->validated('interests'));
            }
        });

        return new UserResource(AuthSession::loadProfile($user->fresh()));
    }

    /** PUT /api/me/email — nuevo correo (pide la contraseña actual). Cierra las otras sesiones. */
    public function email(UpdateEmailRequest $request): UserResource
    {
        $user = $request->user();
        $user->update(['email' => $request->validated('email')]);
        AuthSession::endOthers($user);

        return new UserResource(AuthSession::loadProfile($user));
    }

    /** PUT /api/me/password — nueva contraseña (pide la actual). Cierra las otras sesiones. */
    public function password(UpdatePasswordRequest $request): UserResource
    {
        $user = $request->user();
        $user->update(['password' => $request->validated('password')]);
        AuthSession::endOthers($user);

        return new UserResource(AuthSession::loadProfile($user));
    }
}
