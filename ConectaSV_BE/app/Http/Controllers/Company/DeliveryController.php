<?php

namespace App\Http\Controllers\Company;

use App\Http\Controllers\Controller;
use App\Http\Requests\Student\StoreTaskSubmissionRequest;
use App\Models\Application;
use App\Models\ApplicationState;
use App\Models\ProjectTask;
use App\Models\TaskReport;
use App\Models\TaskSubmission;
use App\Support\DeliveryBook;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Entregas de un estudiante vistas por la empresa (Seguimiento, parte 3).
 *
 * Ver y bajar archivos: tracking.view · Terminar, devolver y finalizar: tracking.validate ·
 * Reportes (subir, quitar y generar PDF): tracking.reports. Los permisos van en la ruta.
 */
class DeliveryController extends Controller
{
    private const DISK = 'local'; // privado

    /** GET /api/company/tracking/applications/{application}/deliveries */
    public function show(Request $request, Application $application): JsonResponse
    {
        $this->authorizeApplication($request, $application);

        return $this->book($application);
    }

    /** PATCH /api/company/submissions/{submission}/accept — "Terminado": suma las horas de la tarea. */
    public function accept(Request $request, TaskSubmission $submission): JsonResponse
    {
        $this->authorizeApplication($request, $submission->application);
        $this->review($request, $submission, TaskSubmission::ACCEPTED);

        return $this->book($submission->application);
    }

    /** PATCH /api/company/submissions/{submission}/return — con comentario; el estudiante sube otra versión. */
    public function giveBack(Request $request, TaskSubmission $submission): JsonResponse
    {
        $this->authorizeApplication($request, $submission->application);
        $data = $request->validate(['comment' => ['required', 'string', 'max:1000']], [
            'comment.required' => 'Explica qué debe corregir el estudiante.',
            'comment.max' => 'El comentario no puede pasar de 1000 caracteres.',
        ]);
        $this->review($request, $submission, TaskSubmission::RETURNED, $data['comment']);

        return $this->book($submission->application);
    }

    /** POST /api/company/tracking/applications/{application}/deliveries/finish — pasa a "Finalizado". */
    public function finish(Request $request, Application $application): JsonResponse
    {
        $this->authorizeApplication($request, $application);
        abort_unless($application->hasState(ApplicationState::SELECTED), 422, 'Este estudiante ya finalizó su servicio social.');
        abort_unless((new DeliveryBook($application, true))->completed(), 422, 'El estudiante todavía no completa las horas del servicio social.');

        $application->update(['application_state_id' => ApplicationState::idOf(ApplicationState::FINISHED)]);

        return $this->book($application->fresh());
    }

    /** GET /api/company/submissions/{submission}/file */
    public function file(Request $request, TaskSubmission $submission): StreamedResponse
    {
        $this->authorizeApplication($request, $submission->application);

        return self::download($submission->file_path, $submission->file_name);
    }

    /** POST /api/company/tracking/applications/{application}/tasks/{task}/report — sube o reemplaza el reporte. */
    public function uploadReport(Request $request, Application $application, ProjectTask $task): JsonResponse
    {
        $this->authorizeTask($request, $application, $task);
        $types = StoreTaskSubmissionRequest::EXTENSIONS;
        $request->validate(['file' => ['required', 'file', "extensions:{$types}", "mimes:{$types}", 'max:10240']], [
            'file.required' => 'Elige el archivo del reporte.',
            'file.uploaded' => 'No se pudo subir el archivo (máximo 10 MB).',
            'file.max' => 'El archivo no puede pasar de 10 MB.',
            'file.*' => 'Usa PDF, imagen, Word, Excel, PowerPoint o ZIP.',
        ]);

        $submissions = $task->submissions()->where('application_id', $application->id)->get();
        abort_unless(DeliveryBook::status($submissions) === TaskSubmission::ACCEPTED, 422, 'El reporte se sube cuando la tarea está terminada.');

        $file = $request->file('file');
        $report = TaskReport::firstOrNew(['project_task_id' => $task->id, 'application_id' => $application->id]);
        $oldPath = $report->file_path;
        $report->fill([
            'uploaded_by' => $request->user()->id,
            'file_path' => $file->store('task-reports', self::DISK),
            'file_name' => mb_substr($file->getClientOriginalName(), 0, 255),
        ])->save();

        // El anterior se borra después de guardar: si algo falla, no se pierde.
        if ($oldPath) {
            Storage::disk(self::DISK)->delete($oldPath);
        }

        return $this->book($application);
    }

    /** DELETE .../tasks/{task}/report */
    public function deleteReport(Request $request, Application $application, ProjectTask $task): JsonResponse
    {
        $this->authorizeTask($request, $application, $task);
        $report = $task->reports()->where('application_id', $application->id)->firstOrFail();
        $report->delete();
        Storage::disk(self::DISK)->delete($report->file_path);

        return $this->book($application);
    }

    /** GET .../tasks/{task}/report — el archivo que subió la empresa. */
    public function reportFile(Request $request, Application $application, ProjectTask $task): StreamedResponse
    {
        $this->authorizeTask($request, $application, $task);
        $report = $task->reports()->where('application_id', $application->id)->firstOrFail();

        return self::download($report->file_path, $report->file_name);
    }

    /** GET .../tasks/{task}/report/pdf — el que genera la plataforma. */
    public function reportPdf(Request $request, Application $application, ProjectTask $task): Response
    {
        $this->authorizeTask($request, $application, $task);

        return (new DeliveryBook($application, true))->report($task);
    }

    // ── Ayudantes ────────────────────────────────────────────────

    public static function download(?string $path, ?string $name): StreamedResponse
    {
        abort_unless($path && Storage::disk(self::DISK)->exists($path), 404);

        return Storage::disk(self::DISK)->download($path, $name);
    }

    private function book(Application $application): JsonResponse
    {
        return response()->json(['data' => (new DeliveryBook($application, true))->toArray()]);
    }

    /** El where del estado evita que dos miembros revisen la misma entrega a la vez. */
    private function review(Request $request, TaskSubmission $submission, string $status, ?string $comment = null): void
    {
        $changed = TaskSubmission::whereKey($submission->id)
            ->where('status', TaskSubmission::SUBMITTED)
            ->update([
                'status' => $status,
                'return_comment' => $comment,
                'reviewed_by' => $request->user()->id,
                'reviewed_at' => now(),
            ]);
        abort_if($changed === 0, 422, 'Esta entrega ya fue revisada.');
    }

    private function authorizeApplication(Request $request, Application $application): void
    {
        $member = $request->user()->companyMember;
        abort_unless($member, 403, 'Tu cuenta no pertenece a ninguna empresa.');
        abort_unless($application->offer->company_id === $member->company_id && DeliveryBook::supports($application), 404);
    }

    private function authorizeTask(Request $request, Application $application, ProjectTask $task): void
    {
        $this->authorizeApplication($request, $application);
        abort_unless($task->offer_id === $application->offer_id, 404);
    }
}
