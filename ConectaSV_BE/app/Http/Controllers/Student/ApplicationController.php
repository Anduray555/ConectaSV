<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Http\Requests\Student\StoreApplicationRequest;
use App\Http\Resources\StudentApplicationResource;
use App\Models\Application;
use App\Models\ApplicationState;
use App\Models\Offer;
use App\Models\StudentProfile;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/**
 * Postulaciones del estudiante (auth:sanctum + role:student).
 *   - Postula a cualquier oferta visible en Explorar, sin mínimo de compatibilidad.
 *   - Una sola vez por oferta: si se retira, no puede volver a postular.
 *   - Se retira mientras la postulación siga en proceso (no después de una decisión).
 */
class ApplicationController extends Controller
{
    // studentProfile.tags: para marcar en el detalle las habilidades de la oferta que ya tiene.
    private const RELATIONS = ['state', 'interviews', 'offer.type', 'offer.status', 'offer.tags', 'offer.company', 'studentProfile.tags:id'];

    /** GET /api/student/applications — las más recientes primero. */
    public function index(Request $request): AnonymousResourceCollection
    {
        Application::markInProcess(); // por si no corre schedule:work
        $applications = $this->profile($request)->applications()
            ->with(self::RELATIONS)
            ->latest()
            ->orderByDesc('id')
            ->get();

        return StudentApplicationResource::collection($applications);
    }

    /** POST /api/student/applications */
    public function store(StoreApplicationRequest $request): JsonResponse
    {
        $profile = $this->profile($request);
        $offer = Offer::visibleToStudents()->find($request->validated('offer_id'));

        if (! $offer) {
            return response()->json(['message' => 'Esta oferta ya no recibe postulaciones.'], 409);
        }

        if ($profile->applications()->where('offer_id', $offer->id)->exists()) {
            return response()->json(['message' => 'Ya postulaste a esta oferta.'], 409);
        }

        $application = $profile->applications()->create([
            'offer_id' => $offer->id,
            'application_state_id' => ApplicationState::idOf(ApplicationState::PENDING),
            'cover_letter' => $request->validated('cover_letter'),
        ]);

        return (new StudentApplicationResource($application->load(self::RELATIONS)))
            ->response()->setStatusCode(201);
    }

    /** PATCH /api/student/applications/{application}/withdraw */
    public function withdraw(Request $request, Application $application): StudentApplicationResource|JsonResponse
    {
        // Una postulación de otro estudiante responde 404 (como si no existiera).
        abort_unless($application->student_profile_id === $this->profile($request)->id, 404);

        if (! $application->isInProgress()) {
            return response()->json(['message' => 'Esta postulación ya no se puede retirar.'], 409);
        }

        $application->update([
            'application_state_id' => ApplicationState::idOf(ApplicationState::WITHDRAWN),
            'withdrawn_at' => now(),
        ]);

        return new StudentApplicationResource($application->fresh()->load(self::RELATIONS));
    }

    private function profile(Request $request): StudentProfile
    {
        $profile = $request->user()->studentProfile;
        abort_unless($profile, 403, 'Completa tu perfil de estudiante antes de postular.');

        return $profile;
    }
}
