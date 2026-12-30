import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, '')
  const backend = env.VITE_BACKEND_URL || 'http://127.0.0.1:8000'

  return {
    plugins: [
      react(),
      babel({ presets: [reactCompilerPreset()] })
    ],
    // El navegador solo habla con localhost:5173 y Vite reenvía /api y /sanctum al backend.
    // Así frontend y API son el MISMO origen: la cookie de sesión es de primera parte
    // (SameSite=Lax) y no hace falta abrir CORS con credenciales.
    // En producción se hace lo mismo con el servidor web (frontend y /api en un solo dominio).
    server: {
      proxy: {
        '/api': backend,
        '/sanctum': backend,
        // Mensajes en vivo: la conexión WebSocket con Laravel Reverb (`php artisan reverb:start`).
        // Es una expresión regular para no atrapar otras rutas que empiecen igual.
        '^/app/': { target: env.VITE_REVERB_URL || 'http://127.0.0.1:8080', ws: true },
      },
    },
  }
})
