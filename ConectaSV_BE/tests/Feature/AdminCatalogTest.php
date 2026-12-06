<?php

namespace Tests\Feature;

use App\Models\Career;
use App\Models\Company;
use App\Models\Sector;
use App\Models\StudyArea;
use App\Models\Tag;
use App\Models\TagCategory;
use App\Models\University;
use App\Models\User;
use App\Models\UserRole;
use Database\Seeders\CareerSeeder;
use Database\Seeders\CatalogSeeder;
use Database\Seeders\StudyAreaSeeder;
use Database\Seeders\TagCategorySeeder;
use Database\Seeders\TagSeeder;
use Database\Seeders\UniversitySeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Catálogos editables desde el panel admin. */
class AdminCatalogTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([
            CatalogSeeder::class, UniversitySeeder::class, StudyAreaSeeder::class,
            TagCategorySeeder::class, TagSeeder::class, CareerSeeder::class,
        ]);
    }

    private function makeUser(string $role, string $email): User
    {
        return User::create([
            'role_id' => UserRole::where('name', $role)->firstOrFail()->id,
            'first_name' => 'Persona',
            'first_surname' => 'Prueba',
            'email' => $email,
            'password' => 'secreto123',
        ]);
    }

    private function asAdmin(): self
    {
        $admin = User::where('email', 'admin@conectasv.sv')->first() ?? $this->makeUser(UserRole::ADMIN, 'admin@conectasv.sv');

        return $this->withToken($admin->createToken('api')->plainTextToken);
    }

    /** Un estudiante de esa carrera (para probar que no se puede borrar lo que está en uso). */
    private function studentIn(Career $career): User
    {
        $user = $this->makeUser(UserRole::STUDENT, 'ana@ues.edu.sv');
        $user->studentProfile()->create([
            'university_id' => $career->university_id,
            'career_id' => $career->id,
            'student_code' => 'AA00001',
        ]);

        return $user;
    }

    public function test_only_admins_can_use_catalog_routes(): void
    {
        $token = $this->makeUser(UserRole::STUDENT, 'ana@ues.edu.sv')->createToken('api')->plainTextToken;

        $this->getJson('/api/admin/catalogs/universities')->assertUnauthorized();
        $this->withToken($token)->getJson('/api/admin/catalogs/universities')->assertForbidden();
        $this->withToken($token)->postJson('/api/admin/catalogs/sectors', ['name' => 'X'])->assertForbidden();
    }

    public function test_university_crud(): void
    {
        $id = $this->asAdmin()->postJson('/api/admin/catalogs/universities', ['name' => ' Universidad Nueva ', 'short_name' => 'un'])
            ->assertCreated()
            ->assertJsonPath('data.name', 'Universidad Nueva')
            ->assertJsonPath('data.short_name', 'UN')
            ->assertJsonPath('data.careers_count', 0)
            ->json('data.id');

        $this->asAdmin()->postJson('/api/admin/catalogs/universities', ['name' => 'Universidad Nueva', 'short_name' => 'UN'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['name']);

        $this->asAdmin()->putJson("/api/admin/catalogs/universities/{$id}", ['name' => 'Universidad Renovada', 'short_name' => 'UR'])
            ->assertOk()
            ->assertJsonPath('data.short_name', 'UR');

        // También aparece en el catálogo público que usa el registro.
        $this->getJson('/api/universities')->assertJsonFragment(['name' => 'Universidad Renovada']);

        $this->asAdmin()->deleteJson("/api/admin/catalogs/universities/{$id}")->assertNoContent();
        $this->assertNull(University::find($id));
    }

    public function test_careers_belong_to_their_university(): void
    {
        $university = University::firstOrFail();
        $area = StudyArea::firstOrFail();

        $id = $this->asAdmin()->postJson("/api/admin/catalogs/universities/{$university->id}/careers", [
            'name' => 'Licenciatura en Pruebas', 'study_area_id' => $area->id,
        ])
            ->assertCreated()
            ->assertJsonPath('data.university_id', $university->id)
            ->assertJsonPath('data.study_area.name', $area->name)
            ->json('data.id');

        // Mismo nombre en la misma universidad: no. En otra universidad: sí.
        $this->asAdmin()->postJson("/api/admin/catalogs/universities/{$university->id}/careers", ['name' => 'Licenciatura en Pruebas'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['name']);
        $other = University::where('id', '!=', $university->id)->firstOrFail();
        $this->asAdmin()->postJson("/api/admin/catalogs/universities/{$other->id}/careers", ['name' => 'Licenciatura en Pruebas'])
            ->assertCreated();

        $this->asAdmin()->getJson("/api/admin/catalogs/universities/{$university->id}/careers")
            ->assertOk()
            ->assertJsonFragment(['name' => 'Licenciatura en Pruebas']);

        $this->asAdmin()->putJson("/api/admin/catalogs/careers/{$id}", ['name' => 'Ingeniería en Pruebas', 'study_area_id' => null])
            ->assertOk()
            ->assertJsonPath('data.study_area', null);

        $this->asAdmin()->deleteJson("/api/admin/catalogs/careers/{$id}")->assertNoContent();
    }

    public function test_cannot_delete_what_students_use(): void
    {
        $career = Career::firstOrFail();
        $this->studentIn($career);

        $this->asAdmin()->deleteJson("/api/admin/catalogs/careers/{$career->id}")
            ->assertStatus(409)
            ->assertJsonPath('message', 'No se puede eliminar: 1 estudiante estudia esta carrera.');
        $this->asAdmin()->deleteJson("/api/admin/catalogs/universities/{$career->university_id}")->assertStatus(409);

        $tag = Tag::firstOrFail();
        $career->studentProfiles()->first()->tags()->attach($tag);
        $this->asAdmin()->deleteJson("/api/admin/catalogs/tags/{$tag->id}")->assertStatus(409);

        $this->assertNotNull(Career::find($career->id));
        $this->assertNotNull(Tag::find($tag->id));
    }

    public function test_sector_crud_and_in_use_protection(): void
    {
        $id = $this->asAdmin()->postJson('/api/admin/catalogs/sectors', ['name' => 'Turismo'])
            ->assertCreated()
            ->assertJsonPath('data.companies_count', 0)
            ->json('data.id');

        $this->asAdmin()->putJson("/api/admin/catalogs/sectors/{$id}", ['name' => 'Turismo y hotelería'])->assertOk();

        Company::create(['sector_id' => $id, 'name' => 'Hotel', 'contact_number' => '22901234']);
        $this->asAdmin()->deleteJson("/api/admin/catalogs/sectors/{$id}")->assertStatus(409);

        $empty = Sector::create(['name' => 'Vacío']);
        $this->asAdmin()->deleteJson("/api/admin/catalogs/sectors/{$empty->id}")->assertNoContent();
    }

    public function test_tag_crud_generates_slug(): void
    {
        $category = TagCategory::firstOrFail();

        $this->asAdmin()->getJson('/api/admin/catalogs/tags')
            ->assertOk()
            ->assertJsonPath('data.0.id', $category->id);

        $id = $this->asAdmin()->postJson('/api/admin/catalogs/tags', ['name' => 'Diseño UX Avanzado', 'tag_category_id' => $category->id])
            ->assertCreated()
            ->assertJsonPath('data.slug', 'diseno-ux-avanzado')
            ->json('data.id');

        $this->asAdmin()->postJson('/api/admin/catalogs/tags', ['name' => 'diseño ux avanzado', 'tag_category_id' => $category->id])
            ->assertUnprocessable();

        $this->asAdmin()->putJson("/api/admin/catalogs/tags/{$id}", ['name' => 'UX Research', 'tag_category_id' => $category->id])
            ->assertOk()
            ->assertJsonPath('data.slug', 'ux-research');

        $this->asAdmin()->deleteJson("/api/admin/catalogs/tags/{$id}")->assertNoContent();
    }
}
