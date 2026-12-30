<?php

// Avisos en tiempo real (mensajes). En desarrollo, `php artisan reverb:start`.
return [

    'default' => env('BROADCAST_CONNECTION', 'null'),

    'connections' => [

        'reverb' => [
            'driver' => 'reverb',
            'key' => env('REVERB_APP_KEY'),
            'secret' => env('REVERB_APP_SECRET'),
            'app_id' => env('REVERB_APP_ID'),
            // Dónde le habla Laravel a Reverb (los navegadores entran por Vite, ver vite.config.js).
            'options' => [
                'host' => env('REVERB_HOST', '127.0.0.1'),
                'port' => env('REVERB_PORT', 8080),
                'scheme' => env('REVERB_SCHEME', 'http'),
                'useTLS' => env('REVERB_SCHEME', 'http') === 'https',
            ],
            // Si Reverb está apagado, no quedarse esperando: el mensaje ya se guardó.
            'client_options' => ['connect_timeout' => 0.3, 'timeout' => 2],
        ],

        'log' => ['driver' => 'log'],

        'null' => ['driver' => 'null'],

    ],

];
