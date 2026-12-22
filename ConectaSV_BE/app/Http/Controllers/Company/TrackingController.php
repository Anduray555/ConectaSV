<?php

namespace App\Http\Controllers\Company;

use App\Http\Controllers\Controller;
use App\Http\Resources\TrackingProjectResource;
use App\Models\Application;
use App\Models\ApplicationState;
use App\Models\Offer;
use App\Models\OfferType;
use App\Models\TimeLog;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/**
 * Pestaña Seguimiento de la empresa (DECISIONES.md › Seguimiento). Requiere tracking.view.
 *
 * Cada oferta de servicio social es un "proyecto" de seguimiento desde que se guarda, incluso como
 * borrador: así la empresa puede preparar las tareas (entregables) antes de seleccionar a nadie.
 * Los estudiantes del proyecto son sus seleccionados y los que ya finalizaron.
 *
 * Aquí van la lista y el detalle con los estudiantes y las tareas (con su avance, para el Gantt).
 * La bitácora está en TimeLogController; tareas y entregas, en ProjectTaskController y
 * DeliveryController.
 */
class TrackingController extends Controller
{
    /** GET /api/company/tracking — los proyectos más recientes primero. */
    public function index(Request $request): AnonymousResourceCollection
    {
        $companyId = $this->companyId($request);
        Offer::closeExpired($companyId); // para que el estado de cada oferta esté al día

        $offers = Offer::where('company_id', $companyId)
            ->where('offer_type_id', OfferType::idOf(OfferType::SOCIAL_SERVICE))
            ->with('status')
            ->withCount(self::studentCounts())
            ->latest()
            ->orderByDesc('id')
            ->get();

        return TrackingProjectResource::collection($offers);
    }

    /** GET /api/company/tracking/{offer} — el proyecto con sus estudiantes. */
    public function show(Request $request, Offer $offer): TrackingProjectResource
    {
        // Una oferta de otra empresa, o que no es de servicio social, no tiene seguimiento aquí.
        abort_unless($offer->company_id === $this->companyId($request) && $offer->isSocialService(), 404);

        $offer->load([
            'status',
            'applications' => fn ($q) => $q->inStates(Application::PLACED)
                ->with(['state', 'studentProfile.user', 'studentProfile.university', 'studentProfile.career'])
                ->withSum(['timeLogs as validated_hours' => fn ($l) => $l->where('status', TimeLog::VALIDATED)], 'hours')
                ->withSum(['timeLogs as submitted_hours' => fn ($l) => $l->where('status', TimeLog::SUBMITTED)], 'hours')
                ->orderBy('decided_at')
                ->orderBy('id'),
        ])->loadCount(self::studentCounts());

        if ($offer->tracking_type === Offer::TRACKING_DELIVERABLES) {
            $offer->load('tasks.submissions');
        }

        return new TrackingProjectResource($offer);
    }

    /** students_count: seleccionados + finalizados; finished_count: solo los finalizados. */
    private static function studentCounts(): array
    {
        return [
            'applications as students_count' => fn (Builder $q) => $q->inStates(Application::PLACED),
            'applications as finished_count' => fn (Builder $q) => $q->inStates([ApplicationState::FINISHED]),
        ];
    }

    private function companyId(Request $request): int
    {
        $member = $request->user()->companyMember;
        abort_unless($member, 403, 'Tu cuenta no pertenece a ninguna empresa.');

        return $member->company_id;
    }
}
