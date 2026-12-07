<?php

namespace App\Http\Controllers\Company;

use App\Http\Controllers\Controller;
use App\Http\Requests\Company\UpdateApplicationStatusRequest;
use App\Http\Resources\CompanyApplicationResource;
use App\Models\Application;
use App\Models\ApplicationState;
use App\Models\Offer;
use App\Models\OfferStatus;
use App\Notifications\ApplicationStatusNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Throwable;

/**
 * Candidatos de la empresa (auth:sanctum + role:company). Owner y reclutadores los
 * gestionan igual, como las ofertas.
 *
 * Reglas:
 *   - Abrir una postulación pendiente la pasa sola a "En revisión".
 *   - Se puede saltar pasos, pero Seleccionado y Rechazado son definitivos.
 *   - Seleccionar usa un cupo; sin cupos libres no se puede. Al usar el último, la oferta
 *     se cierra sola y los demás candidatos quedan como estaban (la empresa decide).
 *   - Las postulaciones de ofertas cerradas o vencidas se siguen gestionando.
 */
class ApplicationController extends Controller
{
    /** GET /api/company/applications?offer=&state= — sin `state` no incluye las retiradas. */
    public function index(Request $request): AnonymousResourceCollection
    {
        $request->validate([
            'offer' => ['nullable', 'integer'],
            'state' => ['nullable', Rule::in(array_values(Application::STATE_KEYS))],
        ]);
        $companyId = $this->companyId($request);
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
            ->when(
                $stateName,
                fn ($q) => $q->where('application_state_id', ApplicationState::idOf($stateName)),
                fn ($q) => $q->where('application_state_id', '!=', ApplicationState::idOf(ApplicationState::WITHDRAWN)),
            )
            ->with($this->relations())
            ->latest()
            ->orderByDesc('id')
            ->get()
            ->each(fn (Application $a) => $this->addMatch($a));

        return CompanyApplicationResource::collection($applications)->additional(['meta' => ['counts' => $counts]]);
    }

    /** GET /api/company/applications/{application} — si estaba pendiente, pasa a "En revisión". */
    public function show(Request $request, Application $application): CompanyApplicationResource
    {
        $this->ensureOwn($request, $application);

        if ($application->hasState(ApplicationState::PENDING)) {
            $application->update(['application_state_id' => ApplicationState::idOf(ApplicationState::REVIEWING)]);
        }

        return new CompanyApplicationResource($this->addMatch($application->fresh()->load($this->relations())));
    }

    /** PATCH /api/company/applications/{application}/status — state: interview | selected | rejected */
    public function updateStatus(UpdateApplicationStatusRequest $request, Application $application): CompanyApplicationResource|JsonResponse
    {
        $this->ensureOwn($request, $application);
        $target = array_search($request->validated('state'), Application::STATE_KEYS, true);

        $error = DB::transaction(function () use ($request, $application, $target) {
            // Bloquea la oferta: dos personas seleccionando a la vez no pueden pasarse del cupo.
            $offer = Offer::whereKey($application->offer_id)->lockForUpdate()->first();
            $application->refresh()->load('state');

            if (! $application->isInProgress()) {
                return 'Esta postulación ya tiene una decisión final y no se puede cambiar.';
            }

            if ($target === ApplicationState::SELECTED && $offer->remainingSlots() === 0) {
                return 'Ya no quedan cupos en esta oferta.';
            }

            $application->update([
                'application_state_id' => ApplicationState::idOf($target),
                'decided_by' => $request->user()->id,
                'decided_at' => now(),
                ...match ($target) {
                    ApplicationState::INTERVIEW => [
                        'interview_url' => $request->validated('interview_url'),
                        'interview_at' => $request->date('interview_at'),
                        'interview_notes' => $request->validated('interview_notes'),
                    ],
                    ApplicationState::REJECTED => ['rejection_reason' => $request->validated('rejection_reason')],
                    default => [],
                },
            ]);

            // Con el último cupo usado, la oferta deja de recibir postulaciones.
            if ($target === ApplicationState::SELECTED && $offer->hasStatus(OfferStatus::PUBLISHED) && $offer->remainingSlots() === 0) {
                $offer->update(['offer_status_id' => OfferStatus::idOf(OfferStatus::CLOSED), 'closed_at' => now()]);
            }

            return null;
        });

        if ($error) {
            return response()->json(['message' => $error], 409);
        }

        $application = $application->fresh()->load([...$this->relations(), 'offer.company']);
        $this->notifyStudent($application);

        return new CompanyApplicationResource($this->addMatch($application));
    }

    /**
     * El correo se envía después de responder: así la empresa no espera los segundos que
     * tarda el servidor de correo. Si falla, el cambio de estado igual queda guardado.
     */
    private function notifyStudent(Application $application): void
    {
        $user = $application->studentProfile->user;

        dispatch(function () use ($user, $application) {
            try {
                $user->notify(new ApplicationStatusNotification($application));
            } catch (Throwable $e) {
                report($e);
            }
        })->afterResponse();
    }

    private function relations(): array
    {
        return [
            'state', 'decider',
            'offer' => fn ($q) => $q->withApplicationCounts()->with(['type', 'tags:id']),
            'studentProfile' => fn ($q) => $q->with(['user', 'university', 'career', 'tags']),
        ];
    }

    /** Compatibilidad del estudiante con la oferta (el mismo cálculo que ve en Explorar). */
    private function addMatch(Application $application): Application
    {
        $studentTagIds = $application->studentProfile->tags->pluck('id');
        $application->match = $application->offer->matchFor($studentTagIds);
        $application->matched_tag_ids = $application->offer->tags->pluck('id')->intersect($studentTagIds)->values();

        return $application;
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
