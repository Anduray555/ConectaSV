<?php

namespace App\Models;

use App\Notifications\ResetPasswordNotification;
use App\Support\PublicImage;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    // Notifiable: permite $user->notify(...), que usa el correo de recuperación de contraseña.
    use HasApiTokens, Notifiable;

    protected static function booted(): void
    {
        // Si se elimina al owner de una empresa, otro miembro la hereda; si no queda nadie,
        // se elimina la empresa. (Si se borra directo en la base de datos esto no corre:
        // lo cubre la limpieza de cada hora de Company::prunable.)
        static::deleting(function (User $user) {
            $member = $user->companyMember;

            if ($member?->isOwner()) {
                $member->company->handOverFrom($member);
            }
        });
    }

    protected $fillable = [
        'role_id',
        'first_name',
        'second_name',
        'first_surname',
        'second_surname',
        'email',
        'password',
        'is_active',
        'avatar_path',
    ];

    protected $hidden = ['password'];

    protected function casts(): array
    {
        return [
            'password' => 'hashed',
            'is_active' => 'boolean',
        ];
    }

    /**
     * Crea un usuario con un rol (UserRole::STUDENT, COMPANY o ADMIN) a partir de datos ya
     * validados. Lo usan el registro y la aceptación de invitaciones.
     * La contraseña se guarda tal cual: el cast "hashed" la encripta al guardar.
     */
    public static function createWithRole(array $data, string $roleName): self
    {
        return self::create([
            'role_id' => UserRole::where('name', $roleName)->firstOrFail()->id,
            'first_name' => $data['first_name'],
            'second_name' => $data['second_name'] ?? null,
            'first_surname' => $data['first_surname'],
            'second_surname' => $data['second_surname'] ?? null,
            'email' => $data['email'],
            'password' => $data['password'],
        ]);
    }

    public function role(): BelongsTo
    {
        return $this->belongsTo(UserRole::class);
    }

    public function studentProfile(): HasOne
    {
        return $this->hasOne(StudentProfile::class);
    }

    public function companyMember(): HasOne
    {
        return $this->hasOne(CompanyMember::class);
    }

    /**
     * Laravel llama a este método cuando el Password Broker necesita enviar el enlace.
     * Se sobrescribe para usar nuestro correo en español con link al frontend.
     */
    public function sendPasswordResetNotification($token): void
    {
        $this->notify(new ResetPasswordNotification($token));
    }

    /** Nombres y apellidos, sin los que estén vacíos. */
    public function fullName(): string
    {
        return collect([$this->first_name, $this->second_name, $this->first_surname, $this->second_surname])->filter()->implode(' ');
    }

    /** URL pública de la foto de perfil, o null si no tiene. */
    public function avatarUrl(): ?string
    {
        return PublicImage::url($this->avatar_path);
    }
}
