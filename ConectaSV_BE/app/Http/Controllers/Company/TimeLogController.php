<?php

namespace App\Http\Controllers\Company;

use App\Http\Controllers\Controller;
use App\Http\Resources\TimeLogResource;
use App\Models\Application;
use App\Models\ApplicationState;
use App\Models\TimeLog;
use App\Support\TimeLogBook;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Bitácora vista por la empresa (Seguimiento, parte 2; DECISIONES.md › Seguimiento).
 *
 * Ver: tracking.view · Validar, devolver y finalizar: tracking.validate · Reporte PDF:
 * tracking.reports (los permisos van en la ruta). Valida cualquier miembro con el permiso, en
 * cualquier proyecto de la empresa: no hay responsable asignado.
 */
class TimeLogController extends Controller
{
    /** GET /api/company/tracking/applications/{application} — bitácora de un estudiante. */
    public function show(Request $request, Application $application): JsonResponse
    {
        $this->authorizeApplication($request, $application);

        return $this->book($request, $application);
    }

    /** PATCH /api/company/time-logs/{timeLog}/validate */
    public function validateLog(Request $request, TimeLog $timeLog): TimeLogResource
    {
        $this->authorizeApplication($request, $timeLog->application);
        $this->ensureSubmitted($timeLog);

        $timeLog->update([
            'status' => TimeLog::VALIDATED,
            'return_comment' => null,
            'reviewed_by' => $request->user()->id,
            'reviewed_at' => now(),
        ]);

        return new TimeLogResource($timeLog->fresh('reviewer'));
    }

    /** PATCH /api/company/time-logs/{timeLog}/return — devolver con comentario para que lo corrija. */
    public function returnLog(Request $request, TimeLog $timeLog): TimeLogResource
    {
        $this->authorizeApplication($request, $timeLog->application);
        $this->ensureSubmitted($timeLog);

        $comment = trim((string) $request->input('comment'));
        if ($comment === '') {
            throw ValidationException::withMessages(['comment' => 'Explica qué debe corregir el estudiante.']);
        }
        if (mb_strlen($comment) > 1000) {
            throw ValidationException::withMessages(['comment' => 'El comentario no puede pasar de 1000 caracteres.']);
        }

        $timeLog->update([
            'status' => TimeLog::RETURNED,
            'return_comment' => $comment,
            'reviewed_by' => $request->user()->id,
            'reviewed_at' => now(),
        ]);

        return new TimeLogResource($timeLog->fresh('reviewer'));
    }

    /** POST /api/company/tracking/applications/{application}/months/{month}/validate — todo lo enviado del mes. */
    public function validateMonth(Request $request, Application $application, string $month): JsonResponse
    {
        $this->authorizeApplication($request, $application);
        abort_unless(TimeLogBook::validMonth($month), 404);

        $validated = $application->timeLogs()
            ->inMonth($month)
            ->where('status', TimeLog::SUBMITTED)
            ->update([
                'status' => TimeLog::VALIDATED,
                'reviewed_by' => $request->user()->id,
                'reviewed_at' => now(),
                'updated_at' => now(),
            ]);

        abort_if($validated === 0, 422, 'No hay registros por validar en ese mes.');

        return $this->book($request, $application);
    }

    /**
     * POST /api/company/tracking/applications/{application}/finish — pasa a "Finalizado" cuando las
     * horas validadas llegan al total de la oferta. Ya no registra más horas.
     */
    public function finish(Request $request, Application $application): JsonResponse
    {
        $this->authorizeApplication($request, $application);
        abort_unless($application->hasState(ApplicationState::SELECTED), 422, 'Este estudiante ya finalizó su servicio social.');

        $summary = (new TimeLogBook($application, true))->summary();
        abort_unless($summary['completed'], 422, 'El estudiante todavía no completa las horas del servicio social.');

        $application->update(['application_state_id' => ApplicationState::idOf(ApplicationState::FINISHED)]);

        return $this->book($request, $application->fresh());
    }

    /** GET /api/company/tracking/applications/{application}/months/{month}/report */
    public function report(Request $request, Application $application, string $month): Response
    {
        $this->authorizeApplication($request, $application);

        return (new TimeLogBook($application, true))->report($month);
    }

    /** GET /api/company/time-logs/{timeLog}/evidence */
    public function evidence(Request $request, TimeLog $timeLog): StreamedResponse
    {
        $this->authorizeApplication($request, $timeLog->application);
        abort_if($timeLog->status === TimeLog::DRAFT, 404);
        abort_unless($timeLog->evidence_path && Storage::disk('local')->exists($timeLog->evidence_path), 404);

        return Storage::disk('local')->download($timeLog->evidence_path, $timeLog->evidence_name);
    }

    // ── Ayudantes ────────────────────────────────────────────────

    private function book(Request $request, Application $application): JsonResponse
    {
        return response()->json(['data' => (new TimeLogBook($application, true))->toArray($request)]);
    }

    /** Postulación de una oferta de la empresa, seleccionada o finalizada, en un SS con bitácora. */
    private function authorizeApplication(Request $request, Application $application): void
    {
        $member = $request->user()->companyMember;
        abort_unless($member, 403, 'Tu cuenta no pertenece a ninguna empresa.');
        abort_unless($application->offer->company_id === $member->company_id && TimeLogBook::supports($application), 404);
    }

    private function ensureSubmitted(TimeLog $timeLog): void
    {
        abort_unless($timeLog->status === TimeLog::SUBMITTED, 422, match ($timeLog->status) {
            TimeLog::VALIDATED => 'Este registro ya está validado.',
            TimeLog::RETURNED => 'Este registro ya fue devuelto al estudiante.',
            default => 'Este registro todavía no se ha enviado a validar.',
        });
    }
}
