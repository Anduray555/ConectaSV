<?php

namespace App\Notifications;

use App\Models\Interview;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Correo al estudiante cuando la empresa le agenda, reprograma o cancela una entrevista.
 *
 * PENDIENTE (paso "Notificaciones" de ESTADO.md): al reprogramar, el usuario pidió también una
 * notificación dentro de la app. Agregar aquí el canal 'database' cuando exista ese módulo.
 */
class InterviewNotification extends Notification
{
    use Queueable;

    public const SCHEDULED = 'scheduled';
    public const RESCHEDULED = 'rescheduled';
    public const CANCELLED = 'cancelled';

    /** La app guarda en UTC; el correo muestra la hora local del estudiante. */
    private const TIMEZONE = 'America/El_Salvador';

    public function __construct(public Interview $interview, public string $event) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $interview = $this->interview;
        $offer = $interview->application->offer;
        $company = $offer->company->name;
        $date = $interview->scheduled_at->timezone(self::TIMEZONE)->format('d/m/Y h:i A').' (hora de El Salvador)';

        $mail = (new MailMessage)
            ->greeting("Hola, {$notifiable->first_name}")
            ->salutation('Saludos, el equipo de '.config('app.name'));

        if ($this->event === self::CANCELLED) {
            return $mail
                ->subject("Entrevista cancelada: {$offer->title}")
                ->line("{$company} canceló la entrevista del {$date} para «{$offer->title}».")
                ->when($interview->cancel_reason, fn ($m) => $m->line('Motivo: '.$interview->cancel_reason))
                ->line('Tu postulación sigue abierta; la empresa te avisará qué sigue.')
                ->action('Ver mis postulaciones', $this->url());
        }

        $mail = $this->event === self::RESCHEDULED
            ? $mail->subject("Entrevista reprogramada: {$offer->title}")
                ->line("{$company} cambió tu entrevista para «{$offer->title}». Estos son los datos nuevos:")
            : $mail->subject("Entrevista con {$company}: {$offer->title}")
                ->line("{$company} quiere entrevistarte para «{$offer->title}».");

        return $mail
            ->line("Fecha: {$date}")
            ->when(
                $interview->modality === Interview::VIRTUAL,
                fn ($m) => $m->line('Modalidad: virtual')->line('Enlace de la reunión: '.$interview->meeting_url),
                fn ($m) => $m->line('Modalidad: presencial')->line('Lugar: '.$interview->location),
            )
            ->when($interview->notes, fn ($m) => $m->line('Nota de la empresa: '.$interview->notes))
            ->action('Ver mis postulaciones', $this->url());
    }

    private function url(): string
    {
        return rtrim(config('app.frontend_url'), '/').'/dashboard/postulaciones';
    }
}
