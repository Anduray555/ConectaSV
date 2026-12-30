<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * Conversación entre una empresa y un estudiante sobre UNA postulación. La abre la empresa con su
 * primer mensaje. Quién la ve y qué puede hacer: App\Support\Inbox.
 */
class Conversation extends Model
{
    /** Con la postulación en estos estados el proceso terminó: el chat queda en solo lectura. */
    public const CLOSED_STATES = [ApplicationState::REJECTED, ApplicationState::WITHDRAWN, ApplicationState::FINISHED];

    protected $fillable = ['application_id', 'last_message_at'];

    protected function casts(): array
    {
        return ['last_message_at' => 'datetime'];
    }

    public function application(): BelongsTo
    {
        return $this->belongsTo(Application::class);
    }

    public function messages(): HasMany
    {
        return $this->hasMany(Message::class);
    }

    public function lastMessage(): HasOne
    {
        return $this->hasOne(Message::class)->latestOfMany();
    }

    public function reads(): HasMany
    {
        return $this->hasMany(ConversationRead::class);
    }
}
