<?php

use App\Http\Controllers\Account\AvatarController;
use App\Http\Controllers\Account\ProfileController;
use App\Http\Controllers\Admin\CatalogController as AdminCatalogController;
use App\Http\Controllers\Admin\CompanyController as AdminCompanyController;
use App\Http\Controllers\Admin\CompanyTeamController as AdminCompanyTeamController;
use App\Http\Controllers\Admin\UserController as AdminUserController;
use App\Http\Controllers\Auth\AuthController;
use App\Http\Controllers\Auth\InvitationAcceptController;
use App\Http\Controllers\Auth\PasswordResetController;
use App\Http\Controllers\CalendarController;
use App\Http\Controllers\CatalogController;
use App\Http\Controllers\Company\ApplicationController as CompanyApplicationController;
use App\Http\Controllers\Company\CandidateNoteController;
use App\Http\Controllers\Company\CompanyLogoController;
use App\Http\Controllers\Company\CompanyOnboardingController;
use App\Http\Controllers\Company\CompanyProfileController;
use App\Http\Controllers\Company\DeliveryController as CompanyDeliveryController;
use App\Http\Controllers\Company\InterviewController;
use App\Http\Controllers\Company\InvitationController;
use App\Http\Controllers\Company\MemberController;
use App\Http\Controllers\Company\OfferController as CompanyOfferController;
use App\Http\Controllers\Company\ProjectTaskController;
use App\Http\Controllers\Company\ReviewRequestController;
use App\Http\Controllers\Company\SummaryController as CompanySummaryController;
use App\Http\Controllers\Company\TeamRoleController;
use App\Http\Controllers\Company\TimeLogController as CompanyTimeLogController;
use App\Http\Controllers\Company\TrackingController as CompanyTrackingController;
use App\Http\Controllers\ConversationController;
use App\Http\Controllers\Student\ApplicationController as StudentApplicationController;
use App\Http\Controllers\Student\DeliveryController as StudentDeliveryController;
use App\Http\Controllers\Student\OfferController as StudentOfferController;
use App\Http\Controllers\Student\OnboardingController;
use App\Http\Controllers\Student\StudentTagController;
use App\Http\Controllers\Student\TimeLogController as StudentTimeLogController;
use App\Http\Controllers\Student\TrackingController as StudentTrackingController;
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
    // Perfil propio (cualquier rol). Correo y contraseña piden la contraseña actual.
    Route::put('/profile', [ProfileController::class, 'update']);
    Route::put('/email', [ProfileController::class, 'email'])->middleware('throttle:6,1');
    Route::put('/password', [ProfileController::class, 'password'])->middleware('throttle:6,1');

    Route::post('/avatar', [AvatarController::class, 'store']);
    Route::delete('/avatar', [AvatarController::class, 'destroy']);
});

// Calendario (los tres roles): eventos automáticos de cada uno. La empresa ve los que le
// permiten sus permisos de Entrevistas y Mis Ofertas (lo revisa el controlador).
Route::get('/calendar', CalendarController::class)->middleware('auth:sanctum');

// ---------- Empresa ----------
// Lo que puede hacer cada miembro lo decide su rol interno: company.can:<permiso> (ver
// App\Support\CompanyPermission). El owner tiene todos; un Miembro sin rol, ninguno.

// Solo owner: "Invita a tu equipo" tras el registro y pedir otra revisión si la rechazaron.
Route::prefix('company')->middleware(['auth:sanctum', 'role:company', 'company.owner'])->group(function () {
    Route::post('/onboarding', CompanyOnboardingController::class);

    // Empresa rechazada: corrige sus datos y vuelve a quedar pendiente.
    Route::post('/review-request', ReviewRequestController::class);
});

Route::prefix('company')->middleware(['auth:sanctum', 'role:company'])->group(function () {
    // Perfil de empresa: sus datos y el logo.
    Route::put('/profile', [CompanyProfileController::class, 'update'])->middleware('company.can:company.edit');
    Route::post('/logo', [CompanyLogoController::class, 'store'])->middleware('company.can:company.edit');
    Route::delete('/logo', [CompanyLogoController::class, 'destroy'])->middleware('company.can:company.edit');

    // Equipo. Ver miembros y roles: cualquier permiso de Equipo (hay que elegir rol al invitar).
    Route::middleware('company.can:team.invite,team.assign,team.roles')->group(function () {
        Route::get('/members', [MemberController::class, 'index']);
        Route::get('/roles', [TeamRoleController::class, 'index']);
    });

    Route::middleware('company.can:team.invite')->group(function () {
        Route::patch('/members/{member}/status', [MemberController::class, 'updateStatus']);

        Route::get('/invitations', [InvitationController::class, 'index']);
        // throttle: máximo 20 invitaciones por minuto (cada una puede enviar un correo).
        Route::post('/invitations', [InvitationController::class, 'store'])->middleware('throttle:20,1');
        Route::delete('/invitations/{invitation}', [InvitationController::class, 'destroy']);
    });

    Route::patch('/members/{member}/role', [MemberController::class, 'updateRole'])->middleware('company.can:team.assign');

    Route::middleware('company.can:team.roles')->group(function () {
        Route::post('/roles', [TeamRoleController::class, 'store']);
        Route::put('/roles/{role}', [TeamRoleController::class, 'update']);
        Route::delete('/roles/{role}', [TeamRoleController::class, 'destroy']);
    });

    // KPIs del dashboard: todo miembro, incluso sin rol (el Dashboard es de todos).
    Route::get('/summary', CompanySummaryController::class);
});

// Ofertas. Publicar exige empresa aprobada (lo revisa el controlador, porque los borradores sí
// se permiten a empresas pendientes). Crear y editar se revisan en el controlador: depende de si
// es borrador o se publica.
Route::prefix('company/offers')->middleware(['auth:sanctum', 'role:company'])->controller(CompanyOfferController::class)->group(function () {
    Route::get('/', 'index')->middleware('company.can:offers.view');
    Route::post('/', 'store')->middleware('company.can:offers.draft,offers.publish');
    Route::get('/{offer}', 'show')->middleware('company.can:offers.view');
    Route::put('/{offer}', 'update')->middleware('company.can:offers.draft,offers.publish');
    Route::patch('/{offer}/status', 'updateStatus')->middleware('company.can:offers.publish');
    Route::delete('/{offer}', 'destroy')->middleware('company.can:offers.delete');
});

// Candidatos (postulaciones) de la empresa.
Route::prefix('company/applications')->middleware(['auth:sanctum', 'role:company'])->controller(CompanyApplicationController::class)->group(function () {
    Route::get('/', 'index')->middleware('company.can:applications.view');
    Route::get('/{application}', 'show')->middleware('company.can:applications.view');
    Route::patch('/{application}/status', 'updateStatus')->middleware('company.can:applications.manage');
});

// Pestaña Entrevistas: entrevistas agendadas (la primera se da desde Candidatos) y apuntes de
// los entrevistadores, cada acción con su permiso.
Route::middleware(['auth:sanctum', 'role:company'])->prefix('company')->group(function () {
    Route::controller(InterviewController::class)->prefix('interviews')->group(function () {
        Route::get('/', 'index')->middleware('company.can:interviews.view');
        Route::get('/applications/{application}', 'show')->middleware('company.can:interviews.view');
        Route::post('/applications/{application}', 'store')->middleware('company.can:interviews.manage');
        Route::patch('/applications/{application}/status', 'decide')->middleware('company.can:interviews.manage');
        Route::put('/{interview}', 'update')->middleware('company.can:interviews.manage');
        Route::patch('/{interview}/cancel', 'cancel')->middleware('company.can:interviews.manage');
    });

    Route::controller(CandidateNoteController::class)->group(function () {
        Route::get('/interviews/applications/{application}/notes', 'index')->middleware('company.can:notes.view');
        Route::post('/interviews/applications/{application}/notes', 'store')->middleware('company.can:notes.create');
        Route::put('/notes/{note}', 'update')->middleware('company.can:notes.update');
        Route::delete('/notes/{note}', 'destroy')->middleware('company.can:notes.delete');
    });
});

// Mensajes de la empresa (bandeja compartida del equipo). La conversación la abre siempre la empresa,
// desde una postulación.
Route::prefix('company')->middleware(['auth:sanctum', 'role:company', 'company.can:messages.view'])->controller(ConversationController::class)->group(function () {
    Route::get('/conversations', 'index');
    Route::get('/conversations/unread', 'unread');
    Route::get('/conversations/{conversation}', 'show');
    Route::post('/conversations/{conversation}/read', 'read');
    Route::get('/applications/{application}/conversation', 'forApplication');

    Route::middleware(['company.can:messages.send', 'throttle:60,1'])->group(function () {
        Route::post('/conversations/{conversation}/messages', 'store');
        Route::post('/applications/{application}/messages', 'createFor');
    });
});

// Pestaña Seguimiento: proyectos de servicio social y sus seleccionados.
Route::prefix('company/tracking')->middleware(['auth:sanctum', 'role:company', 'company.can:tracking.view'])->controller(CompanyTrackingController::class)->group(function () {
    Route::get('/', 'index');
    Route::get('/{offer}', 'show');
});

// Bitácora de cada estudiante (Seguimiento, parte 2). Los borradores del estudiante no se ven aquí.
Route::prefix('company')->middleware(['auth:sanctum', 'role:company', 'company.can:tracking.view'])->controller(CompanyTimeLogController::class)->group(function () {
    Route::get('/tracking/applications/{application}', 'show');
    Route::get('/time-logs/{timeLog}/evidence', 'evidence');
    Route::patch('/time-logs/{timeLog}/validate', 'validateLog')->middleware('company.can:tracking.validate');
    Route::patch('/time-logs/{timeLog}/return', 'returnLog')->middleware('company.can:tracking.validate');
    Route::post('/tracking/applications/{application}/months/{month}/validate', 'validateMonth')->middleware('company.can:tracking.validate');
    Route::post('/tracking/applications/{application}/finish', 'finish')->middleware('company.can:tracking.validate');
    Route::get('/tracking/applications/{application}/months/{month}/report', 'report')->middleware('company.can:tracking.reports');
});

// Entregables (Seguimiento, parte 3): tareas del proyecto, y entregas y reportes de cada estudiante.
Route::prefix('company')->middleware(['auth:sanctum', 'role:company', 'company.can:tracking.view'])->group(function () {
    Route::controller(ProjectTaskController::class)->middleware('company.can:tracking.tasks')->group(function () {
        Route::post('/tracking/{offer}/tasks', 'store');
        Route::put('/tasks/{task}', 'update');
        Route::delete('/tasks/{task}', 'destroy');
    });

    Route::controller(CompanyDeliveryController::class)->group(function () {
        Route::get('/tracking/applications/{application}/deliveries', 'show');
        Route::get('/submissions/{submission}/file', 'file');
        Route::get('/tracking/applications/{application}/tasks/{task}/report', 'reportFile');

        Route::middleware('company.can:tracking.validate')->group(function () {
            Route::patch('/submissions/{submission}/accept', 'accept');
            Route::patch('/submissions/{submission}/return', 'giveBack');
            Route::post('/tracking/applications/{application}/deliveries/finish', 'finish');
        });

        Route::middleware('company.can:tracking.reports')->group(function () {
            Route::post('/tracking/applications/{application}/tasks/{task}/report', 'uploadReport')->middleware('throttle:60,1');
            Route::delete('/tracking/applications/{application}/tasks/{task}/report', 'deleteReport');
            Route::get('/tracking/applications/{application}/tasks/{task}/report/pdf', 'reportPdf');
        });
    });
});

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

    // Mensajes: ver y responder las conversaciones que abrió una empresa.
    Route::controller(ConversationController::class)->prefix('conversations')->group(function () {
        Route::get('/', 'index');
        Route::get('/unread', 'unread');
        Route::get('/{conversation}', 'show');
        Route::post('/{conversation}/read', 'read');
        Route::post('/{conversation}/messages', 'store')->middleware('throttle:60,1');
    });

    // Seguimiento: sus servicios sociales (donde lo seleccionaron).
    Route::get('/tracking', [StudentTrackingController::class, 'index']);

    // Bitácora: registros (borrador), envío del mes, reporte PDF y evidencia.
    Route::controller(StudentTimeLogController::class)->group(function () {
        Route::get('/tracking/{application}', 'show');
        Route::post('/tracking/{application}/time-logs', 'store')->middleware('throttle:60,1');
        Route::post('/time-logs/{timeLog}', 'update')->middleware('throttle:60,1');
        Route::delete('/time-logs/{timeLog}', 'destroy');
        Route::post('/time-logs/{timeLog}/submit', 'submit');
        Route::get('/time-logs/{timeLog}/evidence', 'evidence');
        Route::post('/tracking/{application}/months/{month}/submit', 'submitMonth');
        Route::get('/tracking/{application}/months/{month}/report', 'report');
    });

    // Entregables: subir entregas, bajar sus archivos y los reportes de cada tarea.
    Route::controller(StudentDeliveryController::class)->group(function () {
        Route::get('/tracking/{application}/deliveries', 'show');
        Route::post('/tracking/{application}/tasks/{task}/submissions', 'store')->middleware('throttle:60,1');
        Route::get('/submissions/{submission}/file', 'file');
        Route::get('/tracking/{application}/tasks/{task}/report', 'reportFile');
        Route::get('/tracking/{application}/tasks/{task}/report/pdf', 'reportPdf');
    });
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

    // Detalle de empresa: datos, roles internos y miembros.
    Route::prefix('companies/{company}')->controller(AdminCompanyTeamController::class)->group(function () {
        Route::get('/', 'show');
        Route::post('/roles', 'storeRole');
        Route::put('/roles/{role}', 'updateRole');
        Route::delete('/roles/{role}', 'destroyRole');
        Route::patch('/members/{member}/role', 'updateMemberRole');
        Route::patch('/members/{member}/status', 'updateMemberStatus');
        Route::post('/owner', 'transferOwnership');
    });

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
