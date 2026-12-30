<?php

namespace App\Http\Controllers\Company;

use App\Http\Controllers\Controller;
use App\Http\Requests\Company\SaveInterviewRequest;
use App\Http\Resources\CompanyApplicationResource;
use App\Http\Resources\InterviewResource;
use App\Models\Application;
use App\Models\ApplicationState;
use App\Models\Interview;
use App\Notifications\ApplicationStatusNotification;
use App\Notifications\InterviewNotification;
use App\Support\ApplicationFlow;
use App\Support\Inbox;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/**
 * Pestaña "Entrevistas" de la empresa (auth:sanctum + role:company + company.can).
 *
 * Reglas (especificación del usuario del 2026-12-15):
 *   - La primera entrevista se da desde Candidatos (permiso "Cambiar estado" de Candidatos).
 *     Aquí, con "Gestionar entrevistas", se agenda otra, se reprograma, se cancela y se
 *     selecciona o rechaza a quien ya está en la etapa de entrevistas.
 *   - Solo se reprograma o cancela una entrevista que todavía no llega a su hora. Una realizada
 *     queda como está; para otra, se agenda una nueva.
 *   - Agendar otra devuelve la postulación a "Entrevista" aunque estuviera "En proceso".
 *   - Cancelar: si no le queda ninguna otra entrevista (ni realizada ni pendiente), la postulación
 *     vuelve a "En revisión" y sale de la etapa de entrevistas (pedido del usuario el 2026-12-15);
 *     la siguiente se agenda otra vez desde Candidatos. Si ya tuvo una realizada, queda "En proceso".
 *   - Agendar otra, seleccionar y rechazar desde aquí solo con la postulación en Entrevista o En proceso.
 *   - Al estudiante le llega un correo y un mensaje en el chat al agendar, reprogramar o cancelar.
 *     El mensaje sale a nombre de quien lo hace, aunque su rol no tenga "Enviar mensajes", y se
 *     guarda junto con el cambio: o quedan los dos o ninguno.
 */
class InterviewController extends Controller
{
    private const FILTERS = ['all', 'upcoming', 'done', 'cancelled'];

    /**
     * GET /api/company/interviews?filter=all|upcoming|done|cancelled&offer=
     * Orden: primero las por realizar, de la más próxima a la más lejana; después las realizadas
     * y canceladas, de la más reciente a la más antigua. meta.counts trae cuántas hay por filtro.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $request->validate([
            'filter' => ['nullable', Rule::in(self::FILTERS)],
            'offer' => ['nullable', 'integer'],
        ]);
        Application::markInProcess();
        $companyId = $this->companyId($request);
        $filter = $request->input('filter', 'all');

        $interviews = Interview::query()
            ->whereHas('application.offer', fn ($q) => $q->where('company_id', $companyId))
            ->when($request->input('offer'), fn ($q, $offerId) => $q->whereHas('application', fn ($a) => $a->where('offer_id', $offerId)))
            ->with([
                'creator', 'application.state', 'application.offer.type',
                'application.studentProfile' => fn ($q) => $q->with(['user', 'university', 'career']),
            ])
            ->get();

        $counts = ['all' => $interviews->count()] + array_fill_keys(['upcoming', 'done', 'cancelled'], 0);
        foreach ($interviews as $interview) {
            $counts[$interview->status()]++;
        }

        [$upcoming, $rest] = $interviews
            ->filter(fn (Interview $i) => $filter === 'all' || $i->status() === $filter)
            ->partition(fn (Interview $i) => $i->isUpcoming());
        $sorted = $upcoming->sortBy('scheduled_at')->concat($rest->sortByDesc('scheduled_at'))->values();

        return InterviewResource::collection($sorted)->additional(['meta' => ['counts' => $counts]]);
    }

    /** GET /api/company/interviews/applications/{application} — panel del candidato. */
    public function show(Request $request, Application $application): CompanyApplicationResource
    {
        $this->ensureInInterviews($request, $application);
        Application::markInProcess();

        return $this->panel($application);
    }

    /** POST /api/company/interviews/applications/{application} — agendar otra entrevista. */
    public function store(SaveInterviewRequest $request, Application $application): CompanyApplicationResource|JsonResponse
    {
        $this->ensureInInterviews($request, $application);
        if ($error = $this->notInInterviewStage($application)) {
            return response()->json(['message' => $error], 409);
        }

        $interview = ApplicationFlow::scheduleInterview($application, $request->interviewData(), $request->user());
        if (is_string($interview)) {
            return response()->json(['message' => $interview], 409);
        }

        $this->notify($interview, InterviewNotification::SCHEDULED);

        return $this->panel($application);
    }

    /** PUT /api/company/interviews/{interview} — reprogramar (cambia fecha, modalidad, lugar o nota). */
    public function update(SaveInterviewRequest $request, Interview $interview): CompanyApplicationResource|JsonResponse
    {
        $this->ensureInInterviews($request, $interview->application);

        if ($error = $this->cannotChange($interview)) {
            return response()->json(['message' => $error], 409);
        }

        DB::transaction(function () use ($request, $interview) {
            $before = $interview->scheduled_at->copy();
            $interview->update([...$request->interviewData(), 'times_rescheduled' => $interview->times_rescheduled + 1]);

            // Una postulación "En proceso" que vuelve a tener una entrevista por delante regresa a "Entrevista".
            if ($interview->application->hasState(ApplicationState::IN_PROCESS)) {
                $interview->application->update(['application_state_id' => ApplicationState::idOf(ApplicationState::INTERVIEW)]);
            }

            Inbox::of($request->user())->send($interview->application, $interview->rescheduledMessage($before));
        });

        $this->notify($interview, InterviewNotification::RESCHEDULED);

        return $this->panel($interview->application);
    }

    /** PATCH /api/company/interviews/{interview}/cancel — reason opcional, lo ve el estudiante. */
    public function cancel(Request $request, Interview $interview): CompanyApplicationResource|JsonResponse
    {
        $this->ensureInInterviews($request, $interview->application);
        $data = $request->validate(['reason' => ['nullable', 'string', 'max:1000']], [], ['reason' => 'motivo']);

        if ($error = $this->cannotChange($interview)) {
            return response()->json(['message' => $error], 409);
        }

        $reason = trim($data['reason'] ?? '');
        DB::transaction(function () use ($request, $interview, $reason) {
            $interview->update(['cancelled_at' => now(), 'cancel_reason' => $reason === '' ? null : $reason]);

            $application = $interview->application;
            if (! $application->interviews()->active()->exists()) {
                // Sin ninguna otra entrevista: vuelve a "En revisión", como antes de invitarlo.
                $application->update(['application_state_id' => ApplicationState::idOf(ApplicationState::REVIEWING)]);
            } else {
                // Si ya tuvo otra realizada y no le queda ninguna pendiente, pasa a "En proceso".
                Application::markInProcess();
            }

            Inbox::of($request->user())->send($application, $interview->cancelledMessage());
        });

        $this->notify($interview, InterviewNotification::CANCELLED);

        return $this->panel($interview->application);
    }

    /** PATCH /api/company/interviews/applications/{application}/status — state: selected | rejected */
    public function decide(Request $request, Application $application): CompanyApplicationResource|JsonResponse
    {
        $this->ensureInInterviews($request, $application);
        $data = $request->validate([
            'state' => ['required', Rule::in(['selected', 'rejected'])],
            'rejection_reason' => ['nullable', 'string', 'max:1000'],
        ], [], ['state' => 'estado', 'rejection_reason' => 'motivo']);

        if ($error = $this->notInInterviewStage($application)) {
            return response()->json(['message' => $error], 409);
        }

        $target = array_search($data['state'], Application::STATE_KEYS, true);
        $reason = trim($data['rejection_reason'] ?? '');
        $error = ApplicationFlow::decide($application, $target, $request->user(), $reason === '' ? null : $reason);
        if ($error) {
            return response()->json(['message' => $error], 409);
        }

        $application = $application->fresh()->load(['state', 'offer.company', 'studentProfile.user']);
        ApplicationFlow::notifyLater($application->studentProfile->user, new ApplicationStatusNotification($application));

        return $this->panel($application);
    }

    /** Postulación con todas sus entrevistas, lista para el panel (mismo formato que Candidatos). */
    private function panel(Application $application): CompanyApplicationResource
    {
        return new CompanyApplicationResource($application->fresh()->load(ApplicationController::relations())->addMatch());
    }

    /**
     * Fuera de la etapa de entrevistas (p. ej. volvió a "En revisión" tras cancelar su única
     * entrevista, o ya tiene una decisión) no se gestiona desde aquí.
     */
    private function notInInterviewStage(Application $application): ?string
    {
        $application->load('state');

        return match (true) {
            in_array($application->state->name, Application::INTERVIEW_STAGE, true) => null,
            $application->isInProgress() => 'Este candidato ya no tiene entrevistas activas: invítalo de nuevo desde Candidatos.',
            default => 'Esta postulación ya tiene una decisión final y no se puede cambiar.',
        };
    }

    private function cannotChange(Interview $interview): ?string
    {
        if (! $interview->application->isInProgress()) {
            return 'Esta postulación ya tiene una decisión final.';
        }

        return match ($interview->status()) {
            'cancelled' => 'Esta entrevista ya estaba cancelada.',
            'done' => 'Esta entrevista ya se realizó. Si necesitas otra, agéndala como nueva.',
            default => null,
        };
    }

    private function notify(Interview $interview, string $event): void
    {
        $interview->load('application.offer.company', 'application.studentProfile.user');
        ApplicationFlow::notifyLater($interview->application->studentProfile->user, new InterviewNotification($interview, $event));
    }

    private function companyId(Request $request): int
    {
        $member = $request->user()->companyMember;
        abort_unless($member, 403, 'Tu cuenta no pertenece a ninguna empresa.');

        return $member->company_id;
    }

    /**
     * La postulación debe ser de la empresa (si no, 404 como si no existiera) y tener al menos una
     * entrevista: la primera solo se da desde Candidatos.
     */
    private function ensureInInterviews(Request $request, Application $application): void
    {
        abort_unless($application->offer()->value('company_id') === $this->companyId($request), 404);
        abort_unless($application->interviews()->exists(), 404, 'Este candidato todavía no tiene entrevistas: la primera se agenda desde Candidatos.');
    }
}
