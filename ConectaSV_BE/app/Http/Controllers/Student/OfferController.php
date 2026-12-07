<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Http\Resources\OfferResource;
use App\Models\Offer;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/**
 * GET /api/student/offers — ofertas para Explorar (auth:sanctum + role:student).
 * Todas las publicadas de empresas aprobadas con plazo abierto, ordenadas así:
 *   1. primero los tipos que le interesan al estudiante,
 *   2. luego por compatibilidad (% de los tags de la oferta que el estudiante tiene),
 *   3. luego las más recientes.
 */
class OfferController extends Controller
{
    /** Tope de resultados mientras no haya paginación (suficiente para la etapa actual). */
    private const LIMIT = 200;

    public function index(Request $request): AnonymousResourceCollection
    {
        $profile = $request->user()->studentProfile()->with(['tags:id', 'interests:id'])->first();
        $studentTagIds = $profile?->tags->pluck('id') ?? collect();
        $interestIds = $profile?->interests->pluck('id') ?? collect();

        $offers = Offer::visibleToStudents()
            ->with(['type', 'status', 'tags', 'company'])
            ->latest('published_at')
            ->limit(self::LIMIT)
            ->get()
            ->each(function (Offer $offer) use ($studentTagIds, $interestIds) {
                $offerTagIds = $offer->tags->pluck('id');
                $matched = $offerTagIds->intersect($studentTagIds)->values();

                $offer->match = $offerTagIds->isEmpty() ? 0 : (int) round($matched->count() / $offerTagIds->count() * 100);
                $offer->matched_tag_ids = $matched;
                $offer->interested = $interestIds->contains($offer->offer_type_id);
            })
            ->sortBy([
                fn ($a, $b) => $b->interested <=> $a->interested,
                fn ($a, $b) => $b->match <=> $a->match,
                fn ($a, $b) => $b->published_at <=> $a->published_at,
            ])
            ->values();

        return OfferResource::collection($offers);
    }
}
