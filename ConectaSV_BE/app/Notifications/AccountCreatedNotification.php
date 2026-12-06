<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Correo "Te crearon una cuenta en ConectaSV", para usuarios creados por un administrador.
 * El enlace es un token del Password Broker (el mismo de "Olvidé mi contraseña"): abre
 * /restablecer-password en el frontend para que la persona elija su propia contraseña.
 */
class AccountCreatedNotification extends Notification
{
    use Queueable;

    public function __construct(public string $token) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $minutos = config('auth.passwords.users.expire');
        $frontend = rtrim(config('app.frontend_url'), '/');

        $url = $frontend.'/restablecer-password?'.http_build_query([
            'token' => $this->token,
            'email' => $notifiable->getEmailForPasswordReset(),
        ]);

        return (new MailMessage)
            ->subject('Tu cuenta de ConectaSV está lista')
            ->greeting("Hola, {$notifiable->first_name}")
            ->line('Un administrador creó una cuenta para ti en ConectaSV con este correo.')
            ->line('Para entrar, primero crea tu contraseña:')
            ->action('Crear mi contraseña', $url)
            ->line("Este enlace vence en {$minutos} minutos. Si venció, entra a {$frontend}/login y usa \"¿Olvidaste tu contraseña?\" con este mismo correo.")
            ->salutation('Saludos, el equipo de '.config('app.name'));
    }
}
