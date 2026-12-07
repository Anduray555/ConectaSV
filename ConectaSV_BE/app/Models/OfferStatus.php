<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class OfferStatus extends Model
{
    // Nombres del catálogo (CatalogSeeder).
    public const DRAFT = 'Borrador';
    public const PUBLISHED = 'Publicada';
    public const CLOSED = 'Cerrada';
    public const SUSPENDED = 'Suspendida'; // reservado para que un admin oculte una oferta

    protected $fillable = ['name'];

    public static function idOf(string $name): int
    {
        return static::where('name', $name)->value('id');
    }
}
