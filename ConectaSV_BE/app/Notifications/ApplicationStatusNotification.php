<?php

namespace App\Notifications;

use App\Models\Application;
use App\Models\ApplicationState;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Correo al estudiante cuando la empresa lo invita a entrevista, lo selecciona o lo rechaza.
 * La empresa no recibe correos de postulaciones: las ve en su dashboard.
 */
class ApplicationStatusNotification extends Notification
{
    use Queueable;

    /** Estados que avisan al estudiante. */
    public const NOTIFIED = [ApplicationState::INTERVIEW, ApplicationState::SELECTED, ApplicationState::REJECTED];

    /** La app guarda en UTC; el correo muestra la hora local del estudiante. */
    private const TIMEZONE = 'America/El_Salvador';

    public function __construct(public Application $application) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $offer = $this->application->offer;
        $company = $offer->company->name;
        $url = rtrim(config('app.frontend_url'), '/').'/dashboard/postulaciones';

        $mail = (new MailMessage)
            ->greeting("Hola, {$notifiable->first_name}")
            ->salutation('Saludos, el equipo de '.config('app.name'));

        return match ($this->application->state->name) {
            ApplicationState::INTERVIEW => $mail
                ->subject("Entrevista con {$company}: {$offer->title}")
                ->line("{$company} quiere entrevistarte para «{$offer->title}».")
                ->line('Fecha: '.$this->application->interview_at->timezone(self::TIMEZONE)->format('d/m/Y h:i A').' (hora de El Salvador)')
                ->line('Enlace de la reunión: '.$this->application->interview_url)
                ->when($this->application->interview_notes, fn ($m) => $m->line('Nota de la empresa: '.$this->application->interview_notes))
                ->action('Ver mis postulaciones', $url),

            ApplicationState::SELECTED => $mail
                ->subject("¡Te seleccionaron en {$company}!")
                ->line("{$company} te seleccionó para «{$offer->title}».")
                ->line('La empresa se pondrá en contacto contigo para los siguientes pasos.')
                ->action('Ver mis postulaciones', $url),

            default => $mail
                ->subject("Tu postulación a {$offer->title}")
                ->line("{$company} revisó tu postulación a «{$offer->title}» y no continuarás en el proceso.")
                ->when($this->application->rejection_reason, fn ($m) => $m->line('Comentario de la empresa: '.$this->application->rejection_reason))
                ->line('Sigue explorando: hay más ofertas esperándote.')
                ->action('Explorar ofertas', rtrim(config('app.frontend_url'), '/').'/dashboard/explorar'),
        };
    }
}
