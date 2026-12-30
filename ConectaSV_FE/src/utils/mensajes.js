// Fechas y listas de la pantalla Mensajes.

export const MAX_MENSAJE = 2000 // igual que Message::MAX_LENGTH en el backend

const mismoDia = (a, b) => a.toDateString() === b.toDateString()

export const hora = (iso) => new Date(iso).toLocaleTimeString('es-SV', { hour: 'numeric', minute: '2-digit' })

/** 'Hoy', 'Ayer' o '5 dic 2026': separador entre los mensajes de cada día. */
export function dia(iso) {
  const fecha = new Date(iso)
  const ayer = new Date()
  ayer.setDate(ayer.getDate() - 1)
  if (mismoDia(fecha, new Date())) return 'Hoy'
  if (mismoDia(fecha, ayer)) return 'Ayer'
  return fecha.toLocaleDateString('es-SV', { day: 'numeric', month: 'short', year: 'numeric' })
}

/** En la lista de chats: la hora si es de hoy, o el día. */
export const cuando = (iso) => (mismoDia(new Date(iso), new Date()) ? hora(iso) : dia(iso))

/** Junta conversaciones ya cargadas con otras recién pedidas: gana la nueva, la más reciente primero. */
export function juntarConversaciones(antes, nuevas) {
  const porId = new Map([...antes, ...nuevas].map((c) => [c.id, c]))
  return [...porId.values()].sort((a, b) => (b.last_message?.id ?? 0) - (a.last_message?.id ?? 0))
}

/**
 * Parte un texto en trozos { texto, url } para mostrar sus enlaces (p. ej. el de una entrevista).
 * Solo http y https; la puntuación final no es parte del enlace.
 */
export function partirEnlaces(texto) {
  return texto.split(/(https?:\/\/\S*[^\s.,;:!?)»"'])/g)
    .filter(Boolean)
    .map((t) => ({ texto: t, url: /^https?:\/\//.test(t) ? t : null }))
}

/** Junta mensajes sin repetir, en orden. */
export function juntarMensajes(antes, nuevos) {
  const porId = new Map([...antes, ...nuevos].map((m) => [m.id, m]))
  return [...porId.values()].sort((a, b) => a.id - b.id)
}
