<?php

namespace App\Http\Controllers\Company;

use App\Http\Controllers\Controller;
use App\Http\Requests\Company\SaveOfferRequest;
use App\Http\Resources\OfferResource;
use App\Models\Offer;
use App\Models\OfferStatus;
use App\Support\CompanyPermission;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/**
 * Ofertas de la empresa del usuario (auth:sanctum + role:company). Se guarda quién la creó.
 *
 * Permisos del rol (App\Support\CompanyPermission), revisados en las rutas y aquí:
 *   - offers.view: ver la lista y el detalle (todas las de la empresa).
 *   - offers.draft: crear y editar borradores (también duplicar).
 *   - offers.publish: publicar, cerrar, reabrir y editar las que ya no son borrador.
 *   - offers.delete: eliminar borradores.
 * Así un "Reclutador Jr." prepara borradores y otro rol con offers.publish los publica.
 *
 * Ciclo de vida: Borrador -> Publicada -> Cerrada (y se puede reabrir mientras no venza).
 *   - Una empresa pendiente o rechazada puede preparar borradores, pero no publicar.
 *   - Al pasar la fecha límite, una publicada se cierra sola.
 *   - Solo los borradores se eliminan; una publicada se cierra.
 *   - Al seleccionar al último candidato se cierra sola; no se reabre sin agregar cupos.
 *   - Una cerrada cuya fecha límite ya pasó es una convocatoria terminada: no se edita ni se
 *     reabre, para no mezclar candidatos de dos convocatorias (revisión del 2026-12-09).
 *     Para repetirla, el frontend la duplica en una oferta nueva.
 */
class OfferController extends Controller
{
    private const RELATIONS = ['type', 'status', 'tags', 'creator'];

    private const FINISHED_MESSAGE = 'Esta convocatoria ya terminó (pasó su fecha límite). Duplícala para abrir una nueva sin mezclar candidatos.';

    /** GET /api/company/offers?status=draft|published|closed */
    public function index(Request $request): AnonymousResourceCollection
    {
        $request->validate(['status' => ['nullable', Rule::in(array_values(Offer::STATUS_KEYS))]]);
        $companyId = $this->companyId($request);

        Offer::closeExpired($companyId); // así la lista nunca muestra vencidas como publicadas

        $statusName = array_search($request->input('status'), Offer::STATUS_KEYS, true);

        $offers = Offer::where('company_id', $companyId)
            ->withApplicationCounts()
            ->with(self::RELATIONS)
            ->when($statusName, fn ($q) => $q->where('offer_status_id', OfferStatus::idOf($statusName)))
            ->latest()
            ->orderByDesc('id')
            ->get();

        return OfferResource::collection($offers);
    }

    /** POST /api/company/offers — crea un borrador (o lo publica si publish = true). */
    public function store(SaveOfferRequest $request): JsonResponse
    {
        $publish = $request->boolean('publish');
        // Guardar como borrador pide offers.draft; publicar directo, offers.publish.
        if ($denied = $this->denyWithout($request, $publish ? CompanyPermission::OFFERS_PUBLISH : CompanyPermission::OFFERS_DRAFT)) {
            return $denied;
        }
        if ($publish && ($denied = $this->denyIfNotApproved($request))) {
            return $denied;
        }

        $offer = DB::transaction(function () use ($request, $publish) {
            $offer = Offer::create([
                ...$request->offerData(),
                'company_id' => $this->companyId($request),
                'created_by' => $request->user()->id,
                'offer_status_id' => OfferStatus::idOf($publish ? OfferStatus::PUBLISHED : OfferStatus::DRAFT),
                'published_at' => $publish ? now() : null,
            ]);
            $offer->tags()->sync($request->validated('tags'));

            return $offer;
        });

        return (new OfferResource($this->withCounts($offer)))->response()->setStatusCode(201);
    }

    /** GET /api/company/offers/{offer} */
    public function show(Request $request, Offer $offer): OfferResource
    {
        $this->ensureOwnOffer($request, $offer);

        return new OfferResource($this->withCounts($offer));
    }

    /** PUT /api/company/offers/{offer} — edita sin cambiar su estado (salvo publish = true en un borrador). */
    public function update(SaveOfferRequest $request, Offer $offer): OfferResource|JsonResponse
    {
        $this->ensureOwnOffer($request, $offer);

        if ($offer->hasStatus(OfferStatus::SUSPENDED)) {
            return response()->json(['message' => 'Esta oferta fue suspendida por un administrador y no se puede editar.'], 409);
        }

        if ($this->isFinished($offer)) {
            return response()->json(['message' => self::FINISHED_MESSAGE], 409);
        }

        // Un borrador se guarda con offers.draft (o se publica con offers.publish). Una oferta ya
        // publicada o cerrada la ven los estudiantes: solo la edita quien puede publicar.
        $publish = $request->boolean('publish') && $offer->hasStatus(OfferStatus::DRAFT);
        $needed = $offer->hasStatus(OfferStatus::DRAFT) && ! $publish ? CompanyPermission::OFFERS_DRAFT : CompanyPermission::OFFERS_PUBLISH;
        if ($denied = $this->denyWithout($request, $needed)) {
            return $denied;
        }
        if ($publish && ($denied = $this->denyIfNotApproved($request))) {
            return $denied;
        }

        DB::transaction(function () use ($request, $offer, $publish) {
            $offer->update([
                ...$request->offerData(),
                ...($publish ? ['offer_status_id' => OfferStatus::idOf(OfferStatus::PUBLISHED), 'published_at' => now()] : []),
            ]);
            $offer->tags()->sync($request->validated('tags'));
        });

        return new OfferResource($this->withCounts($offer->fresh()));
    }

    /** PATCH /api/company/offers/{offer}/status — action: publish | close | reopen */
    public function updateStatus(Request $request, Offer $offer): OfferResource|JsonResponse
    {
        $this->ensureOwnOffer($request, $offer);
        $action = $request->validate(['action' => ['required', Rule::in(['publish', 'close', 'reopen'])]])['action'];

        // Qué estado necesita cada acción y a cuál pasa.
        [$from, $to] = match ($action) {
            'publish' => [OfferStatus::DRAFT, OfferStatus::PUBLISHED],
            'close' => [OfferStatus::PUBLISHED, OfferStatus::CLOSED],
            'reopen' => [OfferStatus::CLOSED, OfferStatus::PUBLISHED],
        };

        if (! $offer->hasStatus($from)) {
            return response()->json(['message' => 'La oferta no está en un estado que permita esa acción.'], 409);
        }

        if ($to === OfferStatus::PUBLISHED) {
            if ($denied = $this->denyIfNotApproved($request)) {
                return $denied;
            }
            if ($this->isFinished($offer)) {
                return response()->json(['message' => self::FINISHED_MESSAGE], 422);
            }
            if ($offer->application_deadline->lt(today())) {
                return response()->json(['message' => 'La fecha límite para postular ya pasó. Edita la oferta y cambia la fecha antes de publicarla.'], 422);
            }
            // Una oferta llena se cerró sola; para reabrirla hay que agregar cupos.
            if ($offer->remainingSlots() === 0) {
                return response()->json(['message' => 'Todos los cupos ya están ocupados. Edita la oferta y agrega cupos antes de reabrirla.'], 422);
            }
        }

        $offer->update([
            'offer_status_id' => OfferStatus::idOf($to),
            'published_at' => $to === OfferStatus::PUBLISHED ? ($offer->published_at ?? now()) : $offer->published_at,
            'closed_at' => $to === OfferStatus::CLOSED ? now() : null,
        ]);

        return new OfferResource($this->withCounts($offer->fresh()));
    }

    /** DELETE /api/company/offers/{offer} — solo borradores. */
    public function destroy(Request $request, Offer $offer): JsonResponse
    {
        $this->ensureOwnOffer($request, $offer);

        if (! $offer->hasStatus(OfferStatus::DRAFT)) {
            return response()->json(['message' => 'Solo se pueden eliminar borradores. Una oferta publicada se cierra.'], 409);
        }

        $offer->delete();

        return response()->json(null, 204);
    }

    /** Cerrada y con la fecha límite vencida: la convocatoria terminó. */
    private function isFinished(Offer $offer): bool
    {
        return $offer->hasStatus(OfferStatus::CLOSED) && $offer->application_deadline->lt(today());
    }

    private function withCounts(Offer $offer): Offer
    {
        return $offer->load(self::RELATIONS)->loadApplicationCounts();
    }

    private function companyId(Request $request): int
    {
        $member = $request->user()->companyMember;
        abort_unless($member, 403, 'Tu cuenta no pertenece a ninguna empresa.');

        return $member->company_id;
    }

    /** Una oferta de otra empresa responde 404 (como si no existiera). */
    private function ensureOwnOffer(Request $request, Offer $offer): void
    {
        abort_unless($offer->company_id === $this->companyId($request), 404);
    }

    private function denyWithout(Request $request, string $permission): ?JsonResponse
    {
        if ($request->user()->companyMember->hasPermission($permission)) {
            return null;
        }

        return response()->json([
            'message' => $permission === CompanyPermission::OFFERS_PUBLISH
                ? 'Tu rol no puede publicar ni modificar ofertas publicadas. Guárdala como borrador para que alguien con ese permiso la publique.'
                : 'Tu rol no tiene permiso para esta acción.',
        ], 403);
    }

    private function denyIfNotApproved(Request $request): ?JsonResponse
    {
        if ($request->user()->companyMember->company->isApproved()) {
            return null;
        }

        return response()->json([
            'message' => 'Tu empresa todavía no ha sido aprobada por un administrador. Puedes guardar la oferta como borrador.',
        ], 403);
    }
}
