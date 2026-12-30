<?php

namespace Tests\Feature;

use App\Models\Application;
use App\Models\Company;
use App\Models\Conversation;
use App\Models\Offer;
use App\Models\User;
use Database\Seeders\CareerSeeder;
use Database\Seeders\CatalogSeeder;
use Database\Seeders\DemoSeeder;
use Database\Seeders\StudyAreaSeeder;
use Database\Seeders\TagCategorySeeder;
use Database\Seeders\TagSeeder;
use Database\Seeders\UniversitySeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

// El seeder de la demo se corre en otro equipo justo antes de presentar: este test asegura que
// funcione con los catálogos actuales y que se pueda repetir sin duplicar nada.
class DemoSeederTest extends TestCase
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

    protected function tearDown(): void
    {
        $this->demoPassword(null);
        parent::tearDown();
    }

    // env() lee primero $_SERVER y $_ENV (donde Laravel carga el .env) y después getenv(): con solo
    // putenv() el test dependería de si el .env de este equipo tiene DEMO_PASSWORD.
    private function demoPassword(?string $value): void
    {
        foreach ([&$_SERVER, &$_ENV] as &$vars) {
            if ($value === null) {
                unset($vars['DEMO_PASSWORD']);
            } else {
                $vars['DEMO_PASSWORD'] = $value;
            }
        }
        putenv($value === null ? 'DEMO_PASSWORD' : "DEMO_PASSWORD={$value}");
    }

    public function test_demo_seeder_creates_the_demo_and_can_run_twice(): void
    {
        $this->demoPassword('clave-de-prueba');

        $this->seed(DemoSeeder::class);
        $this->seed(DemoSeeder::class);

        $this->assertSame(18, User::where('email', 'like', '%.demo')->count());
        $this->assertSame(5, Company::count());
        $this->assertSame(12, Offer::count());
        $this->assertSame(22, Application::count());
        $this->assertSame(1, Conversation::count());
        $this->assertSame(1, Company::where('status', Company::PENDING)->count());

        // Las cuentas protagonistas pueden iniciar sesión con DEMO_PASSWORD.
        $this->postJson('/api/auth/login', ['email' => 'sofia.ramirez@ues.demo', 'password' => 'clave-de-prueba'])->assertOk();
    }

    public function test_without_demo_password_it_creates_nothing(): void
    {
        $this->demoPassword(null);
        $this->seed(DemoSeeder::class);

        $this->assertSame(0, User::count());
    }
}
