import { isoDia } from './calendario'

// Fechas de las entrevistas en la pantalla de la empresa. `ahora` son ms (useAhora).

const MINUTO = 60000

// Una entrevista no guarda cuánto dura. En cuanto llega su hora el backend la da por "realizada",
// pero la primera hora todavía se ofrece "Unirse", para quien entra tarde a la reunión.
const MINUTOS_EN_CURSO = 60

export function enCurso(e, ahora) {
  const pasados = ahora - new Date(e.at).getTime()
  return e.status !== 'cancelled' && pasados >= 0 && pasados < MINUTOS_EN_CURSO * MINUTO
}

/** Primero las por realizar (la más próxima arriba); después las demás (la más reciente arriba). */
export function ordenarEntrevistas(entrevistas) {
  const fecha = (e) => new Date(e.at).getTime()
  return [
    ...entrevistas.filter((e) => e.status === 'upcoming').sort((a, b) => fecha(a) - fecha(b)),
    ...entrevistas.filter((e) => e.status !== 'upcoming').sort((a, b) => fecha(b) - fecha(a)),
  ]
}

export const esHoy = (e, ahora) => isoDia(new Date(e.at)) === isoDia(new Date(ahora))

/** ¿Cae en la semana actual, de lunes a domingo? */
export function esEstaSemana(e, ahora) {
  const hoy = new Date(ahora)
  const lunes = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - ((hoy.getDay() + 6) % 7))
  const siguiente = new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + 7)
  const fecha = new Date(e.at)
  return fecha >= lunes && fecha < siguiente
}

/** 'En 25 min', 'Hoy' o 'Mañana' para una entrevista cercana; '' si no lo es. */
export function cercania(e, ahora) {
  if (enCurso(e, ahora)) {
    const minutos = Math.floor((ahora - new Date(e.at).getTime()) / MINUTO)
    return minutos < 1 ? 'Empieza ahora' : `Empezó hace ${minutos} min`
  }
  if (e.status !== 'upcoming') return ''
  const faltan = Math.ceil((new Date(e.at).getTime() - ahora) / MINUTO)
  if (faltan < 60) return `En ${Math.max(faltan, 1)} min`
  if (esHoy(e, ahora)) return 'Hoy'
  const hoy = new Date(ahora)
  const manana = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 1)
  return isoDia(new Date(e.at)) === isoDia(manana) ? 'Mañana' : ''
}
