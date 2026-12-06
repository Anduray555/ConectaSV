<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Deja pasar solo a miembros (owner o reclutador) de una empresa aprobada por el admin.
 * Uso: ->middleware(['auth:sanctum', 'role:company', 'company.approved']).
 * Se usará en las rutas que publican o editan ofertas.
 */
class EnsureCompanyApproved
{
    public function handle(Request $request, Closure $next): Response
    {
        $company = $request->user()?->companyMember?->company;

        if (! $company?->isApproved()) {
            return response()->json([
                'message' => 'Tu empresa todavía no ha sido aprobada por un administrador.',
            ], 403);
        }

        return $next($request);
    }
}
