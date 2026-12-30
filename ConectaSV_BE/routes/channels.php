<?php

use App\Models\User;
use App\Support\CompanyPermission;
use Illuminate\Support\Facades\Broadcast;

/*
 * Canales privados de Reverb. Antes de escuchar uno, el navegador pide permiso en
 * POST /api/broadcasting/auth (con la cookie de sesión) y aquí se decide si puede.
 */

// Bandeja compartida de la empresa: miembros de ESA empresa con "Ver conversaciones".
Broadcast::channel('company.{companyId}.messages', function (User $user, int $companyId) {
    $member = $user->companyMember;

    return $member?->company_id === $companyId && $member->hasPermission(CompanyPermission::MESSAGES_VIEW);
});

// Bandeja del estudiante: solo él.
Broadcast::channel('student.{profileId}.messages', fn (User $user, int $profileId) => $user->studentProfile?->id === $profileId);
