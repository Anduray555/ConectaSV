// Textos, colores y fechas del calendario (pantalla Calendario y su versión pequeña).

// Tipos de evento que manda GET /api/calendar. `clase` da el color (dashboard.css › Calendario).
export const TIPOS_EVENTO = {
  interview: { texto: 'Entrevista', clase: 'evento-entrevista' },
  deadline: { texto: 'Cierre de postulaciones', clase: 'evento-cierre' },
  start: { texto: 'Inicio', clase: 'evento-inicio' },
  end: { texto: 'Fin', clase: 'evento-fin' },
}

export const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']

const dos = (n) => String(n).padStart(2, '0')

// Date local -> 'YYYY-MM-DD' (sin pasar por UTC, que cambiaría el día por la noche).
export const isoDia = (d) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`

// Día local de un evento: las entrevistas por su hora en el navegador; lo demás por su fecha.
export const diaDeEvento = (e) => (e.at ? isoDia(new Date(e.at)) : e.date)

// '10:00 a. m.' de una entrevista; los eventos de todo el día no llevan hora.
export const horaDeEvento = (e) => (e.at ? new Date(e.at).toLocaleTimeString('es-SV', { hour: 'numeric', minute: '2-digit' }) : '')

// '17:32' para las celdas del mes, donde no cabe el formato largo.
export const horaCorta = (e) => (e.at ? new Date(e.at).toLocaleTimeString('es-SV', { hour: '2-digit', minute: '2-digit', hour12: false }) : '')

// '16 de diciembre, 2026'
export function textoDia(iso) {
  const [a, m, d] = iso.split('-').map(Number)
  return `${d} de ${MESES[m - 1].toLowerCase()}, ${a}`
}

// Rango a pedir para un mes: la cuadrícula muestra también días del mes anterior y del siguiente.
export function rangoMes(anio, mes) {
  return { desde: isoDia(new Date(anio, mes, 1 - 7)), hasta: isoDia(new Date(anio, mes + 1, 14)) }
}

export const rangoAnio = (anio) => ({ desde: `${anio}-01-01`, hasta: `${anio}-12-31` })

// { 'YYYY-MM-DD': [eventos...] }
export function agruparPorDia(eventos) {
  return eventos.reduce((dias, e) => {
    const clave = diaDeEvento(e)
    return { ...dias, [clave]: [...(dias[clave] ?? []), e] }
  }, {})
}

// Pantalla a la que lleva cada evento, según el rol.
export function rutaDeEvento(e, rol) {
  if (rol === 'student') return '/dashboard/postulaciones'
  if (rol === 'company') return e.type === 'interview' ? '/empresa/entrevistas' : '/empresa/ofertas'
  return null
}
