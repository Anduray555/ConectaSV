import { useEffect, useState } from 'react'
import { calendarApi } from '../api/calendar'
import { parseApiError } from '../api/errors'
import { agruparPorDia } from '../utils/calendario'

// Eventos del calendario entre dos fechas 'YYYY-MM-DD'. Se vuelven a pedir al cambiar el rango.
// Devuelve { eventos, porDia, cargando, error }.
export default function useEventosCalendario(desde, hasta) {
  const [estado, setEstado] = useState({ clave: null, eventos: [], error: '' })
  const clave = `${desde}|${hasta}`

  useEffect(() => {
    const control = new AbortController()
    calendarApi.events(desde, hasta, { signal: control.signal })
      .then((eventos) => setEstado({ clave, eventos, error: '' }))
      .catch((err) => {
        if (control.signal.aborted) return
        setEstado({ clave, eventos: [], error: parseApiError(err).message })
      })
    return () => control.abort()
  }, [desde, hasta, clave])

  // Mientras llega el rango nuevo se siguen mostrando los eventos anteriores.
  return {
    eventos: estado.eventos,
    porDia: agruparPorDia(estado.eventos),
    cargando: estado.clave !== clave,
    error: estado.error,
  }
}
