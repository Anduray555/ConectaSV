<?php

namespace App\Http\Resources;

use App\Models\Offer;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Una oferta. La usan la empresa (Mis Ofertas) y el estudiante (Explorar).
 * Para el estudiante, el controlador agrega `match` (0-100) y `matched_tag_ids`.
 */
class OfferResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'description' => $this->description,
            'type' => ['id' => $this->type->id, 'name' => $this->type->name],
            'status' => Offer::STATUS_KEYS[$this->status->name] ?? $this->status->name,
            'modality' => $this->modality,
            'department' => $this->department,
            'municipality' => $this->municipality,
            'salary' => $this->salary !== null ? (float) $this->salary : null,
            'hours_per_week' => $this->hours_per_week,
            'total_hours' => $this->total_hours,
            'start_date' => $this->start_date?->toDateString(),
            'end_date' => $this->end_date?->toDateString(),
            'application_deadline' => $this->application_deadline?->toDateString(),
            'slots' => $this->slots,
            'tags' => $this->tags->map->only(['id', 'name'])->values(),
            'published_at' => $this->published_at?->toIso8601String(),
            'closed_at' => $this->closed_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'created_by' => $this->whenLoaded('creator', fn () => $this->creator
                ? trim("{$this->creator->first_name} {$this->creator->first_surname}")
                : null),
            'company' => $this->whenLoaded('company', fn () => [
                'id' => $this->company->id,
                'name' => $this->company->name,
                'logo_url' => $this->company->logoUrl(),
            ]),
            'match' => $this->when(isset($this->match), fn () => $this->match),
            'matched_tag_ids' => $this->when(isset($this->matched_tag_ids), fn () => $this->matched_tag_ids),
            'interested' => $this->when(isset($this->interested), fn () => $this->interested),
        ];
    }
}
