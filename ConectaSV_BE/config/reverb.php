<?php

// Servidor de WebSockets (Laravel Reverb): `php artisan reverb:start`.
return [

    'default' => env('REVERB_SERVER', 'reverb'),

    'servers' => [

        'reverb' => [
            // Solo escucha en este equipo: los navegadores entran por el proxy del frontend.
            'host' => env('REVERB_SERVER_HOST', '127.0.0.1'),
            'port' => env('REVERB_SERVER_PORT', 8080),
            'path' => env('REVERB_SERVER_PATH', ''),
            'hostname' => env('REVERB_HOST', '127.0.0.1'),
            'options' => ['tls' => []],
            'max_request_size' => env('REVERB_MAX_REQUEST_SIZE', 10_000),
            'scaling' => ['enabled' => false],
            'pulse_ingest_interval' => 15,
            'telescope_ingest_interval' => 15,
        ],

    ],

    'apps' => [

        'provider' => 'config',

        'apps' => [
            [
                'key' => env('REVERB_APP_KEY'),
                'secret' => env('REVERB_APP_SECRET'),
                'app_id' => env('REVERB_APP_ID'),
                'options' => [
                    'host' => env('REVERB_HOST', '127.0.0.1'),
                    'port' => env('REVERB_PORT', 8080),
                    'scheme' => env('REVERB_SCHEME', 'http'),
                    'useTLS' => env('REVERB_SCHEME', 'http') === 'https',
                ],
                // Solo páginas servidas por nuestro frontend pueden conectarse.
                'allowed_origins' => [parse_url(env('FRONTEND_URL', 'http://localhost:5173'), PHP_URL_HOST)],
                'ping_interval' => 60,
                'activity_timeout' => 30,
                'max_connections' => env('REVERB_APP_MAX_CONNECTIONS'),
                'max_message_size' => 10_000,
                // Los navegadores solo escuchan; quien avisa siempre es Laravel.
                'accept_client_events_from' => 'none',
            ],
        ],

    ],

];
