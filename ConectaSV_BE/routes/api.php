<?php

use App\Http\Controllers\Admin\CatalogController as AdminCatalogController;
use App\Http\Controllers\Admin\CompanyController as AdminCompanyController;
use App\Http\Controllers\Admin\UserController as AdminUserController;
use App\Http\Controllers\Account\AvatarController;
use App\Http\Controllers\Auth\AuthController;
use App\Http\Controllers\Auth\InvitationAcceptController;
use App\Http\Controllers\Auth\PasswordResetController;
use App\Http\Controllers\Company\ApplicationController as CompanyApplicationController;
use App\Http\Controllers\Company\CompanyLogoController;
use App\Http\Controllers\Company\CompanyOnboardingController;
use App\Http\Controllers\Company\InvitationController;
use App\Http\Controllers\Company\MemberController;
use App\Http\Controllers\Company\OfferController as CompanyOfferController;
use App\Http\Controllers\Company\ReviewRequestController;
use App\Http\Controllers\Company\SummaryController as CompanySummaryController;
use App\Http\Controllers\CatalogController;
use App\Http\Controllers\Student\ApplicationController as StudentApplicationController;
use App\Http\Controllers\Student\OfferController as StudentOfferController;
use App\Http\Controllers\Student\OnboardingController;
use App\Http\Controllers\Student\StudentTagController;
use Illuminate\Support\Facades\Route;

Route::get('/ping', fn () => response()->json([
    'app' => 'ConectaSV API',
    'status' => 'ok',
]));

Route::get('/universities', [CatalogController::class, 'universities']);
Route::get('/universities/{university}/careers', [CatalogController::class, 'careers']);
Route::get('/sectors', [CatalogController::class, 'sectors']);
Route::get('/offer-types', [CatalogController::class, 'offerTypes']);
Route::get('/tags', [CatalogController::class, 'tags']);

Route::prefix('auth')->group(function () {
    // spa.session: estas rutas inician sesión, y la sesión solo existe para el frontend.
    Route::post('/register/student', [AuthController::class, 'registerStudent'])->middleware('spa.session');
    Route::post('/register/company', [AuthController::class, 'registerCompany'])->middleware('spa.session');
    Route::post('/login', [AuthController::class, 'login'])->middleware(['throttle:5,1', 'spa.session']);

    // Recuperación de contraseña (públicas). throttle: evita usar el formulario para
    // enviar correos masivos o probar tokens al azar.
    Route::post('/forgot-password', [PasswordResetController::class, 'forgot'])->middleware('throttle:5,1');
    Route::post('/reset-password', [PasswordResetController::class, 'reset'])->middleware('throttle:10,1');

    Route::middleware('auth:sanctum')->group(function () {
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::get('/me', [AuthController::class, 'me']);
    });
});

// Cuenta propia (cualquier rol): foto de perfil.
Route::prefix('me')->middleware('auth:sanctum')->group(function () {
    Route::post('/avatar', [AvatarController::class, 'store']);
    Route::delete('/avatar', [AvatarController::class, 'destroy']);
});

// Empresa, solo owner: logo, invitaciones y la pantalla "Invita a tu equipo".
Route::prefix('company')->middleware(['auth:sanctum', 'role:company', 'company.owner'])->group(function () {
    Route::post('/logo', [CompanyLogoController::class, 'store']);
    Route::delete('/logo', [CompanyLogoController::class, 'destroy']);

    Route::get('/invitations', [InvitationController::class, 'index']);
    // throttle: máximo 20 invitaciones por minuto (cada una puede enviar un correo).
    Route::post('/invitations', [InvitationController::class, 'store'])->middleware('throttle:20,1');
    Route::delete('/invitations/{invitation}', [InvitationController::class, 'destroy']);

    Route::post('/onboarding', CompanyOnboardingController::class);

    // Empresa rechazada: corrige sus datos y vuelve a quedar pendiente.
    Route::post('/review-request', ReviewRequestController::class);

    Route::get('/members', [MemberController::class, 'index']);
    Route::patch('/members/{member}/status', [MemberController::class, 'updateStatus']);
});

// Ofertas de la empresa: owner y reclutadores. Publicar exige empresa aprobada
// (lo revisa el controlador, porque los borradores sí se permiten a empresas pendientes).
Route::prefix('company/offers')->middleware(['auth:sanctum', 'role:company'])->controller(CompanyOfferController::class)->group(function () {
    Route::get('/', 'index');
    Route::post('/', 'store');
    Route::get('/{offer}', 'show');
    Route::put('/{offer}', 'update');
    Route::patch('/{offer}/status', 'updateStatus');
    Route::delete('/{offer}', 'destroy');
});

// Candidatos (postulaciones) de la empresa: owner y reclutadores.
Route::prefix('company/applications')->middleware(['auth:sanctum', 'role:company'])->controller(CompanyApplicationController::class)->group(function () {
    Route::get('/', 'index');
    Route::get('/{application}', 'show');
    Route::patch('/{application}/status', 'updateStatus');
});

// KPIs del dashboard de la empresa (owner y reclutadores).
Route::get('/company/summary', CompanySummaryController::class)->middleware(['auth:sanctum', 'role:company']);

// Invitaciones, PÚBLICAS: quien abre el link aún no tiene cuenta.
// throttle: evita que alguien pruebe tokens al azar.
Route::prefix('invitations')->middleware('throttle:20,1')->group(function () {
    Route::get('/{token}', [InvitationAcceptController::class, 'show']);
    Route::post('/{token}/accept', [InvitationAcceptController::class, 'accept'])->middleware('spa.session');
});

// Estudiante: requiere sesión y rol student.
Route::prefix('student')->middleware(['auth:sanctum', 'role:student'])->group(function () {
    Route::get('/tags', [StudentTagController::class, 'index']);
    Route::put('/tags', [StudentTagController::class, 'update']);
    Route::post('/onboarding', OnboardingController::class);

    // Explorar: ofertas publicadas con su compatibilidad.
    Route::get('/offers', [StudentOfferController::class, 'index']);

    // Postulaciones: postular, ver las propias y retirarse.
    Route::get('/applications', [StudentApplicationController::class, 'index']);
    Route::post('/applications', [StudentApplicationController::class, 'store'])->middleware('throttle:30,1');
    Route::patch('/applications/{application}/withdraw', [StudentApplicationController::class, 'withdraw']);
});

// Panel de administración: requiere sesión (auth:sanctum) y rol admin (role:admin).
Route::prefix('admin')->middleware(['auth:sanctum', 'role:admin'])->group(function () {
    Route::get('/summary', [AdminUserController::class, 'summary']);
    Route::get('/users', [AdminUserController::class, 'index']);
    Route::post('/users', [AdminUserController::class, 'store']);
    Route::get('/users/{user}', [AdminUserController::class, 'show']);
    Route::put('/users/{user}', [AdminUserController::class, 'update']);
    Route::patch('/users/{user}/status', [AdminUserController::class, 'updateStatus']);

    // Revisión de empresas: una empresa nueva queda pendiente hasta que se aprueba.
    Route::get('/companies', [AdminCompanyController::class, 'index']);
    Route::patch('/companies/{company}/review', [AdminCompanyController::class, 'review']);

    // Catálogos: universidades -> carreras, sectores y tags.
    Route::prefix('catalogs')->controller(AdminCatalogController::class)->group(function () {
        Route::get('/universities', 'universities');
        Route::post('/universities', 'storeUniversity');
        Route::put('/universities/{university}', 'updateUniversity');
        Route::delete('/universities/{university}', 'destroyUniversity');

        Route::get('/universities/{university}/careers', 'careers');
        Route::post('/universities/{university}/careers', 'storeCareer');
        Route::put('/careers/{career}', 'updateCareer');
        Route::delete('/careers/{career}', 'destroyCareer');
        Route::get('/study-areas', 'studyAreas');

        Route::get('/sectors', 'sectors');
        Route::post('/sectors', 'storeSector');
        Route::put('/sectors/{sector}', 'updateSector');
        Route::delete('/sectors/{sector}', 'destroySector');

        Route::get('/tags', 'tags');
        Route::post('/tags', 'storeTag');
        Route::put('/tags/{tag}', 'updateTag');
        Route::delete('/tags/{tag}', 'destroyTag');
    });
});