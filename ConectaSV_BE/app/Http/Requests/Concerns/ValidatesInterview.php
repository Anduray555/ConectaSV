<?php

namespace App\Http\Requests\Concerns;

use App\Models\Interview;
use Illuminate\Validation\Rule;

/**
 * Datos de una entrevista. Los usan la primera entrevista (Candidatos › Cambiar estado) y la
 * pestaña Entrevistas (agendar otra y reprogramar).
 *   - virtual: enlace obligatorio. presencial: ubicación obligatoria.
 *   - Fecha en el futuro y a más tardar en 6 meses (más lejos casi siempre es un error de dedo).
 *   - Nota opcional para el estudiante.
 */
trait ValidatesInterview
{
    protected function interviewRules(bool $required = true): array
    {
        $need = $required ? 'required' : 'nullable';

        return [
            'modality' => [$need, Rule::in(Interview::MODALITIES)],
            'scheduled_at' => [$need, 'date', 'after:now', 'before:'.now()->addMonths(6)->toIso8601String()],
            'meeting_url' => [$required ? 'required_if:modality,'.Interview::VIRTUAL : 'nullable', 'nullable', 'url:http,https', 'max:500'],
            'location' => [$required ? 'required_if:modality,'.Interview::IN_PERSON : 'nullable', 'nullable', 'string', 'max:300'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ];
    }

    protected function interviewMessages(): array
    {
        return [
            'modality.required' => 'Elige si la entrevista es virtual o presencial.',
            'modality.in' => 'Elige si la entrevista es virtual o presencial.',
            'meeting_url.required_if' => 'Pon el enlace de la reunión.',
            'meeting_url.url' => 'El enlace debe empezar con http:// o https://.',
            'location.required_if' => 'Indica dónde será la entrevista.',
            'scheduled_at.required' => 'Indica la fecha y hora de la entrevista.',
            'scheduled_at.after' => 'La entrevista debe ser en el futuro.',
            'scheduled_at.before' => 'La entrevista no puede ser en más de 6 meses.',
        ];
    }

    protected function interviewAttributes(): array
    {
        return [
            'modality' => 'modalidad', 'scheduled_at' => 'fecha de la entrevista',
            'meeting_url' => 'enlace', 'location' => 'ubicación', 'notes' => 'nota',
        ];
    }

    /** Recorta textos y descarta el campo que no corresponde a la modalidad. */
    protected function normalizeInterview(): void
    {
        foreach (['meeting_url', 'location', 'notes'] as $field) {
            if (is_string($this->input($field))) {
                $value = trim($this->input($field));
                $this->merge([$field => $value === '' ? null : $value]);
            }
        }

        match ($this->input('modality')) {
            Interview::VIRTUAL => $this->merge(['location' => null]),
            Interview::IN_PERSON => $this->merge(['meeting_url' => null]),
            default => null,
        };
    }

    /** Campos listos para guardar en Interview. */
    public function interviewData(): array
    {
        return [
            'modality' => $this->validated('modality'),
            'scheduled_at' => $this->date('scheduled_at'),
            'meeting_url' => $this->validated('meeting_url'),
            'location' => $this->validated('location'),
            'notes' => $this->validated('notes'),
        ];
    }
}
