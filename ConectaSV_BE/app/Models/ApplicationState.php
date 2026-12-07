<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ApplicationState extends Model
{
    // Nombres del catálogo (CatalogSeeder).
    public const PENDING = 'Pendiente';
    public const REVIEWING = 'En revisión';
    public const INTERVIEW = 'Entrevista';
    public const SELECTED = 'Seleccionado';
    public const REJECTED = 'Rechazado';
    public const WITHDRAWN = 'Retirado';

    protected $fillable = ['name'];

    public static function idOf(string $name): int
    {
        return static::where('name', $name)->value('id');
    }
}
