<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Correo "Restablece tu contraseña".
 * Reemplaza al de Laravel (en inglés y con un link al propio Laravel) por uno en español
 * cuyo link abre la página del FRONTEND: /restablecer-password?token=...&email=...
 */
class ResetPasswordNotification extends Notification
{
    use Queueable;

    public function __construct(public string $token) {}

    /** Por qué canal se envía: solo correo. */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $minutos = config('auth.passwords.users.expire');

        // http_build_query codifica el correo (por ejemplo, la "@" pasa a "%40").
        $url = rtrim(config('app.frontend_url'), '/').'/restablecer-password?'.http_build_query([
            'token' => $this->token,
            'email' => $notifiable->getEmailForPasswordReset(),
        ]);

        return (new MailMessage)
            ->subject('Restablece tu contraseña de ConectaSV')
            ->greeting("Hola, {$notifiable->first_name}")
            ->line('Recibimos una solicitud para restablecer la contraseña de tu cuenta.')
            ->action('Crear nueva contraseña', $url)
            ->line("Este enlace vence en {$minutos} minutos y solo puede usarse una vez.")
            ->line('Si no pediste cambiar tu contraseña, ignora este correo: tu cuenta sigue segura.')
            ->salutation('Saludos, el equipo de '.config('app.name'));
    }
}
