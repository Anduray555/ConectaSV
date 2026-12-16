<?php

namespace App\Http\Controllers\Company;

use App\Http\Controllers\Controller;
use App\Http\Requests\Company\SaveCandidateNoteRequest;
use App\Models\Application;
use App\Models\CandidateNote;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/**
 * Apuntes de los entrevistadores (pestaña Entrevistas; auth:sanctum + role:company + company.can).
 *
 * Reglas (2026-12-15):
 *   - Son del estudiante dentro de la empresa: si postula a dos ofertas, se ven en ambas.
 *   - Solo se escriben sobre candidatos que ya tienen alguna entrevista.
 *   - Cada quien edita y borra solo los suyos; el owner puede borrar cualquiera.
 *   - El estudiante nunca los ve.
 */
class CandidateNoteController extends Controller
{
    /** GET /api/company/interviews/applications/{application}/notes — los más recientes primero. */
    public function index(Request $request, Application $application): JsonResponse
    {
        $companyId = $this->ensureInInterviews($request, $application);

        $notes = CandidateNote::query()
            ->where('company_id', $companyId)
            ->where('student_profile_id', $application->student_profile_id)
            ->with(['author', 'application.offer:id,title'])
            ->latest()
            ->orderByDesc('id')
            ->get();

        return response()->json(['data' => $notes->map(fn ($n) => $this->toArray($n, $request))]);
    }

    /** POST /api/company/interviews/applications/{application}/notes */
    public function store(SaveCandidateNoteRequest $request, Application $application): JsonResponse
    {
        $companyId = $this->ensureInInterviews($request, $application);

        $note = CandidateNote::create([
            ...$request->validated(),
            'company_id' => $companyId,
            'student_profile_id' => $application->student_profile_id,
            'application_id' => $application->id,
            'author_id' => $request->user()->id,
        ]);

        return response()->json(['data' => $this->toArray($note->load(['author', 'application.offer:id,title']), $request)], 201);
    }

    /** PUT /api/company/notes/{note} — solo su autor. */
    public function update(SaveCandidateNoteRequest $request, CandidateNote $note): JsonResponse
    {
        $this->ensureOwn($request, $note);
        abort_unless($note->author_id === $request->user()->id, 403, 'Solo puedes editar tus propios apuntes.');

        $note->update($request->validated());

        return response()->json(['data' => $this->toArray($note->load(['author', 'application.offer:id,title']), $request)]);
    }

    /** DELETE /api/company/notes/{note} — su autor, o el owner. */
    public function destroy(Request $request, CandidateNote $note): Response
    {
        $this->ensureOwn($request, $note);
        abort_unless($this->canDelete($request, $note), 403, 'Solo puedes borrar tus propios apuntes.');

        $note->delete();

        return response()->noContent();
    }

    private function toArray(CandidateNote $note, Request $request): array
    {
        $author = $note->author;

        return [
            'id' => $note->id,
            'body' => $note->body,
            'rating' => $note->rating,
            'author' => $author ? trim("{$author->first_name} {$author->first_surname}") : 'Exmiembro del equipo',
            'offer' => $note->application?->offer?->only(['id', 'title']),
            'created_at' => $note->created_at->toIso8601String(),
            'updated_at' => $note->updated_at->toIso8601String(),
            // Para mostrar u ocultar los botones; la API lo vuelve a revisar al editar o borrar.
            'mine' => $note->author_id === $request->user()->id,
            'can_delete' => $this->canDelete($request, $note),
        ];
    }

    private function canDelete(Request $request, CandidateNote $note): bool
    {
        return $note->author_id === $request->user()->id || $request->user()->companyMember->isOwner();
    }

    private function companyId(Request $request): int
    {
        $member = $request->user()->companyMember;
        abort_unless($member, 403, 'Tu cuenta no pertenece a ninguna empresa.');

        return $member->company_id;
    }

    private function ensureInInterviews(Request $request, Application $application): int
    {
        $companyId = $this->companyId($request);
        abort_unless($application->offer()->value('company_id') === $companyId, 404);
        abort_unless($application->interviews()->exists(), 404, 'Este candidato todavía no tiene entrevistas.');

        return $companyId;
    }

    /** Un apunte de otra empresa responde 404 (como si no existiera). */
    private function ensureOwn(Request $request, CandidateNote $note): void
    {
        abort_unless($note->company_id === $this->companyId($request), 404);
    }
}
