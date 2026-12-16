<?php

namespace App\Http\Controllers;

use App\Models\Application;
use App\Models\ApplicationState;
use App\Models\Interview;
use App\Models\Offer;
use App\Models\OfferStatus;
use App\Models\User;
use App\Models\UserRole;
use App\Support\CompanyPermission;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

/**
 * GET /api/calendar?from=YYYY-MM-DD&to=YYYY-MM-DD — eventos del calendario de quien entra.
 *
 * Decisión del 2026-12-15: el calendario solo muestra eventos AUTOMÁTICOS, sacados de lo que ya
 * existe (no hay eventos personales ni botón "Agendar evento"):
 *   - Estudiante: sus entrevistas (no canceladas), la fecha límite de las ofertas a las que
 *     postuló mientras su postulación siga en proceso, y el inicio y fin de las ofertas en las
 *     que lo seleccionaron.
 *   - Empresa: entrevistas (permiso interviews.view) y fecha límite, inicio y fin de sus ofertas
 *     publicadas o cerradas (permiso offers.view). Sin ninguno de los dos, no ve eventos.
 *   - Admin (PROVISIONAL, a la espera del feedback de los revisores): fecha límite e inicio de
 *     las ofertas publicadas de toda la plataforma.
 *
 * Cada evento: { id, type, date, at, title, meta, link }. `at` (con hora) solo en las entrevistas;
 * el frontend agrupa por el día local de `at` o, si no hay, por `date`.
 */
class CalendarController extends Controller
{
    /** El rango más largo que se puede pedir (la vista de año pide uno completo). */
    private const MAX_DAYS = 400;

    public function __invoke(Request $request): JsonResponse
    {
        $data = $request->validate([
            'from' => ['required', 'date_format:Y-m-d'],
            'to' => ['required', 'date_format:Y-m-d', 'after_or_equal:from'],
        ], [
            'from.required' => 'Indica la fecha de inicio.',
            'to.required' => 'Indica la fecha de fin.',
            'from.date_format' => 'La fecha de inicio debe tener el formato AAAA-MM-DD.',
            'to.date_format' => 'La fecha de fin debe tener el formato AAAA-MM-DD.',
            'to.after_or_equal' => 'La fecha de fin no puede ser anterior a la de inicio.',
        ]);

        $from = CarbonImmutable::parse($data['from'])->startOfDay();
        $to = CarbonImmutable::parse($data['to'])->endOfDay();
        abort_if($from->diffInDays($to) > self::MAX_DAYS, 422, 'El rango no puede ser de más de '.self::MAX_DAYS.' días.');

        $user = $request->user();
        $events = match ($user->role->name) {
            UserRole::STUDENT => $this->forStudent($user, $from, $to),
            UserRole::COMPANY => $this->forCompany($user, $from, $to),
            UserRole::ADMIN => $this->forAdmin($from, $to),
            default => collect(),
        };

        return response()->json([
            'data' => $events->sortBy(fn (array $e) => $e['at'] ?? $e['date'].'T23:59')->values(),
        ]);
    }

    private function forStudent(User $user, CarbonImmutable $from, CarbonImmutable $to): Collection
    {
        $profile = $user->studentProfile;
        if (! $profile) {
            return collect();
        }

        $interviews = Interview::query()
            ->active()
            ->whereBetween('scheduled_at', [$from, $to])
            ->whereHas('application', fn (Builder $q) => $q->where('student_profile_id', $profile->id))
            ->with('application.offer.company')
            ->get()
            ->map(fn (Interview $i) => $this->interviewEvent($i, $i->application->offer->company->name, 'student'));

        $applications = Application::query()
            ->where('student_profile_id', $profile->id)
            ->with(['state', 'offer.company'])
            ->get();

        // Fecha límite: solo mientras la postulación siga abierta (después ya no le sirve).
        $deadlines = $applications
            ->filter(fn (Application $a) => $a->isInProgress())
            ->filter(fn (Application $a) => $this->inRange($a->offer->application_deadline, $from, $to))
            ->map(fn (Application $a) => $this->offerEvent($a->offer, 'deadline', 'Cierre de postulaciones', ['kind' => 'application', 'id' => $a->id]));

        // Inicio y fin: solo de las ofertas en las que lo seleccionaron.
        $period = $applications
            ->filter(fn (Application $a) => $a->hasState(ApplicationState::SELECTED))
            ->flatMap(fn (Application $a) => $this->periodEvents($a->offer, $from, $to, ['kind' => 'application', 'id' => $a->id]));

        return $interviews->concat($deadlines)->concat($period);
    }

    private function forCompany(User $user, CarbonImmutable $from, CarbonImmutable $to): Collection
    {
        $member = $user->companyMember;
        if (! $member) {
            return collect();
        }

        $events = collect();

        if ($member->hasPermission(CompanyPermission::INTERVIEWS_VIEW)) {
            $events = $events->concat(Interview::query()
                ->active()
                ->whereBetween('scheduled_at', [$from, $to])
                ->whereHas('application.offer', fn (Builder $q) => $q->where('company_id', $member->company_id))
                ->with(['application.offer', 'application.studentProfile.user'])
                ->get()
                ->map(fn (Interview $i) => $this->interviewEvent($i, $this->studentName($i->application), 'company')));
        }

        if ($member->hasPermission(CompanyPermission::OFFERS_VIEW)) {
            // Los borradores no tienen fechas firmes y las suspendidas no siguen: no se muestran.
            $offers = $this->datedOffers($from, $to)
                ->where('company_id', $member->company_id)
                ->whereIn('offer_status_id', OfferStatus::whereIn('name', [OfferStatus::PUBLISHED, OfferStatus::CLOSED])->pluck('id'))
                ->with('type')
                ->get();

            $events = $events->concat($offers->flatMap(fn (Offer $o) => array_filter([
                $this->inRange($o->application_deadline, $from, $to)
                    ? $this->offerEvent($o, 'deadline', 'Cierre de postulaciones', ['kind' => 'offer', 'id' => $o->id], $o->type->name)
                    : null,
                ...$this->periodEvents($o, $from, $to, ['kind' => 'offer', 'id' => $o->id], $o->type->name),
            ])));
        }

        return $events;
    }

    /** Provisional: lo que pasa en la plataforma (fecha límite e inicio de las ofertas publicadas). */
    private function forAdmin(CarbonImmutable $from, CarbonImmutable $to): Collection
    {
        return $this->datedOffers($from, $to)
            ->where('offer_status_id', OfferStatus::idOf(OfferStatus::PUBLISHED))
            ->with('company')
            ->get()
            ->flatMap(fn (Offer $o) => array_filter([
                $this->inRange($o->application_deadline, $from, $to)
                    ? $this->offerEvent($o, 'deadline', 'Cierre de postulaciones', null, $o->company->name)
                    : null,
                $this->inRange($o->start_date, $from, $to)
                    ? $this->offerEvent($o, 'start', 'Inicio', null, $o->company->name)
                    : null,
            ]));
    }

    /** Ofertas con alguna de sus fechas (límite, inicio o fin) dentro del rango. */
    private function datedOffers(CarbonImmutable $from, CarbonImmutable $to): Builder
    {
        $range = [$from->toDateString(), $to->toDateString()];

        return Offer::query()->where(fn (Builder $q) => $q
            ->whereBetween('application_deadline', $range)
            ->orWhereBetween('start_date', $range)
            ->orWhereBetween('end_date', $range));
    }

    private function interviewEvent(Interview $interview, string $who, string $role): array
    {
        $application = $interview->application;

        return [
            'id' => "interview-{$interview->id}",
            'type' => 'interview',
            'date' => $interview->scheduled_at->toDateString(),
            'at' => $interview->scheduled_at->toIso8601String(),
            'title' => $role === 'company' ? "Entrevista: {$who}" : "Entrevista con {$who}",
            'meta' => $application->offer->title.' · '.($interview->modality === Interview::VIRTUAL ? 'Virtual' : 'Presencial')
                .($interview->isUpcoming() ? '' : ' · Realizada'),
            'link' => ['kind' => 'application', 'id' => $application->id],
        ];
    }

    private function offerEvent(Offer $offer, string $type, string $label, ?array $link, ?string $meta = null): array
    {
        $date = match ($type) {
            'deadline' => $offer->application_deadline,
            'start' => $offer->start_date,
            'end' => $offer->end_date,
        };

        return [
            'id' => "{$type}-{$offer->id}",
            'type' => $type,
            'date' => $date->toDateString(),
            'at' => null,
            'title' => "{$label}: {$offer->title}",
            // Por defecto, la empresa (estudiante y admin); la empresa ve el tipo de oferta.
            'meta' => $meta ?? ($offer->relationLoaded('company') ? $offer->company->name : ''),
            'link' => $link,
        ];
    }

    /** Inicio y fin del periodo de una oferta que caen en el rango. */
    private function periodEvents(Offer $offer, CarbonImmutable $from, CarbonImmutable $to, array $link, ?string $meta = null): array
    {
        return array_values(array_filter([
            $this->inRange($offer->start_date, $from, $to) ? $this->offerEvent($offer, 'start', 'Inicio', $link, $meta) : null,
            $this->inRange($offer->end_date, $from, $to) ? $this->offerEvent($offer, 'end', 'Fin', $link, $meta) : null,
        ]));
    }

    private function inRange($date, CarbonImmutable $from, CarbonImmutable $to): bool
    {
        return $date !== null && $date->betweenIncluded($from->startOfDay(), $to->endOfDay());
    }

    private function studentName(Application $application): string
    {
        $user = $application->studentProfile->user;

        return trim("{$user->first_name} {$user->first_surname}");
    }
}
