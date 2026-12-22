<?php

namespace App\Http\Requests\Company;

use App\Models\Application;
use App\Models\Offer;
use App\Models\OfferType;
use App\Support\Departments;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Crear o editar una oferta (POST/PUT /api/company/offers).
 * Reglas según el tipo:
 *   - Empleo: horas por semana obligatorias; sin total de horas; fecha de fin opcional.
 *   - Práctica y servicio social: total de horas y fecha de fin obligatorios; horas/semana opcionales.
 *   - Servicio social: sin salario (se ignora si llega).
 *   - Remoto: sin departamento ni municipio.
 *   - Servicio social: tipo de seguimiento obligatorio (bitácora o entregables), que se puede
 *     cambiar mientras no haya seleccionados. En empleos y prácticas se guarda null.
 * Al editar, los cupos no pueden ser menos que los candidatos ya seleccionados.
 * `publish: true` guarda y publica en el mismo paso (requiere empresa aprobada).
 */
class SaveOfferRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // auth:sanctum + role:company ya lo revisan; el controlador revisa la empresa.
    }

    /** Nombre del tipo elegido (Trabajo, Práctica, Servicio Social) o null si no es válido. */
    public function typeName(): ?string
    {
        return OfferType::whereKey($this->input('offer_type_id'))->value('name');
    }

    /** Al editar: candidatos ya seleccionados, que son el mínimo de cupos posible. */
    private function selectedCount(): int
    {
        $offer = $this->route('offer');

        return $offer instanceof Offer
            ? $offer->applications()->inStates(Application::PLACED)->count()
            : 0;
    }

    public function rules(): array
    {
        $type = $this->typeName();
        $isJob = $type === OfferType::JOB;
        $isRemote = $this->input('modality') === 'remoto';

        return [
            'title' => ['required', 'string', 'max:150'],
            'description' => ['required', 'string', 'max:5000'],
            'offer_type_id' => ['required', 'integer', 'exists:offer_types,id'],
            'modality' => ['required', Rule::in(Offer::MODALITIES)],
            'department' => [$isRemote ? 'nullable' : 'required', Rule::in(Departments::ALL)],
            'municipality' => ['nullable', 'string', 'max:80'],
            'salary' => ['nullable', 'numeric', 'min:0', 'max:99999'],
            'hours_per_week' => [$isJob ? 'required' : 'nullable', 'integer', 'min:1', 'max:60'],
            'total_hours' => [$type && ! $isJob ? 'required' : 'nullable', 'integer', 'min:1', 'max:2000'],
            'tracking_type' => [
                $type === OfferType::SOCIAL_SERVICE ? 'required' : 'nullable',
                Rule::in(Offer::TRACKING_TYPES),
                function (string $attribute, mixed $value, \Closure $fail) {
                    $offer = $this->route('offer');
                    if ($offer instanceof Offer && $offer->tracking_type !== null && $value !== $offer->tracking_type && $this->selectedCount() > 0) {
                        $fail('Ya hay estudiantes seleccionados en esta oferta: el tipo de seguimiento no se puede cambiar.');
                    }
                },
            ],
            // Fechas YYYY-MM-DD con año de 4 cifras (evita años como 20266 al teclear) y un
            // horizonte razonable: la convocatoria y el inicio, a más tardar en un año; el periodo,
            // de hasta 3 años. Lo más lejano casi siempre es un error de dedo.
            'start_date' => ['required', 'date_format:Y-m-d', 'before_or_equal:'.today()->addYear()->toDateString()],
            'end_date' => [$type && ! $isJob ? 'required' : 'nullable', 'date_format:Y-m-d', 'after:start_date', 'before_or_equal:'.$this->maxEndDate()],
            'application_deadline' => ['required', 'date_format:Y-m-d', 'after_or_equal:today', 'before_or_equal:start_date'],
            'slots' => ['required', 'integer', 'min:'.max(1, $this->selectedCount()), 'max:500'],
            'tags' => ['required', 'array', 'min:1', 'max:15'],
            'tags.*' => ['integer', 'distinct', 'exists:tags,id'],
            'publish' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * Una oferta con tareas (entregables) no puede quedar sin sitio para ellas: ni menos horas que
     * las asignadas, ni un periodo que las deje fuera, ni otro tipo de seguimiento.
     */
    public function after(): array
    {
        return [function (Validator $validator) {
            $offer = $this->route('offer');
            if (! $offer instanceof Offer || $validator->errors()->isNotEmpty()) {
                return;
            }
            $tasks = $offer->tasks()->get();
            if ($tasks->isEmpty()) {
                return;
            }

            if ($this->input('tracking_type') !== Offer::TRACKING_DELIVERABLES) {
                $field = $this->typeName() === OfferType::SOCIAL_SERVICE ? 'tracking_type' : 'offer_type_id';
                $validator->errors()->add($field, 'Esta oferta ya tiene tareas en Seguimiento: bórralas antes de cambiar esto.');

                return;
            }
            $assigned = (float) $tasks->sum('hours');
            if ((float) $this->input('total_hours') < $assigned) {
                $validator->errors()->add('total_hours', "Las tareas de Seguimiento ya suman {$assigned} h: el total no puede ser menor.");
            }
            $first = $tasks->min('start_date');
            if ($this->input('start_date') > $first->toDateString()) {
                $validator->errors()->add('start_date', "Hay una tarea de Seguimiento que empieza el {$first->format('d/m/Y')}.");
            }
            $last = $tasks->max('end_date');
            if ($this->input('end_date') < $last->toDateString()) {
                $validator->errors()->add('end_date', "Hay una tarea de Seguimiento que termina el {$last->format('d/m/Y')}.");
            }
        }];
    }

    public function messages(): array
    {
        return [
            'hours_per_week.required' => 'Indica cuántas horas por semana son.',
            'total_hours.required' => 'Indica el total de horas a cumplir.',
            'tracking_type.required' => 'Elige cómo se dará seguimiento al servicio social.',
            'tracking_type.in' => 'Elige bitácora de horas o entregables.',
            'end_date.required' => 'Indica cuándo termina.',
            'end_date.after' => 'La fecha de fin debe ser posterior a la de inicio.',
            'application_deadline.after_or_equal' => 'La fecha límite no puede estar en el pasado.',
            'application_deadline.before_or_equal' => 'La fecha límite debe ser antes del inicio (o el mismo día).',
            'start_date.before_or_equal' => 'El inicio no puede ser en más de un año.',
            'end_date.before_or_equal' => 'El periodo no puede durar más de 3 años.',
            '*.date_format' => 'Usa una fecha válida.',
            'department.required' => 'Elige el departamento (o marca la oferta como remota).',
            'tags.required' => 'Elige al menos una habilidad.',
            'tags.min' => 'Elige al menos una habilidad.',
            ...($this->selectedCount() > 0 ? ['slots.min' => 'Ya seleccionaste :min candidatos; los cupos no pueden ser menos.'] : []),
        ];
    }

    public function attributes(): array
    {
        return [
            'title' => 'título', 'description' => 'descripción', 'offer_type_id' => 'tipo',
            'modality' => 'modalidad', 'department' => 'departamento', 'municipality' => 'municipio',
            'salary' => 'salario', 'hours_per_week' => 'horas por semana', 'total_hours' => 'total de horas',
            'tracking_type' => 'tipo de seguimiento',
            'start_date' => 'fecha de inicio', 'end_date' => 'fecha de fin',
            'application_deadline' => 'fecha límite', 'slots' => 'cupos', 'tags' => 'habilidades',
        ];
    }

    /** Fin del periodo: hasta 3 años después del inicio (si el inicio no es válido, desde hoy). */
    private function maxEndDate(): string
    {
        try {
            $start = Carbon::createFromFormat('Y-m-d', (string) $this->input('start_date'));
        } catch (\Throwable) {
            $start = today();
        }

        return $start->addYears(3)->toDateString();
    }

    protected function prepareForValidation(): void
    {
        foreach (['title', 'description', 'municipality'] as $field) {
            if (is_string($this->input($field))) {
                $this->merge([$field => trim($this->input($field))]);
            }
        }

        // Lo que no aplica se limpia en vez de rechazarse.
        $type = $this->typeName();
        if ($this->input('modality') === 'remoto') {
            $this->merge(['department' => null, 'municipality' => null]);
        }
        if ($type === OfferType::SOCIAL_SERVICE) {
            $this->merge(['salary' => null]);
        } else {
            $this->merge(['tracking_type' => null]); // solo el servicio social tiene seguimiento
        }
        if ($type === OfferType::JOB) {
            $this->merge(['total_hours' => null]);
        }
        if ($this->input('municipality') === '') {
            $this->merge(['municipality' => null]);
        }
    }

    /** Datos listos para guardar en la tabla offers (sin tags ni publish). */
    public function offerData(): array
    {
        return collect($this->validated())->except(['tags', 'publish'])->all();
    }
}
