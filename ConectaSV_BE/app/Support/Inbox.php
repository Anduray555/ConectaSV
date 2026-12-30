<?php

namespace App\Support;

use App\Events\ConversationUpdated;
use App\Models\Application;
use App\Models\Conversation;
use App\Models\ConversationRead;
use App\Models\Message;
use App\Models\User;
use App\Models\UserRole;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Bandeja de mensajes de un usuario: la misma lógica para los dos lados del chat.
 *
 * Reglas (DECISIONES.md › Mensajes):
 *   - Empresa: bandeja compartida; todo miembro con "Ver conversaciones" ve las de la empresa.
 *   - Estudiante: solo las de sus postulaciones.
 *   - Rechazado, retirado o finalizado: solo lectura.
 *   - Sin leer (estudiante): mensajes de la empresa que no ha abierto.
 *   - Sin leer (empresa): por persona, mensajes del estudiante que no ha abierto Y que nadie del
 *     equipo ha respondido todavía. Así, si solo lo abrió un compañero, no se pierde de vista.
 */
final class Inbox
{
    private function __construct(
        private readonly User $user,
        public readonly bool $isCompany,
        private readonly int $ownerId, // company_id o student_profile_id
    ) {}

    public static function of(User $user): self
    {
        if ($user->role?->name === UserRole::COMPANY) {
            abort_unless($user->companyMember, 403, 'Tu cuenta no pertenece a ninguna empresa.');

            return new self($user, true, $user->companyMember->company_id);
        }

        abort_unless($user->studentProfile, 403, 'Completa tu perfil de estudiante para usar los mensajes.');

        return new self($user, false, $user->studentProfile->id);
    }

    /** Canal privado donde esta bandeja recibe los avisos (routes/channels.php). */
    public function channel(): string
    {
        return ($this->isCompany ? 'company' : 'student').".{$this->ownerId}.messages";
    }

    /** Limita postulaciones a las que son de este usuario. */
    private function own(Builder $applications): Builder
    {
        return $this->isCompany
            ? $applications->whereHas('offer', fn ($q) => $q->where('company_id', $this->ownerId))
            : $applications->where('student_profile_id', $this->ownerId);
    }

    public function conversations(): Builder
    {
        return Conversation::query()->whereHas('application', fn ($q) => $this->own($q));
    }

    /** Una conversación o postulación ajena responde 404 (como si no existiera). */
    public function ensureOwn(Conversation $conversation): void
    {
        abort_unless($this->conversations()->whereKey($conversation->id)->exists(), 404);
    }

    public function ensureOwnApplication(Application $application): void
    {
        abort_unless($this->own(Application::query())->whereKey($application->id)->exists(), 404);
    }

    /** Busca por la otra persona (o empresa) o por el título de la oferta. */
    public function search(Builder $conversations, string $text): Builder
    {
        // lower() en los dos lados: LIKE distingue mayúsculas en PostgreSQL y no en SQLite.
        // El escape de % y _ es '!' y no '\\': con la barra, PDO de PostgreSQL cree que la comilla sigue
        // abierta y no encuentra los parámetros (en SQLite, o sea en los tests, sí funciona).
        $like = '%'.str_replace(['!', '%', '_'], ['!!', '!%', '!_'], mb_strtolower($text)).'%';

        return $conversations->whereHas('application', fn ($q) => $q->where(fn ($q) => $q
            ->whereHas('offer', fn ($q) => $q->whereRaw("lower(title) like ? escape '!'", [$like]))
            ->when(
                $this->isCompany,
                fn ($q) => $q->orWhereHas('studentProfile.user', fn ($q) => $q->whereRaw(
                    "lower(first_name || ' ' || coalesce(second_name || ' ', '') || first_surname || ' ' || coalesce(second_surname, '')) like ? escape '!'", [$like],
                )),
                fn ($q) => $q->orWhereHas('offer.company', fn ($q) => $q->whereRaw("lower(name) like ? escape '!'", [$like])),
            )));
    }

    // ---------- Sin leer ----------

    private function unread(): Builder
    {
        return Message::query()
            ->whereIn('messages.conversation_id', $this->conversations()->select('conversations.id'))
            ->where('messages.from_company', ! $this->isCompany)
            ->whereNotExists(fn ($q) => $q->selectRaw('1')->from('conversation_reads as r')
                ->whereColumn('r.conversation_id', 'messages.conversation_id')
                ->where('r.user_id', $this->user->id)
                ->whereColumn('r.last_read_message_id', '>=', 'messages.id'))
            ->when($this->isCompany, fn ($q) => $q->whereNotExists(fn ($q) => $q->selectRaw('1')->from('messages as reply')
                ->whereColumn('reply.conversation_id', 'messages.conversation_id')
                ->where('reply.from_company', true)
                ->whereColumn('reply.id', '>', 'messages.id')));
    }

    public function unreadTotal(): int
    {
        return $this->unread()->count();
    }

    // ---------- Acciones ----------

    /** @return Message|null null si el proceso ya terminó y el chat es de solo lectura. */
    public function send(Application $application, string $body): ?Message
    {
        $message = DB::transaction(function () use ($application, $body) {
            // Bloquea la postulación: si a la vez la rechazan o dos miembros escriben el primer
            // mensaje, no se escribe en un chat cerrado ni se crean dos conversaciones.
            $application = Application::whereKey($application->id)->lockForUpdate()->first()->load('state');
            if (in_array($application->state->name, Conversation::CLOSED_STATES, true)) {
                return null;
            }

            $conversation = Conversation::firstOrCreate(['application_id' => $application->id]);
            $message = $conversation->messages()->create([
                'sender_id' => $this->user->id,
                'from_company' => $this->isCompany,
                'body' => $body,
            ]);
            $conversation->update(['last_message_at' => $message->created_at]);
            // Quien responde ya leyó lo anterior.
            $this->saveRead($conversation, $message->id);

            return $message;
        });

        if ($message) {
            ConversationUpdated::announce($message->conversation, ConversationUpdated::MESSAGE, $this->isCompany);
        }

        return $message;
    }

    /** Marca como leído hasta $messageId (el último que la pantalla tenía a la vista). */
    public function markRead(Conversation $conversation, int $messageId): void
    {
        $lastId = (int) $conversation->messages()->where('id', '<=', $messageId)->max('id');

        if ($lastId && $this->saveRead($conversation, $lastId)) {
            ConversationUpdated::announce($conversation, ConversationUpdated::READ, $this->isCompany);
        }
    }

    /** @return bool Si avanzó: una petición atrasada nunca "desmarca" lo ya leído. */
    private function saveRead(Conversation $conversation, int $messageId): bool
    {
        $read = ConversationRead::createOrFirst(
            ['conversation_id' => $conversation->id, 'user_id' => $this->user->id],
            ['last_read_message_id' => $messageId],
        );

        return $read->wasRecentlyCreated
            || ConversationRead::whereKey($read->id)->where('last_read_message_id', '<', $messageId)
                ->update(['last_read_message_id' => $messageId, 'updated_at' => now()]) > 0;
    }

    // ---------- Lo que recibe el frontend ----------

    /** @param  Collection<int, Conversation>  $conversations */
    public function present(Collection $conversations): Collection
    {
        $conversations->load(['lastMessage.sender', 'application' => fn ($q) => $q->with($this->applicationRelations())]);
        $unread = $this->unread()
            ->whereIn('messages.conversation_id', $conversations->modelKeys())
            ->groupBy('messages.conversation_id')
            ->selectRaw('messages.conversation_id as conversation_id, count(*) as total')
            ->pluck('total', 'conversation_id');
        $seen = $this->seenByOtherSide($conversations->modelKeys());

        return $conversations->map(fn (Conversation $c) => [
            ...$this->header($c->application),
            'id' => $c->id,
            'last_message' => $c->lastMessage ? $this->message($c->lastMessage) : null,
            'unread' => (int) ($unread[$c->id] ?? 0),
            // "Visto": hasta qué mensaje leyó el otro lado.
            'seen_message_id' => (int) ($seen[$c->id] ?? 0),
        ])->values();
    }

    /** Postulación sin conversación todavía: la empresa está por escribir el primer mensaje. */
    public function presentDraft(Application $application): array
    {
        return [
            ...$this->header($application->load($this->applicationRelations())),
            'id' => null, 'last_message' => null, 'unread' => 0, 'seen_message_id' => 0,
        ];
    }

    public function message(Message $message): array
    {
        return [
            'id' => $message->id,
            'body' => $message->body,
            // De nuestro lado del chat: propio o, en la empresa, de un compañero.
            'ours' => $message->from_company === $this->isCompany,
            'mine' => $message->sender_id === $this->user->id,
            'sender' => $message->sender ? trim("{$message->sender->first_name} {$message->sender->first_surname}") : 'Exmiembro del equipo',
            'created_at' => $message->created_at->toIso8601String(),
        ];
    }

    private function applicationRelations(): array
    {
        return $this->isCompany ? ['state', 'offer', 'studentProfile.user'] : ['state', 'offer.company'];
    }

    private function header(Application $application): array
    {
        $user = $this->isCompany ? $application->studentProfile->user : null;
        $company = $this->isCompany ? null : $application->offer->company;

        return [
            'application_id' => $application->id,
            'name' => $user?->fullName() ?? $company->name,
            'avatar_url' => $user ? $user->avatarUrl() : $company->logoUrl(),
            'offer' => $application->offer->only(['id', 'title']),
            'state' => $application->stateKey(),
            'closed' => in_array($application->state->name, Conversation::CLOSED_STATES, true),
        ];
    }

    /** @param  list<int>  $ids */
    private function seenByOtherSide(array $ids): Collection
    {
        // Del otro lado de la empresa solo está el estudiante; del otro lado del estudiante, todo
        // el equipo (basta con que uno lo abra).
        $studentIds = DB::table('conversations')
            ->join('applications', 'applications.id', '=', 'conversations.application_id')
            ->join('student_profiles', 'student_profiles.id', '=', 'applications.student_profile_id')
            ->select('student_profiles.user_id')
            ->whereColumn('conversations.id', 'conversation_reads.conversation_id');

        return ConversationRead::query()
            ->whereIn('conversation_id', $ids)
            ->when($this->isCompany, fn ($q) => $q->whereIn('user_id', $studentIds), fn ($q) => $q->whereNotIn('user_id', $studentIds))
            ->groupBy('conversation_id')
            ->selectRaw('conversation_id, max(last_read_message_id) as seen_id')
            ->pluck('seen_id', 'conversation_id');
    }
}
