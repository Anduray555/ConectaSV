<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Deja pasar al miembro de empresa cuyo rol tiene AL MENOS UNO de los permisos indicados
 * (App\Support\CompanyPermission). El owner los tiene todos.
 * Uso: ->middleware(['auth:sanctum', 'role:company', 'company.can:offers.view'])
 *      ->middleware('company.can:team.invite,team.assign')   // cualquiera de los dos
 */
class EnsureCompanyPermission
{
    public function handle(Request $request, Closure $next, string ...$permissions): Response
    {
        $member = $request->user()?->companyMember;

        if (! $member?->hasAnyPermission($permissions)) {
            return response()->json([
                'message' => $member?->isWaitingForRole()
                    ? 'Todavía no tienes un rol asignado en tu empresa. Espera a que te asignen uno.'
                    : 'Tu rol no tiene permiso para esta acción.',
            ], 403);
        }

        return $next($request);
    }
}
