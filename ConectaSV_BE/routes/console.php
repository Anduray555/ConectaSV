<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

// Borra lo que sobra según cada modelo "Prunable" (por ahora: empresas sin miembros).
// En desarrollo corre con `php artisan schedule:work`; a mano: `php artisan model:prune`.
Schedule::command('model:prune')->daily();

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');
