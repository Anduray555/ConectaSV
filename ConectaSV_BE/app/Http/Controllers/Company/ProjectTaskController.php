<?php

namespace App\Http\Controllers\Company;

use App\Http\Controllers\Controller;
use App\Http\Requests\Company\SaveProjectTaskRequest;
use App\Models\Offer;
use App\Models\ProjectTask;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Tareas (entregables) de un proyecto de servicio social. Permiso tracking.tasks (en la ruta).
 *
 * La suma de horas no pasa del total de la oferta. Desde la primera entrega las horas quedan fijas
 * y la tarea no se borra (decisión del 2026-12-21). Todo se revisa con la oferta bloqueada, para
 * que dos miembros a la vez no pasen del total.
 */
class ProjectTaskController extends Controller
{
    /** POST /api/company/tracking/{offer}/tasks */
    public function store(SaveProjectTaskRequest $request, Offer $offer): JsonResponse
    {
        $this->authorizeOffer($request, $offer);
        $data = $request->validated();

        $task = DB::transaction(function () use ($request, $offer, $data) {
            $offer = Offer::whereKey($offer->id)->lockForUpdate()->firstOrFail();
            $this->check($offer, $data);

            return $offer->tasks()->create([...$data, 'created_by' => $request->user()->id]);
        });

        return response()->json(['data' => ['id' => $task->id]], 201);
    }

    /** PUT /api/company/tasks/{task} */
    public function update(SaveProjectTaskRequest $request, ProjectTask $task): JsonResponse
    {
        $this->authorizeOffer($request, $task->offer);
        $data = $request->validated();

        DB::transaction(function () use ($task, $data) {
            $offer = Offer::whereKey($task->offer_id)->lockForUpdate()->firstOrFail();
            // También la tarea: una entrega que llegue a la vez espera (ver DeliveryController).
            $task = ProjectTask::whereKey($task->id)->lockForUpdate()->firstOrFail();

            if ((float) $data['hours'] !== $task->hours && $task->submissions()->exists()) {
                throw ValidationException::withMessages(['hours' => 'Esta tarea ya tiene entregas: las horas no se pueden cambiar.']);
            }
            $this->check($offer, $data, $task);
            $task->update($data);
        });

        return response()->json(['data' => ['id' => $task->id]]);
    }

    /** DELETE /api/company/tasks/{task} */
    public function destroy(Request $request, ProjectTask $task): Response
    {
        $this->authorizeOffer($request, $task->offer);

        DB::transaction(function () use ($task) {
            $task = ProjectTask::whereKey($task->id)->lockForUpdate()->firstOrFail();
            abort_if($task->submissions()->exists(), 422, 'Esta tarea ya tiene entregas y no se puede borrar.');
            $task->delete();
        });

        return response()->noContent();
    }

    // ── Ayudantes ────────────────────────────────────────────────

    /**
     * Fechas dentro del periodo de la oferta y suma de horas dentro del total. Las fechas de dos
     * tareas sí pueden cruzarse: una puede empezar mientras se desarrolla otra (2026-12-21).
     */
    private function check(Offer $offer, array $data, ?ProjectTask $task = null): void
    {
        $errors = [];
        $start = $offer->start_date;
        $end = $offer->end_date;
        if ($start && $data['start_date'] < $start->toDateString()) {
            $errors['start_date'] = "El servicio social empieza el {$start->format('d/m/Y')}.";
        }
        if ($end && $data['end_date'] > $end->toDateString()) {
            $errors['end_date'] = "El servicio social termina el {$end->format('d/m/Y')}.";
        }

        $assigned = (float) $offer->tasks()->when($task, fn ($q) => $q->whereKeyNot($task->id))->sum('hours');
        $left = max(0, $offer->total_hours - $assigned);
        if ((float) $data['hours'] > $left) {
            $errors['hours'] = $left > 0
                ? "Solo quedan {$left} h por asignar de las {$offer->total_hours} h del servicio."
                : "Las tareas ya suman las {$offer->total_hours} h del servicio.";
        }

        if ($errors) {
            throw ValidationException::withMessages($errors);
        }
    }

    /** Oferta de la empresa, de servicio social y con entregables (si no, 404). */
    private function authorizeOffer(Request $request, Offer $offer): void
    {
        $member = $request->user()->companyMember;
        abort_unless($member, 403, 'Tu cuenta no pertenece a ninguna empresa.');
        abort_unless($offer->company_id === $member->company_id
            && $offer->isSocialService()
            && $offer->tracking_type === Offer::TRACKING_DELIVERABLES, 404);
    }
}
