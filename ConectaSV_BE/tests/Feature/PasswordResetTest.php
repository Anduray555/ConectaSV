<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\UserRole;
use App\Notifications\ResetPasswordNotification;
use Database\Seeders\CatalogSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class PasswordResetTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(CatalogSeeder::class);
        // Notification::fake(): no se envía nada; se guarda para revisarlo en el test.
        Notification::fake();
    }

    private function makeUser(array $attributes = []): User
    {
        return User::createWithRole(array_merge([
            'first_name' => 'Ana', 'first_surname' => 'López',
            'email' => 'ana@ues.edu.sv', 'password' => 'vieja1234',
        ], $attributes), UserRole::STUDENT);
    }

    /** Pide el enlace y devuelve el token que llegó en el correo. */
    private function requestToken(User $user): string
    {
        $this->postJson('/api/auth/forgot-password', ['email' => $user->email])->assertOk();

        $token = null;
        Notification::assertSentTo($user, ResetPasswordNotification::class, function ($n) use (&$token) {
            $token = $n->token;

            return true;
        });

        return $token;
    }

    private function resetBody(string $token, array $overrides = []): array
    {
        return array_merge([
            'token' => $token, 'email' => 'ana@ues.edu.sv',
            'password' => 'nueva12345', 'password_confirmation' => 'nueva12345',
        ], $overrides);
    }

    // ---------- Pedir el enlace ----------

    public function test_sends_the_link_with_a_frontend_url(): void
    {
        $user = $this->makeUser();

        // Mayúsculas y espacios no importan: el correo se normaliza.
        $this->postJson('/api/auth/forgot-password', ['email' => '  ANA@ues.edu.sv '])->assertOk();

        Notification::assertSentTo($user, ResetPasswordNotification::class, function ($notification) use ($user) {
            $mail = $notification->toMail($user);

            return str_starts_with($mail->actionUrl, config('app.frontend_url').'/restablecer-password?token=')
                && str_contains($mail->actionUrl, 'email=ana%40ues.edu.sv');
        });
        $this->assertDatabaseHas('password_reset_tokens', ['email' => 'ana@ues.edu.sv']);
    }

    public function test_same_answer_for_unknown_and_inactive_accounts(): void
    {
        // createWithRole() no recibe is_active: se desactiva después, como lo haría el owner o el admin.
        $this->makeUser(['email' => 'inactiva@ues.edu.sv'])->update(['is_active' => false]);

        $known = $this->postJson('/api/auth/forgot-password', ['email' => 'inactiva@ues.edu.sv'])->assertOk()->json('message');
        $unknown = $this->postJson('/api/auth/forgot-password', ['email' => 'nadie@ues.edu.sv'])->assertOk()->json('message');

        $this->assertSame($known, $unknown);
        Notification::assertNothingSent();
    }

    public function test_forgot_password_validation(): void
    {
        $this->postJson('/api/auth/forgot-password', ['email' => 'no-es-correo'])
            ->assertUnprocessable()->assertJsonValidationErrors('email');
    }

    // ---------- Restablecer ----------

    public function test_resets_the_password_and_closes_every_session(): void
    {
        $user = $this->makeUser();
        $user->createToken('celular');
        $this->openSessionElsewhere($user, 'sesion-de-la-laptop');

        $token = $this->requestToken($user);

        $this->postJson('/api/auth/reset-password', $this->resetBody($token))->assertOk();

        $user->refresh();
        $this->assertTrue(Hash::check('nueva12345', $user->password));
        $this->assertSame(0, $user->tokens()->count());
        $this->assertDatabaseMissing('sessions', ['user_id' => $user->id]);

        // La contraseña nueva sirve para entrar; la vieja ya no.
        $this->postJson('/api/auth/login', ['email' => 'ana@ues.edu.sv', 'password' => 'nueva12345'])->assertOk();
        $this->postJson('/api/auth/login', ['email' => 'ana@ues.edu.sv', 'password' => 'vieja1234'])->assertUnprocessable();
    }

    public function test_link_works_only_once(): void
    {
        $user = $this->makeUser();
        $token = $this->requestToken($user);

        $this->postJson('/api/auth/reset-password', $this->resetBody($token))->assertOk();
        $this->postJson('/api/auth/reset-password', $this->resetBody($token, [
            'password' => 'otra123456', 'password_confirmation' => 'otra123456',
        ]))->assertUnprocessable()->assertJsonValidationErrors('token');
    }

    public function test_expired_or_wrong_token_is_rejected(): void
    {
        $user = $this->makeUser();
        $token = $this->requestToken($user);

        // Token inventado.
        $this->postJson('/api/auth/reset-password', $this->resetBody('token-falso'))
            ->assertUnprocessable()->assertJsonValidationErrors('token');

        // Token correcto pero de otro correo.
        $this->postJson('/api/auth/reset-password', $this->resetBody($token, ['email' => 'otra@ues.edu.sv']))
            ->assertUnprocessable()->assertJsonValidationErrors('token');

        // Token correcto, pero pasaron más de 60 minutos.
        $this->travel(61)->minutes();
        $this->postJson('/api/auth/reset-password', $this->resetBody($token))
            ->assertUnprocessable()->assertJsonValidationErrors('token');

        $this->assertTrue(Hash::check('vieja1234', $user->fresh()->password));
    }

    public function test_reset_password_validation(): void
    {
        $this->postJson('/api/auth/reset-password', [
            'token' => 'x', 'email' => 'ana@ues.edu.sv', 'password' => 'corta', 'password_confirmation' => 'otra',
        ])->assertUnprocessable()->assertJsonValidationErrors('password');
    }
}
