import api from './client'

// Conexión en vivo con Laravel Reverb (WebSockets). El navegador se conecta a este mismo origen y
// Vite (en producción, el servidor web) la reenvía a Reverb, igual que /api: ver vite.config.js.
//
// Solo llegan avisos ("cambió la conversación 5"), nunca el texto: ese se pide a la API.
// Si Reverb está apagado todo funciona igual, pero más lento: useMensajeria consulta cada pocos segundos.

// Es pública (viaja al navegador): solo identifica la app. Debe coincidir con REVERB_APP_KEY del backend.
const CLAVE = import.meta.env.VITE_REVERB_APP_KEY || 'conectasv-local'

let conexion = null
let canalActual = null

/** ¿Están llegando avisos en vivo? Pusher lo pone en false al perder la conexión y en true al volver. */
export const enVivo = () => Boolean(canalActual?.subscription?.subscribed)

/** Id de la conexión actual, para que el servidor no nos devuelva nuestros propios avisos. */
export const socketId = () => conexion?.socketId()

/**
 * Escucha un canal privado. alConectar se llama al quedar suscrito y tras cada reconexión (para
 * ponerse al día con lo que pasó mientras no había conexión). Devuelve la función para cerrar.
 */
export async function escucharCanal(canal, evento, { alAvisar, alConectar }) {
  // Se descargan solo al entrar a un panel: la portada y el login no las necesitan.
  const [{ default: Echo }, { default: Pusher }] = await Promise.all([import('laravel-echo'), import('pusher-js')])
  const { hostname, port, protocol } = window.location
  const seguro = protocol === 'https:'

  const echo = new Echo({
    broadcaster: 'reverb',
    Pusher,
    key: CLAVE,
    wsHost: hostname,
    wsPort: port || 80,
    wssPort: port || 443,
    forceTLS: seguro,
    enabledTransports: ['ws', 'wss'],
    // Pide permiso para el canal con axios: así lleva la cookie de sesión y la protección CSRF.
    authorizer: ({ name }) => ({
      authorize: (socket, listo) => {
        api.post('/broadcasting/auth', { socket_id: socket, channel_name: name })
          .then((r) => listo(null, r.data), (error) => listo(error, null))
      },
    }),
  })
  conexion = echo
  canalActual = echo.private(canal).listen(`.${evento}`, alAvisar).subscribed(alConectar)

  return () => {
    echo.disconnect()
    if (conexion === echo) {
      conexion = null
      canalActual = null
    }
  }
}
