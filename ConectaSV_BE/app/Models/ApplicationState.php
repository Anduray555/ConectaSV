<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ApplicationState extends Model
{
    // Nombres del catálogo (CatalogSeeder).
    public const PENDING = 'Pendiente';
    public const REVIEWING = 'En revisión';
    public const INTERVIEW = 'Entrevista';
    // Ya pasó la hora de su última entrevista y la empresa todavía no decide.
    public const IN_PROCESS = 'En proceso';
    public const SELECTED = 'Seleccionado';
    public const REJECTED = 'Rechazado';
    public const WITHDRAWN = 'Retirado';
    // Servicio social: el seleccionado completó sus horas y la empresa lo confirmó.
    public const FINISHED = 'Finalizado';

    protected $fillable = ['name'];

    public static function idOf(string $name): int
    {
        return static::where('name', $name)->value('id');
    }
}
