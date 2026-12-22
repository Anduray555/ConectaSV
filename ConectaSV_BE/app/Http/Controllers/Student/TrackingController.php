<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Http\Resources\OfferResource;
use App\Models\Application;
use App\Models\OfferType;
use App\Models\StudentProfile;
use App\Models\TaskSubmission;
use App\Models\TimeLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Pestaña Seguimiento del estudiante (DECISIONES.md › Seguimiento): sus servicios sociales, es
 * decir, las ofertas de servicio social en las que lo seleccionaron (o ya finalizó).
 * Aquí va la lista; la bitácora está en TimeLogController y las entregas en DeliveryController.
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
            ->withSum(['timeLogs as validated_hours' => fn ($l) => $l->where('status', TimeLog::VALIDATED)], 'hours')
            // Entregables: suman las horas de las tareas terminadas.
            ->with(['taskSubmissions' => fn ($q) => $q->where('status', TaskSubmission::ACCEPTED)->with('task')])
            ->orderByDesc('decided_at')
            ->orderByDesc('id')
            ->get();

        return response()->json([
            'data' => $applications->map(fn (Application $a) => [
                'application_id' => $a->id,
                'state' => $a->stateKey(),
                'selected_at' => $a->decided_at?->toIso8601String(),
                'validated_hours' => (float) ($a->validated_hours ?? 0) + (float) $a->taskSubmissions->sum('task.hours'),
                'offer' => (new OfferResource($a->offer))->resolve($request),
            ])->values(),
        ]);
    }
}
