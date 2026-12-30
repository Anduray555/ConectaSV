<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Hasta qué mensaje leyó una persona en una conversación. */
class ConversationRead extends Model
{
    protected $fillable = ['conversation_id', 'user_id', 'last_read_message_id'];
}
