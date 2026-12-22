<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Company\DeliveryController as CompanyDeliveryController;
use App\Http\Controllers\Controller;
use App\Http\Requests\Student\StoreTaskSubmissionRequest;
use App\Models\Application;
use App\Models\ProjectTask;
use App\Models\StudentProfile;
use App\Models\TaskSubmission;
use App\Support\DeliveryBook;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Entregables del estudiante (Seguimiento, parte 3). Puede entregar en cualquier fecha: después de
 * la fecha fin queda marcada como tardía. Mientras una entrega está en revisión, o la tarea está
 * terminada, no se sube otra; si la devuelven, sube una versión nueva.
 */
class DeliveryController extends Controller
{
    private const DISK = 'local';

    /** GET /api/student/tracking/{application}/deliveries */
    public function show(Request $request, Application $application): JsonResponse
    {
        $this->authorizeApplication($request, $application);

        return $this->book($application);
    }

    /** POST /api/student/tracking/{application}/tasks/{task}/submissions */
    public function store(StoreTaskSubmissionRequest $request, Application $application, ProjectTask $task): JsonResponse
    {
        $this->authorizeTask($request, $application, $task);
        abort_unless(DeliveryBook::open($application), 422, 'Este servicio social ya finalizó: no se reciben más entregas.');

        $data = $request->validated();
        $file = $request->file('file');
        $path = $file?->store('task-submissions', self::DISK);

        try {
            DB::transaction(function () use ($application, $task, $data, $file, $path) {
                // Con la tarea bloqueada: ni dos entregas a la vez, ni borrarla o cambiar sus horas mientras tanto.
                ProjectTask::whereKey($task->id)->lockForUpdate()->firstOrFail();
                $last = $task->submissions()->where('application_id', $application->id)->orderByDesc('version')->first();
                abort_if($last?->status === TaskSubmission::SUBMITTED, 422, 'Ya enviaste esta tarea: espera la respuesta de la empresa.');
                abort_if($last?->status === TaskSubmission::ACCEPTED, 422, 'Esta tarea ya está terminada.');

                $task->submissions()->create([
                    'application_id' => $application->id,
                    'version' => ($last?->version ?? 0) + 1,
                    'file_path' => $path ?: null,
                    'file_name' => $file ? mb_substr($file->getClientOriginalName(), 0, 255) : null,
                    'link' => $data['link'] ?? null,
                    'comment' => $data['comment'] ?? null,
                    'status' => TaskSubmission::SUBMITTED,
                ]);
            });
        } catch (\Throwable $e) {
            if ($path) {
                Storage::disk(self::DISK)->delete($path); // la entrega no se guardó: no dejar el archivo suelto
            }
            throw $e;
        }

        return $this->book($application)->setStatusCode(201);
    }

    /** GET /api/student/submissions/{submission}/file */
    public function file(Request $request, TaskSubmission $submission): StreamedResponse
    {
        $this->authorizeApplication($request, $submission->application);

        return CompanyDeliveryController::download($submission->file_path, $submission->file_name);
    }

    /** GET /api/student/tracking/{application}/tasks/{task}/report — el que subió la empresa. */
    public function reportFile(Request $request, Application $application, ProjectTask $task): StreamedResponse
    {
        $this->authorizeTask($request, $application, $task);
        $report = $task->reports()->where('application_id', $application->id)->firstOrFail();

        return CompanyDeliveryController::download($report->file_path, $report->file_name);
    }

    /** GET .../tasks/{task}/report/pdf — generado por la plataforma. */
    public function reportPdf(Request $request, Application $application, ProjectTask $task): Response
    {
        $this->authorizeTask($request, $application, $task);

        return (new DeliveryBook($application, false))->report($task);
    }

    // ── Ayudantes ────────────────────────────────────────────────

    private function book(Application $application): JsonResponse
    {
        return response()->json(['data' => (new DeliveryBook($application, false))->toArray()]);
    }

    private function authorizeApplication(Request $request, Application $application): void
    {
        $profile = $request->user()->studentProfile;
        abort_unless($profile instanceof StudentProfile, 403, 'Completa tu perfil de estudiante.');
        abort_unless($application->student_profile_id === $profile->id && DeliveryBook::supports($application), 404);
    }

    private function authorizeTask(Request $request, Application $application, ProjectTask $task): void
    {
        $this->authorizeApplication($request, $application);
        abort_unless($task->offer_id === $application->offer_id, 404);
    }
}
