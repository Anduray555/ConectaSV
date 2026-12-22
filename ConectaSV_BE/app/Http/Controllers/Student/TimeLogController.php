<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Http\Requests\Student\SaveTimeLogRequest;
use App\Http\Resources\TimeLogResource;
use App\Models\Application;
use App\Models\StudentProfile;
use App\Models\TimeLog;
use App\Support\TimeLogBook;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Bitácora del estudiante (Seguimiento, parte 2; DECISIONES.md › Seguimiento).
 *
 * Registra actividades mientras está "Seleccionado" en un servicio social con bitácora. Los
 * registros nacen como borrador; los envía a validar uno a uno o el mes completo. Puede editar los
 * borradores y corregir los devueltos; uno enviado o validado ya no lo toca. Solo hay un registro
 * por fecha en cada servicio social.
 */
class TimeLogController extends Controller
{
    private const DISK = 'local'; // privado: la evidencia solo se baja por la API

    /** GET /api/student/tracking/{application} — su bitácora completa. */
    public function show(Request $request, Application $application): JsonResponse
    {
        $this->authorizeApplication($request, $application);

        return response()->json(['data' => (new TimeLogBook($application, false))->toArray($request)]);
    }

    /** POST /api/student/tracking/{application}/time-logs */
    public function store(SaveTimeLogRequest $request, Application $application): JsonResponse
    {
        $this->authorizeApplication($request, $application);
        $this->ensureOpen($application);

        $data = $request->validated();
        $this->checkDateAndHours($application, $data['work_date'], (float) $data['hours']);

        $evidence = $this->storeEvidence($request);
        $log = $this->saveOnFreeDate($data['work_date'], $evidence, fn () => $application->timeLogs()->create([
            'work_date' => $data['work_date'],
            'hours' => $data['hours'],
            'activity' => $data['activity'],
            'evidence_link' => $data['evidence_link'] ?? null,
            'status' => TimeLog::DRAFT,
            ...$evidence,
        ]));

        return (new TimeLogResource($log))->response()->setStatusCode(201);
    }

    /**
     * POST /api/student/time-logs/{timeLog} — editar (POST y no PUT: PHP solo lee archivos de
     * multipart en POST). Un devuelto sigue devuelto (con su comentario) hasta que lo reenvíe.
     */
    public function update(SaveTimeLogRequest $request, TimeLog $timeLog): TimeLogResource
    {
        $application = $this->authorizeLog($request, $timeLog);
        $this->ensureOpen($application);
        $this->ensureEditable($timeLog);

        $data = $request->validated();
        $this->checkDateAndHours($application, $data['work_date'], (float) $data['hours'], $timeLog->id);

        $changes = [
            'work_date' => $data['work_date'],
            'hours' => $data['hours'],
            'activity' => $data['activity'],
            'evidence_link' => $data['evidence_link'] ?? null,
        ];

        $oldPath = $timeLog->evidence_path;
        $evidence = $this->storeEvidence($request);
        if ($evidence) {
            $changes += $evidence;
        } elseif ($request->boolean('remove_evidence')) {
            $changes += ['evidence_path' => null, 'evidence_name' => null];
        }

        $this->saveOnFreeDate($data['work_date'], $evidence, fn () => $timeLog->update($changes));

        // El archivo anterior se borra después de guardar: si algo falla, no se pierde.
        if ($oldPath && $oldPath !== $timeLog->evidence_path) {
            Storage::disk(self::DISK)->delete($oldPath);
        }

        return new TimeLogResource($timeLog->fresh('reviewer'));
    }

    /** DELETE /api/student/time-logs/{timeLog} */
    public function destroy(Request $request, TimeLog $timeLog): Response
    {
        $application = $this->authorizeLog($request, $timeLog);
        $this->ensureOpen($application);
        $this->ensureEditable($timeLog);

        $path = $timeLog->evidence_path;
        $timeLog->delete();
        if ($path) {
            Storage::disk(self::DISK)->delete($path);
        }

        return response()->noContent();
    }

    /** POST /api/student/time-logs/{timeLog}/submit — envía un solo registro a validar. */
    public function submit(Request $request, TimeLog $timeLog): JsonResponse
    {
        $application = $this->authorizeLog($request, $timeLog);
        $this->ensureOpen($application);
        $this->ensureEditable($timeLog);

        $timeLog->update(['status' => TimeLog::SUBMITTED, 'submitted_at' => now(), 'return_comment' => null]);

        return response()->json(['data' => (new TimeLogBook($application, false))->toArray($request)]);
    }

    /** POST /api/student/tracking/{application}/months/{month}/submit — envía el mes a validar. */
    public function submitMonth(Request $request, Application $application, string $month): JsonResponse
    {
        $this->authorizeApplication($request, $application);
        $this->ensureOpen($application);
        abort_unless(TimeLogBook::validMonth($month), 404);

        $sent = $application->timeLogs()
            ->inMonth($month)
            ->whereIn('status', TimeLog::EDITABLE)
            ->update(['status' => TimeLog::SUBMITTED, 'submitted_at' => now(), 'return_comment' => null, 'updated_at' => now()]);

        abort_if($sent === 0, 422, 'No hay registros por enviar en ese mes.');

        return response()->json(['data' => (new TimeLogBook($application, false))->toArray($request)]);
    }

    /** GET /api/student/tracking/{application}/months/{month}/report — PDF del mes validado. */
    public function report(Request $request, Application $application, string $month): Response
    {
        $this->authorizeApplication($request, $application);

        return (new TimeLogBook($application, false))->report($month);
    }

    /** GET /api/student/time-logs/{timeLog}/evidence */
    public function evidence(Request $request, TimeLog $timeLog): StreamedResponse
    {
        $this->authorizeLog($request, $timeLog);
        abort_unless($timeLog->evidence_path && Storage::disk(self::DISK)->exists($timeLog->evidence_path), 404);

        return Storage::disk(self::DISK)->download($timeLog->evidence_path, $timeLog->evidence_name);
    }

    // ── Ayudantes ────────────────────────────────────────────────

    /** Su propia postulación, en un servicio social con bitácora (si no, 404). */
    private function authorizeApplication(Request $request, Application $application): void
    {
        $profile = $request->user()->studentProfile;
        abort_unless($profile instanceof StudentProfile, 403, 'Completa tu perfil de estudiante.');
        abort_unless($application->student_profile_id === $profile->id && TimeLogBook::supports($application), 404);
    }

    private function authorizeLog(Request $request, TimeLog $timeLog): Application
    {
        $this->authorizeApplication($request, $timeLog->application);

        return $timeLog->application;
    }

    private function ensureOpen(Application $application): void
    {
        abort_unless(TimeLogBook::open($application), 422, 'Este servicio social ya finalizó: no se registran más horas.');
    }

    private function ensureEditable(TimeLog $timeLog): void
    {
        abort_unless($timeLog->isEditable(), 422, $timeLog->status === TimeLog::VALIDATED
            ? 'Este registro ya fue validado y no se puede cambiar.'
            : 'Este registro está enviado a validar: espera la respuesta de la empresa.');
    }

    /**
     * Fecha dentro del período del servicio (inicio y fin que fijó la empresa en la oferta) y sin
     * otro registro ese día en el mismo servicio. Tope de 12 h por día sumando sus registros de
     * otros servicios sociales.
     * De momento no se limita a hoy: así se puede probar con fechas futuras del período.
     */
    private function checkDateAndHours(Application $application, string $date, float $hours, ?int $exceptId = null): void
    {
        $start = $application->offer->start_date;
        if ($start && $date < $start->toDateString()) {
            throw ValidationException::withMessages([
                'work_date' => "La fecha no puede ser anterior al inicio del servicio social ({$start->format('d/m/Y')}).",
            ]);
        }

        $end = $application->offer->end_date;
        if ($end && $date > $end->toDateString()) {
            throw ValidationException::withMessages([
                'work_date' => "La fecha no puede ser posterior al fin del servicio social ({$end->format('d/m/Y')}).",
            ]);
        }

        $taken = $application->timeLogs()
            ->whereDate('work_date', $date)
            ->when($exceptId, fn ($q) => $q->whereKeyNot($exceptId))
            ->exists();
        if ($taken) {
            throw self::dateTaken($date);
        }

        $dayTotal = (float) TimeLog::query()
            ->whereHas('application', fn ($q) => $q->where('student_profile_id', $application->student_profile_id))
            ->whereDate('work_date', $date)
            ->when($exceptId, fn ($q) => $q->whereKeyNot($exceptId))
            ->sum('hours');

        if ($dayTotal + $hours > TimeLog::MAX_HOURS_PER_DAY) {
            $left = max(0, TimeLog::MAX_HOURS_PER_DAY - $dayTotal);
            throw ValidationException::withMessages([
                'hours' => 'Ese día ya tienes '.self::hoursText($dayTotal).' registradas: el máximo es '
                    .TimeLog::MAX_HOURS_PER_DAY.' h por día'.($left > 0 ? ' (te quedan '.self::hoursText($left).').' : '.'),
            ]);
        }
    }

    private static function dateTaken(string $date): ValidationException
    {
        return ValidationException::withMessages([
            'work_date' => 'Ya tienes un registro con fecha '.Carbon::parse($date)->format('d/m/Y').': elige otro día.',
        ]);
    }

    /**
     * Guarda el registro. Si otra petición ocupó la fecha después de revisarla (doble clic, dos
     * pestañas), el índice único la rechaza: se borra la evidencia recién subida y se avisa igual.
     */
    private function saveOnFreeDate(string $date, array $evidence, callable $save): mixed
    {
        try {
            return $save();
        } catch (UniqueConstraintViolationException) {
            if ($evidence) {
                Storage::disk(self::DISK)->delete($evidence['evidence_path']);
            }
            throw self::dateTaken($date);
        }
    }

    private static function hoursText(float $hours): string
    {
        return rtrim(rtrim(number_format($hours, 1, '.', ''), '0'), '.').' h';
    }

    /** Guarda la evidencia nueva (si viene) con un nombre aleatorio; conserva el nombre original para mostrarlo. */
    private function storeEvidence(Request $request): array
    {
        if (! $request->hasFile('evidence')) {
            return [];
        }

        $file = $request->file('evidence');

        return [
            'evidence_path' => $file->store('time-logs', self::DISK),
            'evidence_name' => mb_substr($file->getClientOriginalName(), 0, 255),
        ];
    }
}
