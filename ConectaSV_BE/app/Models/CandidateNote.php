<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Apunte de un entrevistador sobre un candidato. Es del estudiante dentro de la empresa (se ve en
 * todas sus postulaciones a ella); `application_id` solo dice de qué oferta salió.
 * El estudiante no lo ve. Cada quien edita y borra solo los suyos (el owner borra cualquiera).
 */
class CandidateNote extends Model
{
    protected $fillable = ['company_id', 'student_profile_id', 'application_id', 'author_id', 'body', 'rating'];

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'author_id');
    }

    public function application(): BelongsTo
    {
        return $this->belongsTo(Application::class);
    }
}
