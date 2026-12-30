<?php

namespace App\Support;

use App\Models\Application;
use App\Models\ApplicationState;
use App\Models\Interview;
use App\Models\Offer;
use App\Models\OfferStatus;
use App\Models\User;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Facades\DB;
use Throwable;

/**
 * Cambios de estado de una postulación que se hacen desde Candidatos y desde Entrevistas.
 *
 * Reglas:
 *   - Seleccionado y Rechazado son definitivos.
 *   - Seleccionar usa un cupo; sin cupos libres no se puede. Al usar el último, la oferta se
 *     cierra sola y los demás candidatos quedan como estaban (la empresa decide).
 *   - Agendar una entrevista deja la postulación en "Entrevista" aunque ya estuviera "En proceso"
 *     (como si esperara la primera), y le envía al estudiante un mensaje en el chat con los datos.
 *
 * Los métodos devuelven un mensaje de error (para responder 409) o null si se pudo.
 */
final class ApplicationFlow
{
    public static function decide(Application $application, string $target, User $user, ?string $rejectionReason = null): ?string
    {
        return DB::transaction(function () use ($application, $target, $user, $rejectionReason) {
            // Bloquea la oferta: dos personas seleccionando a la vez no pueden pasarse del cupo.
            $offer = Offer::whereKey($application->offer_id)->lockForUpdate()->first();
            $application->refresh()->load('state');

            if (! $application->isInProgress()) {
                return 'Esta postulación ya tiene una decisión final y no se puede cambiar.';
            }

            if ($target === ApplicationState::SELECTED && $offer->remainingSlots() === 0) {
                return 'Ya no quedan cupos en esta oferta.';
            }

            $application->update([
                'application_state_id' => ApplicationState::idOf($target),
                'decided_by' => $user->id,
                'decided_at' => now(),
                'rejection_reason' => $target === ApplicationState::REJECTED ? $rejectionReason : $application->rejection_reason,
            ]);

            // Con el último cupo usado, la oferta deja de recibir postulaciones.
            if ($target === ApplicationState::SELECTED && $offer->hasStatus(OfferStatus::PUBLISHED) && $offer->remainingSlots() === 0) {
                $offer->update(['offer_status_id' => OfferStatus::idOf(OfferStatus::CLOSED), 'closed_at' => now()]);
            }

            return null;
        });
    }

    /** @return Interview|string La entrevista creada o el mensaje de error. */
    public static function scheduleInterview(Application $application, array $data, User $user): Interview|string
    {
        return DB::transaction(function () use ($application, $data, $user) {
            $application = Application::whereKey($application->id)->lockForUpdate()->first()->load('state');

            if (! $application->isInProgress()) {
                return 'Esta postulación ya tiene una decisión final y no se puede cambiar.';
            }

            $interview = $application->interviews()->create([...$data, 'created_by' => $user->id]);

            $application->update([
                'application_state_id' => ApplicationState::idOf(ApplicationState::INTERVIEW),
                'decided_by' => $user->id,
                'decided_at' => now(),
            ]);

            // Sale a nombre de quien agenda, aunque su rol no tenga "Enviar mensajes": es parte de
            // invitar, no un mensaje libre. En la misma transacción: o quedan los dos o ninguno.
            Inbox::of($user)->send($application, $interview->invitationMessage());

            return $interview;
        });
    }

    /**
     * El correo se envía después de responder: así la empresa no espera los segundos que
     * tarda el servidor de correo. Si falla, el cambio igual queda guardado.
     */
    public static function notifyLater(User $user, Notification $notification): void
    {
        dispatch(function () use ($user, $notification) {
            try {
                $user->notify($notification);
            } catch (Throwable $e) {
                report($e);
            }
        })->afterResponse();
    }
}
