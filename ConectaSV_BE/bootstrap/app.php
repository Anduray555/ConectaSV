<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Autenticación de SPA de Sanctum: las peticiones que vienen del frontend (ver
        // sanctum.stateful) usan una sesión en cookie httpOnly con protección CSRF, en vez de
        // un token que JavaScript pueda leer.
        $middleware->statefulApi();

        $middleware->alias([
            'spa.session' => \App\Http\Middleware\EnsureSpaSession::class,
            'role' => \App\Http\Middleware\EnsureUserHasRole::class,
            'company.owner' => \App\Http\Middleware\EnsureCompanyOwner::class,
            'company.can' => \App\Http\Middleware\EnsureCompanyPermission::class,
            'company.approved' => \App\Http\Middleware\EnsureCompanyApproved::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn ($request, $e) => $request->is('api/*') || $request->expectsJson()
        );
    })->create();
