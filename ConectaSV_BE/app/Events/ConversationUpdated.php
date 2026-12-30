<?php

namespace App\Events;

use App\Models\Conversation;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Throwable;

/**
 * Aviso en tiempo real (por Reverb) de que algo cambió en una conversación: un mensaje nuevo o una
 * lectura. Llega a la bandeja de la empresa y a la del estudiante.
 *
 * El aviso NO lleva el texto: cada navegador lo pide a la API, que revisa los permisos en ese
 * momento. Así, a un miembro al que le quitaron el rol con la pantalla abierta no le siguen
 * llegando los mensajes (el canal solo se autoriza al conectarse).
 *
 * ShouldBroadcastNow: se envía sin pasar por la cola (no hace falta un `queue:work`).
 */
class ConversationUpdated implements ShouldBroadcastNow
{
    use InteractsWithSockets;

    public const MESSAGE = 'message';
    public const READ = 'read';

    public function __construct(
        public readonly int $conversationId,
        public readonly string $type,
        public readonly bool $fromCompany,
        private readonly int $companyId,
        private readonly int $studentProfileId,
    ) {}

    /**
     * Avisa después de responder y sin interrumpir si Reverb está apagado: el mensaje ya quedó
     * guardado y el navegador lo encuentra en su consulta de respaldo. No le llega a la pestaña que lo originó (cabecera X-Socket-ID).
     */
    public static function announce(Conversation $conversation, string $type, bool $fromCompany): void
    {
        $application = $conversation->application;
        $event = new self($conversation->id, $type, $fromCompany, $application->offer->company_id, $application->student_profile_id);
        $event->dontBroadcastToCurrentUser();

        dispatch(function () use ($event) {
            try {
                event($event);
            } catch (Throwable $e) {
                report($e);
            }
        })->afterResponse();
    }

    /** @return list<PrivateChannel> Los canales se autorizan en routes/channels.php. */
    public function broadcastOn(): array
    {
        return [
            new PrivateChannel("company.{$this->companyId}.messages"),
            new PrivateChannel("student.{$this->studentProfileId}.messages"),
        ];
    }

    public function broadcastAs(): string
    {
        return 'conversation.updated';
    }

    public function broadcastWith(): array
    {
        return ['conversation_id' => $this->conversationId, 'type' => $this->type, 'from_company' => $this->fromCompany];
    }
}
