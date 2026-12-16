<?php

use App\Models\Application;
use App\Models\Offer;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

// Borra lo que sobra según cada modelo "Prunable" (por ahora: empresas sin miembros).
// Cada hora, para que una empresa huérfana no quede rondando todo un día.
// En desarrollo corre con `php artisan schedule:work`; a mano: `php artisan model:prune`.
Schedule::command('model:prune')->hourly();

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Cierra las ofertas publicadas cuya fecha límite para postular ya pasó.
Artisan::command('offers:close-expired', function () {
    $this->info(Offer::closeExpired().' ofertas cerradas.');
})->purpose('Cierra las ofertas con la fecha límite vencida');

Schedule::command('offers:close-expired')->dailyAt('00:05');

// Pasa a "En proceso" las postulaciones cuya última entrevista pendiente ya llegó a su hora.
// Las pantallas también lo hacen al cargar, así que sin schedule:work solo se atrasa el dato
// para quien no está viendo la app.
Artisan::command('interviews:mark-in-process', function () {
    $this->info(Application::markInProcess().' postulaciones pasaron a En proceso.');
})->purpose('Pasa a En proceso las postulaciones con su entrevista ya realizada');

Schedule::command('interviews:mark-in-process')->everyMinute();
