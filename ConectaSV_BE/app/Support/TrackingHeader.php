<?php

namespace App\Support;

use App\Models\Application;

/** Postulación, estudiante y oferta: lo común entre la bitácora y los entregables de un estudiante. */
class TrackingHeader
{
    public static function for(Application $application): array
    {
        $app = $application->loadMissing([
            'state', 'offer.company', 'studentProfile.user', 'studentProfile.university', 'studentProfile.career',
        ]);
        $user = $app->studentProfile->user;

        return [
            'application_id' => $app->id,
            'state' => $app->stateKey(),
            'selected_at' => $app->decided_at?->toIso8601String(),
            'student' => [
                'name' => $user->fullName(),
                'email' => $user->email,
                'avatar_url' => $user->avatarUrl(),
                'student_code' => $app->studentProfile->student_code,
                'university' => $app->studentProfile->university->only(['id', 'name', 'short_name']),
                'career' => $app->studentProfile->career->only(['id', 'name']),
            ],
            'offer' => [
                'id' => $app->offer->id,
                'title' => $app->offer->title,
                'company' => $app->offer->company->only(['id', 'name']),
                'total_hours' => $app->offer->total_hours,
                'hours_per_week' => $app->offer->hours_per_week,
                'start_date' => $app->offer->start_date?->toDateString(),
                'end_date' => $app->offer->end_date?->toDateString(),
            ],
        ];
    }
}
