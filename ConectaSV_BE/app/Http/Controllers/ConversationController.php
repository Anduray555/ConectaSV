<?php

namespace App\Http\Controllers;

use App\Http\Requests\SendMessageRequest;
use App\Models\Application;
use App\Models\Conversation;
use App\Support\Inbox;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/**
 * Mensajes entre empresa y estudiante. Las mismas acciones para los dos, bajo /api/company
 * (permisos messages.view y messages.send) y /api/student; las reglas están en App\Support\Inbox.
 * Abrir una conversación nueva (createFor) solo existe para la empresa.
 */
class ConversationController extends Controller
{
    private const CONVERSATIONS_PER_PAGE = 20;

    private const MESSAGES_PER_PAGE = 30;

    /** GET conversations?search=&page= — la del mensaje más reciente primero. */
    public function index(Request $request): JsonResponse
    {
        $request->validate(['search' => ['nullable', 'string', 'max:100'], 'page' => ['nullable', 'integer', 'min:1']]);
        $inbox = Inbox::of($request->user());

        $page = $inbox->conversations()
            ->when(trim((string) $request->input('search')), fn ($q, $text) => $inbox->search($q, $text))
            ->orderByDesc('last_message_at')
            ->orderByDesc('id')
            ->simplePaginate(self::CONVERSATIONS_PER_PAGE);

        return response()->json([
            'data' => $inbox->present($page->getCollection()),
            'meta' => ['has_more' => $page->hasMorePages()],
        ]);
    }

    /** GET conversations/unread — total sin leer y el canal donde escuchar los avisos. */
    public function unread(Request $request): JsonResponse
    {
        $inbox = Inbox::of($request->user());

        return response()->json(['data' => ['total' => $inbox->unreadTotal(), 'channel' => $inbox->channel()]]);
    }

    /** GET conversations/{conversation}?before= — datos del chat y sus mensajes, del más antiguo al más reciente. */
    public function show(Request $request, Conversation $conversation): JsonResponse
    {
        $request->validate(['before' => ['nullable', 'integer']]);
        $inbox = Inbox::of($request->user());
        $inbox->ensureOwn($conversation);

        $messages = $conversation->messages()
            ->with('sender')
            ->when($request->input('before'), fn ($q, $id) => $q->where('id', '<', $id))
            ->orderByDesc('id')
            ->limit(self::MESSAGES_PER_PAGE + 1) // uno de más, para saber si quedan anteriores
            ->get();

        return response()->json(['data' => [
            'conversation' => $inbox->present($conversation->newCollection([$conversation]))->first(),
            'messages' => $messages->take(self::MESSAGES_PER_PAGE)->reverse()->map(fn ($m) => $inbox->message($m))->values(),
            'has_more' => $messages->count() > self::MESSAGES_PER_PAGE,
        ]]);
    }

    /** POST conversations/{conversation}/messages */
    public function store(SendMessageRequest $request, Conversation $conversation): JsonResponse
    {
        $inbox = Inbox::of($request->user());
        $inbox->ensureOwn($conversation);

        return $this->send($inbox, $conversation->application, $request->validated('body'));
    }

    /** POST conversations/{conversation}/read — { message_id }: el último mensaje que vio. */
    public function read(Request $request, Conversation $conversation): Response
    {
        $data = $request->validate(['message_id' => ['required', 'integer']]);
        $inbox = Inbox::of($request->user());
        $inbox->ensureOwn($conversation);
        $inbox->markRead($conversation, (int) $data['message_id']);

        return response()->noContent();
    }

    /** GET company/applications/{application}/conversation — la que ya existe, o una vacía (id null) para escribir la primera vez. */
    public function forApplication(Request $request, Application $application): JsonResponse
    {
        $inbox = Inbox::of($request->user());
        $inbox->ensureOwnApplication($application);
        $conversation = Conversation::firstWhere('application_id', $application->id);

        return response()->json(['data' => $conversation
            ? $inbox->present($conversation->newCollection([$conversation]))->first()
            : $inbox->presentDraft($application)]);
    }

    /** POST company/applications/{application}/messages — crea la conversación si no existe. */
    public function createFor(SendMessageRequest $request, Application $application): JsonResponse
    {
        $inbox = Inbox::of($request->user());
        $inbox->ensureOwnApplication($application);

        return $this->send($inbox, $application, $request->validated('body'));
    }

    private function send(Inbox $inbox, Application $application, string $body): JsonResponse
    {
        $message = $inbox->send($application, $body);

        if (! $message) {
            return response()->json(['message' => 'Este proceso ya terminó: la conversación es de solo lectura.'], 409);
        }

        return response()->json(['data' => [...$inbox->message($message->load('sender')), 'conversation_id' => $message->conversation_id]], 201);
    }
}
