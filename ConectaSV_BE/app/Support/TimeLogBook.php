<?php

namespace App\Support;

use App\Http\Resources\TimeLogResource;
use App\Models\Application;
use App\Models\ApplicationState;
use App\Models\Offer;
use App\Models\TimeLog;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

/**
 * La bitácora de un estudiante en un servicio social, compartida por la vista del estudiante y la
 * de la empresa (DECISIONES.md › Seguimiento). Arma el resumen de horas, los meses con sus
 * registros y el reporte mensual en PDF.
 *
 * Solo cuentan para el avance las horas validadas: las enviadas se muestran aparte como
 * "por validar" (decisión del 2026-12-21).
 */
class TimeLogBook
{
    public function __construct(private Application $application, private bool $forCompany) {}

    /** Postulación seleccionada/finalizada en una oferta de servicio social con bitácora. */
    public static function supports(Application $application): bool
    {
        $offer = $application->offer;

        return $offer->isSocialService()
            && $offer->tracking_type === Offer::TRACKING_TIME_LOG
            && in_array($application->state->name, Application::PLACED, true);
    }

    /** El estudiante todavía registra horas: está seleccionado (no finalizado). */
    public static function open(Application $application): bool
    {
        return self::supports($application) && $application->hasState(ApplicationState::SELECTED);
    }

    /** Respuesta completa: postulación, estudiante, oferta, resumen y meses con sus registros. */
    public function toArray(Request $request): array
    {
        $app = $this->application;
        $logs = $this->logs();
        $open = self::open($app);

        return [
            ...TrackingHeader::for($app),
            'summary' => $this->summary($logs),
            // Rango permitido para la fecha de un registro nuevo (lo valida también el backend).
            'can_log' => ! $this->forCompany && $open,
            'min_date' => $app->offer->start_date?->toDateString(),
            'max_date' => $app->offer->end_date?->toDateString(),
            'months' => $this->months($logs, $open, $request),
        ];
    }

    /** Horas por estado, lo que falta y si ya completó (para ofrecer "Finalizar"). */
    public function summary(?Collection $logs = null): array
    {
        $logs ??= $this->logs();
        $sum = fn (string $status) => (float) $logs->where('status', $status)->sum('hours');
        $total = (float) $this->application->offer->total_hours;
        $validated = $sum(TimeLog::VALIDATED);

        return [
            'total_hours' => $total,
            'validated_hours' => $validated,
            'submitted_hours' => $sum(TimeLog::SUBMITTED),
            'returned_hours' => $sum(TimeLog::RETURNED),
            // La empresa no ve los borradores.
            'draft_hours' => $this->forCompany ? null : $sum(TimeLog::DRAFT),
            'remaining_hours' => max(0, $total - $validated),
            'completed' => $total > 0 && $validated >= $total,
        ];
    }

    /** Los meses, del más reciente al más antiguo, con sus registros (más recientes primero). */
    private function months(Collection $logs, bool $open, Request $request): array
    {
        return $logs->groupBy(fn (TimeLog $l) => $l->month())
            ->sortKeysDesc()
            ->map(function (Collection $monthLogs, string $month) use ($open, $request) {
                $count = fn (string $status) => $monthLogs->where('status', $status)->count();
                $editable = $monthLogs->filter->isEditable()->count();

                return [
                    'month' => $month,
                    'label' => self::monthLabel($month),
                    'hours' => (float) $monthLogs->sum('hours'),
                    'validated_hours' => (float) $monthLogs->where('status', TimeLog::VALIDATED)->sum('hours'),
                    'counts' => collect(TimeLog::STATUSES)->mapWithKeys(fn ($s) => [$s => $count($s)])->all(),
                    // Estudiante: envía los borradores y devueltos del mes.
                    'can_submit' => ! $this->forCompany && $open && $editable > 0,
                    // Empresa: valida todo lo enviado del mes de una vez.
                    'can_validate' => $this->forCompany && $count(TimeLog::SUBMITTED) > 0,
                    // El reporte sale solo cuando todo el mes está validado.
                    'report_ready' => $monthLogs->every(fn (TimeLog $l) => $l->status === TimeLog::VALIDATED),
                    'logs' => TimeLogResource::collection($monthLogs->sortByDesc(fn ($l) => [$l->work_date->toDateString(), $l->id])->values())->resolve($request),
                ];
            })
            ->values()
            ->all();
    }

    /** Registros que ve quien pregunta (la empresa no ve borradores). */
    private function logs(): Collection
    {
        return $this->application->timeLogs()
            ->when($this->forCompany, fn ($q) => $q->visibleToCompany())
            ->with('reviewer')
            ->orderBy('work_date')
            ->orderBy('id')
            ->get();
    }

    /** "2026-12" -> "diciembre 2026". */
    public static function monthLabel(string $month): string
    {
        return Carbon::createFromFormat('!Y-m', $month)->locale('es')->translatedFormat('F Y');
    }

    /** "2026-12" válido (rutas). */
    public static function validMonth(string $month): bool
    {
        return (bool) preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $month);
    }

    /**
     * Reporte mensual en PDF. Solo cuando todos los registros del mes están validados; si no,
     * responde 422 con el motivo (lo muestra el frontend).
     */
    public function report(string $month): Response
    {
        abort_unless(self::validMonth($month), 404);

        $app = $this->application->loadMissing([
            'offer.company', 'studentProfile.user', 'studentProfile.university', 'studentProfile.career',
        ]);
        $logs = $app->timeLogs()->inMonth($month)->with('reviewer')->orderBy('work_date')->orderBy('id')->get();

        abort_if($logs->isEmpty(), 422, 'Ese mes no tiene registros.');
        abort_unless($logs->every(fn (TimeLog $l) => $l->status === TimeLog::VALIDATED), 422, 'El reporte se genera cuando todos los registros del mes están validados.');

        $endOfMonth = Carbon::createFromFormat('!Y-m', $month)->endOfMonth()->toDateString();
        $accumulated = (float) $app->timeLogs()
            ->where('status', TimeLog::VALIDATED)
            ->where('work_date', '<=', $endOfMonth)
            ->sum('hours');

        $pdf = Pdf::loadView('pdf.time-log-report', [
            'application' => $app,
            'student' => $app->studentProfile,
            'offer' => $app->offer,
            'logs' => $logs,
            'monthLabel' => self::monthLabel($month),
            'monthHours' => (float) $logs->sum('hours'),
            'accumulated' => $accumulated,
            'generatedAt' => now()->locale('es')->translatedFormat('j \d\e F \d\e Y'),
        ])->setPaper('letter');

        return $pdf->download("bitacora-{$month}-{$app->studentProfile->student_code}.pdf");
    }
}
