<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Career;
use App\Models\Sector;
use App\Models\StudyArea;
use App\Models\Tag;
use App\Models\TagCategory;
use App\Models\University;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Catálogos editables desde el panel admin (auth:sanctum + role:admin):
 *   - universidades y sus carreras (cascada universidad -> carrera)
 *   - sectores de empresa
 *   - tags (dentro de las categorías que ya existen)
 *
 * Los tipos de oferta y las categorías de tags no se editan aquí: la lógica del sistema
 * depende de ellos. Un registro solo se puede borrar si nada lo usa; si no, responde 409
 * con un mensaje que explica cuántos registros dependen de él.
 */
class CatalogController extends Controller
{
    private const ATTRIBUTES = [
        'name' => 'nombre',
        'short_name' => 'siglas',
        'study_area_id' => 'área de estudio',
        'tag_category_id' => 'categoría',
    ];

    // ── Universidades ──────────────────────────────────────────────

    /** GET /api/admin/catalogs/universities */
    public function universities(): JsonResponse
    {
        $universities = University::withCount(['careers', 'studentProfiles as students_count'])
            ->orderBy('name')
            ->get(['id', 'name', 'short_name']);

        return response()->json(['data' => $universities]);
    }

    /** POST /api/admin/catalogs/universities */
    public function storeUniversity(Request $request): JsonResponse
    {
        $university = University::create($this->validateUniversity($request));

        return response()->json(['data' => $this->universityWithCounts($university)], 201);
    }

    /** PUT /api/admin/catalogs/universities/{university} */
    public function updateUniversity(Request $request, University $university): JsonResponse
    {
        $university->update($this->validateUniversity($request, $university));

        return response()->json(['data' => $this->universityWithCounts($university)]);
    }

    /** DELETE /api/admin/catalogs/universities/{university} — borra también sus carreras. */
    public function destroyUniversity(University $university): JsonResponse
    {
        $students = $university->studentProfiles()->count();
        if ($students > 0) {
            return $this->inUse("No se puede eliminar: {$students} ".($students === 1 ? 'estudiante pertenece' : 'estudiantes pertenecen').' a esta universidad.');
        }

        $university->delete(); // la FK borra sus carreras (cascade)

        return response()->json(null, 204);
    }

    // ── Carreras ───────────────────────────────────────────────────

    /** GET /api/admin/catalogs/universities/{university}/careers */
    public function careers(University $university): JsonResponse
    {
        $careers = $university->careers()
            ->with('studyArea:id,name')
            ->withCount('studentProfiles as students_count')
            ->orderBy('name')
            ->get(['id', 'university_id', 'study_area_id', 'name']);

        return response()->json(['data' => $careers]);
    }

    /** GET /api/admin/catalogs/study-areas — opciones para el área de una carrera. */
    public function studyAreas(): JsonResponse
    {
        return response()->json(['data' => StudyArea::orderBy('name')->get(['id', 'name'])]);
    }

    /** POST /api/admin/catalogs/universities/{university}/careers */
    public function storeCareer(Request $request, University $university): JsonResponse
    {
        $career = $university->careers()->create($this->validateCareer($request, $university));

        return response()->json(['data' => $this->careerWithCounts($career)], 201);
    }

    /** PUT /api/admin/catalogs/careers/{career} */
    public function updateCareer(Request $request, Career $career): JsonResponse
    {
        $career->update($this->validateCareer($request, $career->university, $career));

        return response()->json(['data' => $this->careerWithCounts($career)]);
    }

    /** DELETE /api/admin/catalogs/careers/{career} */
    public function destroyCareer(Career $career): JsonResponse
    {
        $students = $career->studentProfiles()->count();
        if ($students > 0) {
            return $this->inUse("No se puede eliminar: {$students} ".($students === 1 ? 'estudiante estudia' : 'estudiantes estudian').' esta carrera.');
        }

        $career->delete();

        return response()->json(null, 204);
    }

    // ── Sectores ───────────────────────────────────────────────────

    /** GET /api/admin/catalogs/sectors */
    public function sectors(): JsonResponse
    {
        return response()->json(['data' => Sector::withCount('companies')->orderBy('name')->get(['id', 'name'])]);
    }

    /** POST /api/admin/catalogs/sectors */
    public function storeSector(Request $request): JsonResponse
    {
        $sector = Sector::create($this->validateName($request, 'sectors'));

        return response()->json(['data' => $sector->loadCount('companies')], 201);
    }

    /** PUT /api/admin/catalogs/sectors/{sector} */
    public function updateSector(Request $request, Sector $sector): JsonResponse
    {
        $sector->update($this->validateName($request, 'sectors', $sector->id));

        return response()->json(['data' => $sector->loadCount('companies')]);
    }

    /** DELETE /api/admin/catalogs/sectors/{sector} */
    public function destroySector(Sector $sector): JsonResponse
    {
        $companies = $sector->companies()->count();
        if ($companies > 0) {
            return $this->inUse("No se puede eliminar: {$companies} ".($companies === 1 ? 'empresa usa' : 'empresas usan').' este sector.');
        }

        $sector->delete();

        return response()->json(null, 204);
    }

    // ── Tags ───────────────────────────────────────────────────────

    /** GET /api/admin/catalogs/tags — categorías con sus tags y cuántos estudiantes usan cada uno. */
    public function tags(): JsonResponse
    {
        $categories = TagCategory::with([
            'tags' => fn ($q) => $q->withCount('studentProfiles as students_count')->orderBy('name'),
        ])->orderBy('id')->get(['id', 'name']);

        return response()->json(['data' => $categories]);
    }

    /** POST /api/admin/catalogs/tags */
    public function storeTag(Request $request): JsonResponse
    {
        $tag = Tag::create($this->validateTag($request));

        return response()->json(['data' => $tag->loadCount('studentProfiles as students_count')], 201);
    }

    /** PUT /api/admin/catalogs/tags/{tag} */
    public function updateTag(Request $request, Tag $tag): JsonResponse
    {
        $tag->update($this->validateTag($request, $tag));

        return response()->json(['data' => $tag->loadCount('studentProfiles as students_count')]);
    }

    /** DELETE /api/admin/catalogs/tags/{tag} */
    public function destroyTag(Tag $tag): JsonResponse
    {
        $students = $tag->studentProfiles()->count();
        if ($students > 0) {
            return $this->inUse("No se puede eliminar: {$students} ".($students === 1 ? 'estudiante lo tiene' : 'estudiantes lo tienen').' en su perfil.');
        }

        $offers = $tag->offers()->count();
        if ($offers > 0) {
            return $this->inUse("No se puede eliminar: {$offers} ".($offers === 1 ? 'oferta lo pide' : 'ofertas lo piden').'.');
        }

        $tag->delete();

        return response()->json(null, 204);
    }

    // ── Validación y utilidades ────────────────────────────────────

    private function validateUniversity(Request $request, ?University $university = null): array
    {
        $this->trimInputs($request, ['name', 'short_name']);
        if (is_string($request->short_name)) {
            $request->merge(['short_name' => mb_strtoupper($request->short_name)]);
        }

        return $request->validate([
            'name' => ['required', 'string', 'max:255', Rule::unique('universities', 'name')->ignore($university?->id)],
            'short_name' => ['required', 'string', 'max:10'],
        ], [], self::ATTRIBUTES);
    }

    private function validateCareer(Request $request, University $university, ?Career $career = null): array
    {
        $this->trimInputs($request, ['name']);

        return $request->validate([
            'name' => [
                'required', 'string', 'max:255',
                Rule::unique('careers', 'name')->where('university_id', $university->id)->ignore($career?->id),
            ],
            'study_area_id' => ['nullable', 'integer', 'exists:study_areas,id'],
        ], ['name.unique' => 'Esta universidad ya tiene una carrera con ese nombre.'], self::ATTRIBUTES);
    }

    private function validateName(Request $request, string $table, ?int $ignoreId = null): array
    {
        $this->trimInputs($request, ['name']);

        return $request->validate([
            'name' => ['required', 'string', 'max:255', Rule::unique($table, 'name')->ignore($ignoreId)],
        ], [], self::ATTRIBUTES);
    }

    private function validateTag(Request $request, ?Tag $tag = null): array
    {
        $this->trimInputs($request, ['name']);
        // El slug se deriva del nombre: "Diseño UX" -> "diseno-ux".
        $request->merge(['slug' => Str::slug((string) $request->input('name'))]);

        return $request->validate([
            'name' => ['required', 'string', 'max:100', Rule::unique('tags', 'name')->ignore($tag?->id)],
            'slug' => [Rule::unique('tags', 'slug')->ignore($tag?->id)],
            'tag_category_id' => ['required', 'integer', 'exists:tag_categories,id'],
        ], ['slug.unique' => 'Ya existe un tag muy parecido a este nombre.'], self::ATTRIBUTES);
    }

    private function trimInputs(Request $request, array $fields): void
    {
        foreach ($fields as $field) {
            if (is_string($request->input($field))) {
                $request->merge([$field => trim($request->input($field))]);
            }
        }
    }

    private function universityWithCounts(University $university): University
    {
        return $university->loadCount(['careers', 'studentProfiles as students_count']);
    }

    private function careerWithCounts(Career $career): Career
    {
        return $career->load('studyArea:id,name')->loadCount('studentProfiles as students_count');
    }

    private function inUse(string $message): JsonResponse
    {
        return response()->json(['message' => $message], 409);
    }
}
