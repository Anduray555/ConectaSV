<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Mensaje de una conversación. No se edita ni se borra (queda constancia), por eso no tiene updated_at. */
class Message extends Model
{
    public const UPDATED_AT = null;

    public const MAX_LENGTH = 2000;

    protected $fillable = ['conversation_id', 'sender_id', 'from_company', 'body'];

    protected function casts(): array
    {
        return ['from_company' => 'boolean'];
    }

    public function conversation(): BelongsTo
    {
        return $this->belongsTo(Conversation::class);
    }

    public function sender(): BelongsTo
    {
        return $this->belongsTo(User::class, 'sender_id');
    }
}
