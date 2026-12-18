<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Http\Resources\OfferResource;
use App\Models\Application;
use App\Models\OfferType;
use App\Models\StudentProfile;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Pestaña Seguimiento del estudiante (DECISIONES.md › Seguimiento): sus servicios sociales, es
 * decir, las ofertas de servicio social en las que lo seleccionaron (o ya finalizó).
 * Base (parte 1): la lista con el tipo de seguimiento. La bitácora y las entregas llegan después.
 */
class TrackingController extends Controller
{
    /** GET /api/student/tracking — los más recientes primero. */
    public function index(Request $request): JsonResponse
    {
        $profile = $request->user()->studentProfile;
        abort_unless($profile instanceof StudentProfile, 403, 'Completa tu perfil de estudiante.');

        $applications = $profile->applications()
            ->inStates(Application::PLACED)
            ->whereHas('offer', fn ($q) => $q->where('offer_type_id', OfferType::idOf(OfferType::SOCIAL_SERVICE)))
            ->with(['state', 'offer.type', 'offer.status', 'offer.tags', 'offer.company'])
            ->orderByDesc('decided_at')
            ->orderByDesc('id')
            ->get();

        return response()->json([
            'data' => $applications->map(fn (Application $a) => [
                'application_id' => $a->id,
                'state' => $a->stateKey(),
                'selected_at' => $a->decided_at?->toIso8601String(),
                'offer' => (new OfferResource($a->offer))->resolve($request),
            ])->values(),
        ]);
    }
}
