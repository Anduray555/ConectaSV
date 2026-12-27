<?php

namespace App\Http\Controllers\Company;

use App\Http\Controllers\Controller;
use App\Http\Requests\Company\UpdateApplicationStatusRequest;
use App\Http\Resources\CompanyApplicationResource;
use App\Models\Application;
use App\Models\ApplicationState;
use App\Models\Offer;
use App\Notifications\ApplicationStatusNotification;
use App\Notifications\InterviewNotification;
use App\Support\ApplicationFlow;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;

/**
 * Candidatos de la empresa (auth:sanctum + role:company + company.can).
 *
 * Reglas (las de seleccionar y rechazar, en App\Support\ApplicationFlow):
 *   - Abrir una postulación pendiente la pasa sola a "En revisión".
 *   - Se puede saltar pasos, pero Seleccionado y Rechazado son definitivos.
 *   - Las postulaciones de ofertas cerradas o vencidas se siguen gestionando.
 */
class ApplicationController extends Controller
{
    /**
     * GET /api/company/applications?offer=&state= — sin `state` no incluye las retiradas;
     * `state=all` trae todas (Candidatos filtra en el navegador por varios estados a la vez).
     * Orden: de mayor a menor compatibilidad (pedido del usuario el 2026-12-15).
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        Application::markInProcess();
        $request->validate([
            'offer' => ['nullable', 'integer'],
            'state' => ['nullable', Rule::in([...array_values(Application::STATE_KEYS), 'all'])],
        ]);
        $companyId = $this->companyId($request);
        Offer::closeExpired($companyId); // Candidatos oculta las ofertas cerradas: el estado debe estar al día
        $stateName = array_search($request->input('state'), Application::STATE_KEYS, true);

        $base = Application::query()
            ->whereHas('offer', fn ($q) => $q->where('company_id', $companyId))
            ->when($request->input('offer'), fn ($q, $offerId) => $q->where('offer_id', $offerId));

        // Cuántas hay en cada estado (con el filtro de oferta), para las pestañas.
        $counts = array_fill_keys(array_values(Application::STATE_KEYS), 0);
        (clone $base)
            ->join('application_states', 'application_states.id', '=', 'applications.application_state_id')
            ->groupBy('application_states.name')
            ->selectRaw('application_states.name as state_name, count(*) as total')
            ->pluck('total', 'state_name')
            ->each(function ($total, $name) use (&$counts) {
                $counts[Application::STATE_KEYS[$name]] = (int) $total;
            });

        $applications = $base
            ->when($request->input('state') !== 'all', fn ($q) => $q->when(
                $stateName,
                fn ($q) => $q->where('application_state_id', ApplicationState::idOf($stateName)),
                fn ($q) => $q->where('application_state_id', '!=', ApplicationState::idOf(ApplicationState::WITHDRAWN)),
            ))
            ->with(self::relations())
            ->get()
            ->each->addMatch()
            // Los más compatibles primero (la compatibilidad se calcula aquí, no en SQL); a igual
            // compatibilidad, el que postuló más recientemente.
            ->sortBy([['match', 'desc'], ['created_at', 'desc'], ['id', 'desc']])
            ->values();

        return CompanyApplicationResource::collection($applications)->additional(['meta' => ['counts' => $counts]]);
    }

    /** GET /api/company/applications/{application} — si estaba pendiente, pasa a "En revisión". */
    public function show(Request $request, Application $application): CompanyApplicationResource
    {
        $this->ensureOwn($request, $application);
        Application::markInProcess();

        if ($application->hasState(ApplicationState::PENDING)) {
            $application->update(['application_state_id' => ApplicationState::idOf(ApplicationState::REVIEWING)]);
        }

        return new CompanyApplicationResource($application->fresh()->load(self::relations())->addMatch());
    }

    /**
     * PATCH /api/company/applications/{application}/status — state: interview | selected | rejected
     * "interview" es solo la PRIMERA entrevista: las siguientes, reprogramar y cancelar se hacen en
     * la pestaña Entrevistas, con sus propios permisos.
     */
    public function updateStatus(UpdateApplicationStatusRequest $request, Application $application): CompanyApplicationResource|JsonResponse
    {
        $this->ensureOwn($request, $application);
        $target = array_search($request->validated('state'), Application::STATE_KEYS, true);
        $user = $request->user();

        if ($target === ApplicationState::INTERVIEW) {
            // Con una entrevista activa (realizada o pendiente) la siguiente va por Entrevistas. Si
            // todas se cancelaron, la postulación volvió a "En revisión" y se invita de nuevo aquí.
            if ($application->interviews()->active()->exists()) {
                return response()->json(['message' => 'Este candidato ya tiene entrevistas: agenda la siguiente desde la pestaña Entrevistas.'], 409);
            }
            $result = ApplicationFlow::scheduleInterview($application, $request->interviewData(), $user);
            if (is_string($result)) {
                return response()->json(['message' => $result], 409);
            }
            $result->load('application.offer.company');
            ApplicationFlow::notifyLater($application->studentProfile->user, new InterviewNotification($result, InterviewNotification::SCHEDULED));
        } else {
            $error = ApplicationFlow::decide($application, $target, $user, $request->validated('rejection_reason'));
            if ($error) {
                return response()->json(['message' => $error], 409);
            }
            $application = $application->fresh()->load(['state', 'offer.company']);
            ApplicationFlow::notifyLater($application->studentProfile->user, new ApplicationStatusNotification($application));
        }

        return new CompanyApplicationResource($application->fresh()->load(self::relations())->addMatch());
    }

    /** Lo que necesita CompanyApplicationResource (también lo usa la pestaña Entrevistas). */
    public static function relations(): array
    {
        return [
            'state', 'decider', 'interviews',
            'offer' => fn ($q) => $q->withApplicationCounts()->with(['type', 'status', 'tags:id']),
            'studentProfile' => fn ($q) => $q->with(['user', 'university', 'career', 'tags']),
        ];
    }

    private function companyId(Request $request): int
    {
        $member = $request->user()->companyMember;
        abort_unless($member, 403, 'Tu cuenta no pertenece a ninguna empresa.');

        return $member->company_id;
    }

    /** Una postulación a otra empresa responde 404 (como si no existiera). */
    private function ensureOwn(Request $request, Application $application): void
    {
        abort_unless($application->offer()->value('company_id') === $this->companyId($request), 404);
    }
}
