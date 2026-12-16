<?php

namespace App\Http\Controllers\Company;

use App\Http\Controllers\Controller;
use App\Models\Application;
use App\Models\ApplicationState;
use App\Models\Interview;
use App\Models\Offer;
use App\Models\OfferStatus;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * GET /api/company/summary — KPIs del dashboard de la empresa (owner y reclutadores).
 *
 * Se calcula con las ofertas, los perfiles y las postulaciones:
 *   - ofertas por estado y vacantes abiertas (cupos libres de las publicadas)
 *   - postulaciones: activas (sin retiradas), por revisar, entrevistas próximas y seleccionados
 *   - ofertas que cierran en los próximos 7 días
 *   - estudiantes compatibles: estudiantes activos con al menos MIN_MATCH % de las
 *     habilidades de alguna oferta publicada (el mismo cálculo que ve el estudiante en Explorar)
 *   - top de ofertas publicadas según cuántos estudiantes compatibles tienen, con sus postulaciones
 */
class SummaryController extends Controller
{
    public const MIN_MATCH = 50;

    public function __invoke(Request $request): JsonResponse
    {
        $companyId = $request->user()->companyMember?->company_id;
        abort_unless($companyId, 403, 'No perteneces a ninguna empresa.');

        Offer::closeExpired($companyId);

        $statusKeys = Offer::STATUS_KEYS; // nombre del estado -> clave (draft, published...)
        $byStatus = array_fill_keys(array_values($statusKeys), 0);
        Offer::where('company_id', $companyId)
            ->join('offer_statuses', 'offer_statuses.id', '=', 'offers.offer_status_id')
            ->groupBy('offer_statuses.name')
            ->selectRaw('offer_statuses.name as status_name, count(*) as total')
            ->pluck('total', 'status_name')
            ->each(function ($count, $name) use (&$byStatus, $statusKeys) {
                $byStatus[$statusKeys[$name]] = (int) $count;
            });

        $published = Offer::where('company_id', $companyId)
            ->where('offer_status_id', OfferStatus::idOf(OfferStatus::PUBLISHED))
            ->withApplicationCounts()
            ->with('tags:id')
            ->get(['id', 'title', 'slots', 'application_deadline']);

        [$perOffer, $students] = $this->compatibleStudents($published);

        $topOffers = $published
            ->map(fn (Offer $o) => [
                'id' => $o->id,
                'title' => $o->title,
                'compatible_students' => $perOffer[$o->id] ?? 0,
                'applications' => (int) $o->applications_count,
                'application_deadline' => $o->application_deadline->toDateString(),
            ])
            ->sortByDesc('compatible_students')
            ->take(5)
            ->values();

        return response()->json(['data' => [
            'offers' => $byStatus,
            'open_slots' => $published->sum(fn (Offer $o) => $o->remainingSlots()),
            'applications' => $this->applications($companyId),
            'closing_soon' => $published->filter(fn ($o) => $o->application_deadline->lte(today()->addDays(7)))->count(),
            'compatible_students' => $students,
            'min_match' => self::MIN_MATCH,
            'top_offers' => $topOffers,
        ]]);
    }

    /** Postulaciones a ofertas de la empresa (de cualquier estado de la oferta). */
    private function applications(int $companyId): array
    {
        $base = fn () => Application::whereHas('offer', fn ($q) => $q->where('company_id', $companyId));

        return [
            'active' => $base()->where('application_state_id', '!=', ApplicationState::idOf(ApplicationState::WITHDRAWN))->count(),
            'to_review' => $base()->inStates([ApplicationState::PENDING, ApplicationState::REVIEWING])->count(),
            // Entrevistas por realizar (una postulación puede tener varias).
            'upcoming_interviews' => Interview::active()->where('scheduled_at', '>', now())
                ->whereHas('application', fn ($q) => $q->inStates(Application::IN_PROGRESS)->whereHas('offer', fn ($o) => $o->where('company_id', $companyId)))
                ->count(),
            'selected' => $base()->inStates([ApplicationState::SELECTED])->count(),
        ];
    }

    /**
     * Cuántos estudiantes compatibles tiene cada oferta, y cuántos distintos en total.
     *
     * @return array{array<int,int>, int}
     */
    private function compatibleStudents($offers): array
    {
        $tagIds = $offers->flatMap(fn ($o) => $o->tags->pluck('id'))->unique()->values();
        if ($tagIds->isEmpty()) {
            return [[], 0];
        }

        // Habilidades de los estudiantes activos, solo las que pide alguna oferta.
        $studentTags = DB::table('student_profile_tag')
            ->join('student_profiles', 'student_profiles.id', '=', 'student_profile_tag.student_profile_id')
            ->join('users', 'users.id', '=', 'student_profiles.user_id')
            ->where('users.is_active', true)
            ->whereIn('student_profile_tag.tag_id', $tagIds)
            ->get(['student_profile_tag.student_profile_id as student', 'student_profile_tag.tag_id as tag'])
            ->groupBy('student')
            ->map(fn ($rows) => $rows->pluck('tag')->flip());

        $perOffer = [];
        $all = [];
        foreach ($offers as $offer) {
            $wanted = $offer->tags->pluck('id');
            foreach ($studentTags as $student => $has) {
                $matched = $wanted->filter(fn ($id) => $has->has($id))->count();
                if ($matched * 100 >= self::MIN_MATCH * $wanted->count()) {
                    $perOffer[$offer->id] = ($perOffer[$offer->id] ?? 0) + 1;
                    $all[$student] = true;
                }
            }
        }

        return [$perOffer, count($all)];
    }
}
