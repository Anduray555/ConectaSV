<?php

namespace App\Support;

use App\Models\Application;
use App\Models\ApplicationState;
use App\Models\Offer;
use App\Models\ProjectTask;
use App\Models\TaskReport;
use App\Models\TaskSubmission;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Response;
use Illuminate\Support\Collection;

/**
 * Los entregables de un estudiante en un servicio social, compartidos por su vista y la de la
 * empresa (Seguimiento, parte 3). Las horas de una tarea suman solo cuando está Terminada.
 */
class DeliveryBook
{
    /** Sin entregas todavía. Los demás estados son los de TaskSubmission. */
    public const PENDING = 'pending';

    public function __construct(private Application $application, private bool $forCompany) {}

    /** Postulación seleccionada/finalizada en una oferta de servicio social con entregables. */
    public static function supports(Application $application): bool
    {
        $offer = $application->offer;

        return $offer->isSocialService()
            && $offer->tracking_type === Offer::TRACKING_DELIVERABLES
            && in_array($application->state->name, Application::PLACED, true);
    }

    /** Todavía entrega: está seleccionado (no finalizado). */
    public static function open(Application $application): bool
    {
        return self::supports($application) && $application->hasState(ApplicationState::SELECTED);
    }

    public function toArray(): array
    {
        $tasks = $this->tasks();
        $open = self::open($this->application);

        return [
            ...TrackingHeader::for($this->application),
            'summary' => self::summary($tasks, (float) $this->application->offer->total_hours),
            'tasks' => $tasks->map(fn (ProjectTask $t) => $this->task($t, $open))->values()->all(),
        ];
    }

    /** ¿Las tareas terminadas llegan al total de horas de la oferta? */
    public function completed(): bool
    {
        return self::summary($this->tasks(), (float) $this->application->offer->total_hours)['completed'];
    }

    /**
     * Horas por estado. Mismas claves que el resumen de la bitácora (la pantalla usa el mismo
     * componente) más assigned_hours: lo que suman las tareas creadas.
     */
    public static function summary(Collection $tasks, float $total): array
    {
        $sum = fn (string $status) => (float) $tasks->filter(fn ($t) => self::status($t->submissions) === $status)->sum('hours');
        $validated = $sum(TaskSubmission::ACCEPTED);

        return [
            'total_hours' => $total,
            'assigned_hours' => (float) $tasks->sum('hours'),
            'validated_hours' => $validated,
            'submitted_hours' => $sum(TaskSubmission::SUBMITTED),
            'returned_hours' => $sum(TaskSubmission::RETURNED),
            'remaining_hours' => max(0, $total - $validated),
            'completed' => $total > 0 && $validated >= $total,
        ];
    }

    /** Estado de una tarea para un estudiante, según sus entregas: manda la última versión. */
    public static function status(Collection $submissions): string
    {
        return $submissions->sortBy('version')->last()?->status ?? self::PENDING;
    }

    /**
     * Atrasada: pasó la fecha fin y falta que el estudiante entregue (o corrija). Si ya entregó y
     * está en revisión, el atraso no es suyo.
     */
    public static function overdue(ProjectTask $task, string $status): bool
    {
        return in_array($status, [self::PENDING, TaskSubmission::RETURNED], true)
            && now(TaskSubmission::TIMEZONE)->toDateString() > $task->end_date->toDateString();
    }

    /** Tareas del proyecto solo con las entregas y el reporte de este estudiante. */
    private function tasks(): Collection
    {
        $mine = fn ($q) => $q->where('application_id', $this->application->id);

        return $this->application->offer->tasks()
            ->with([
                'submissions' => fn ($q) => $mine($q)->with('reviewer')->orderByDesc('version'),
                'reports' => $mine,
            ])
            ->get();
    }

    private function task(ProjectTask $t, bool $open): array
    {
        $status = self::status($t->submissions);
        /** @var TaskReport|null $report */
        $report = $t->reports->first();

        return [
            'id' => $t->id,
            'name' => $t->name,
            'description' => $t->description,
            'start_date' => $t->start_date->toDateString(),
            'end_date' => $t->end_date->toDateString(),
            'hours' => $t->hours,
            'status' => $status,
            'overdue' => $open && self::overdue($t, $status),
            'can_submit' => ! $this->forCompany && $open && in_array($status, [self::PENDING, TaskSubmission::RETURNED], true),
            // El PDF y el reporte subido son de tareas terminadas.
            'report_ready' => $status === TaskSubmission::ACCEPTED,
            'report' => $report ? ['name' => $report->file_name, 'uploaded_at' => $report->updated_at?->toIso8601String()] : null,
            // De la más reciente a la más antigua.
            'submissions' => $t->submissions->map(fn (TaskSubmission $s) => [
                'id' => $s->id,
                'version' => $s->version,
                'status' => $s->status,
                'late' => $s->isLate($t),
                'comment' => $s->comment,
                'has_file' => $s->file_path !== null,
                'file_name' => $s->file_name,
                'link' => $s->link,
                'return_comment' => $s->return_comment,
                'created_at' => $s->created_at?->toIso8601String(),
                'reviewed_at' => $s->reviewed_at?->toIso8601String(),
                'reviewer' => $s->reviewer?->fullName(),
            ])->values()->all(),
        ];
    }

    /** Reporte en PDF de una tarea terminada. */
    public function report(ProjectTask $task): Response
    {
        $app = $this->application->loadMissing([
            'offer.company', 'studentProfile.user', 'studentProfile.university', 'studentProfile.career',
        ]);
        abort_unless($task->offer_id === $app->offer_id, 404);

        $submissions = $task->submissions()->where('application_id', $app->id)->with('reviewer')->orderBy('version')->get();
        abort_unless(self::status($submissions) === TaskSubmission::ACCEPTED, 422, 'El reporte se genera cuando la tarea está terminada.');

        $pdf = Pdf::loadView('pdf.task-report', [
            'student' => $app->studentProfile,
            'offer' => $app->offer,
            'task' => $task,
            'submissions' => $submissions,
            'accepted' => $submissions->last(),
            'accumulated' => self::summary($this->tasks(), (float) $app->offer->total_hours)['validated_hours'],
            'timezone' => TaskSubmission::TIMEZONE,
            'generatedAt' => now(TaskSubmission::TIMEZONE)->locale('es')->translatedFormat('j \d\e F \d\e Y'),
        ])->setPaper('letter');

        return $pdf->download("entregable-{$task->id}-{$app->studentProfile->student_code}.pdf");
    }
}
