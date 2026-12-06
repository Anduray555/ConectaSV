<?php

namespace App\Notifications;

use App\Models\Company;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** Correo al owner cuando un administrador aprueba o rechaza su empresa. */
class CompanyReviewedNotification extends Notification
{
    use Queueable;

    public function __construct(public Company $company) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $url = rtrim(config('app.frontend_url'), '/').'/login';
        $mail = (new MailMessage)->greeting("Hola, {$notifiable->first_name}");

        if ($this->company->isApproved()) {
            return $mail
                ->subject("{$this->company->name} fue aprobada en ConectaSV")
                ->line("Un administrador revisó y aprobó a {$this->company->name}.")
                ->line('Ya puedes publicar ofertas para estudiantes.')
                ->action('Ir a ConectaSV', $url)
                ->salutation('Saludos, el equipo de '.config('app.name'));
        }

        return $mail
            ->subject("Revisión de {$this->company->name} en ConectaSV")
            ->line("Un administrador revisó a {$this->company->name} y no pudo aprobarla por ahora.")
            ->line("Motivo: {$this->company->rejection_reason}")
            ->line('Si crees que es un error, responde a este correo o contacta al soporte.')
            ->salutation('Saludos, el equipo de '.config('app.name'));
    }
}
