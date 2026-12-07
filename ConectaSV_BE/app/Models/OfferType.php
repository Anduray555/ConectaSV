<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class OfferType extends Model
{
    // Nombres del catálogo (CatalogSeeder). La lógica de horas y salario depende de ellos.
    public const JOB = 'Trabajo';
    public const INTERNSHIP = 'Práctica';
    public const SOCIAL_SERVICE = 'Servicio Social';

    protected $fillable = ['name'];

    public static function idOf(string $name): int
    {
        return static::where('name', $name)->value('id');
    }
}
