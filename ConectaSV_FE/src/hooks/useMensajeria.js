import { useCallback, useEffect, useRef, useState } from 'react'
import { enVivo, escucharCanal } from '../api/tiempoReal'

// Mensajería del panel: vive en DashboardLayout, así el contador de la barra superior se actualiza
// en cualquier pantalla con una sola conexión. La pantalla Mensajes se suma con escuchar(fn).
//   api    -> studentMessagesApi | companyMessagesApi
//   activo -> false si el usuario no puede ver mensajes: no consulta ni se conecta
// fn recibe el aviso { conversation_id, type: 'message' | 'read', from_company }, o null al
// (re)conectarse o en una consulta de respaldo: pudo perderse algo, conviene volver a cargar.
//
// Respaldo: si no hay conexión en vivo (Reverb apagado o caído), se consulta cada 10 s mientras la
// pestaña esté a la vista. Al recuperarse la conexión se deja de consultar solo.
const RESPALDO_MS = 10000

export default function useMensajeria(api, activo) {
  const [total, setTotal] = useState(0)
  const oyentes = useRef(new Set())

  // Si falla, se queda el número anterior: el contador no merece un mensaje de error.
  const refrescarSinLeer = useCallback(() => api.unread().then((d) => setTotal(d.total)).catch(() => {}), [api])

  const escuchar = useCallback((fn) => {
    oyentes.current.add(fn)
    return () => oyentes.current.delete(fn)
  }, [])

  useEffect(() => {
    if (!activo) return
    let vigente = true
    let cerrar = null
    const avisar = (aviso) => {
      if (!vigente) return
      refrescarSinLeer()
      oyentes.current.forEach((fn) => fn(aviso))
    }

    api.unread()
      .then((d) => {
        if (!vigente) return null
        setTotal(d.total)
        return escucharCanal(d.channel, 'conversation.updated', { alAvisar: avisar, alConectar: () => avisar(null) })
      })
      .then((fn) => {
        if (vigente) cerrar = fn
        else fn?.()
      })
      .catch(() => {})

    const consultar = () => {
      if (document.visibilityState === 'visible' && !enVivo()) avisar(null)
    }
    const respaldo = setInterval(consultar, RESPALDO_MS)
    document.addEventListener('visibilitychange', consultar) // al volver a la pestaña, de una vez

    return () => {
      vigente = false
      clearInterval(respaldo)
      document.removeEventListener('visibilitychange', consultar)
      cerrar?.()
    }
  }, [api, activo, refrescarSinLeer])

  return { sinLeer: activo ? total : 0, refrescarSinLeer, escuchar }
}
