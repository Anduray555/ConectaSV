// Textos y formatos de las postulaciones, compartidos por estudiante y empresa.

export const ESTADOS_POSTULACION = {
  pending: { texto: 'Pendiente', clase: 'estado-pendiente' },
  reviewing: { texto: 'En revisión', clase: 'estado-pendiente' },
  interview: { texto: 'Entrevista', clase: 'estado-entrevista' },
  // Ya pasó la hora de su última entrevista y la empresa todavía no decide.
  in_process: { texto: 'En proceso', clase: 'estado-proceso' },
  selected: { texto: 'Seleccionado', clase: 'estado-aceptado' },
  rejected: { texto: 'Rechazado', clase: 'estado-rechazado' },
  withdrawn: { texto: 'Retirado', clase: '' },
  // Servicio social: completó sus horas y la empresa lo confirmó (pestaña Seguimiento).
  finished: { texto: 'Finalizado', clase: 'estado-aceptado' },
}

// Timestamp de la API -> '10 dic 2026, 3:00 p. m.' en la hora del navegador.
export function fechaHora(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleString('es-SV', {
    day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
  })
}

// Iniciales para el avatar cuando no hay foto: primer nombre y primer apellido.
// El nombre llega como "Nombre [Segundo] Apellido [Segundo]"; con 4 partes el apellido es la 3.ª.
export function iniciales(nombre = '') {
  const partes = nombre.split(' ').filter(Boolean)
  const apellido = partes.length >= 4 ? partes[2] : partes[partes.length - 1]
  return `${partes[0]?.[0] ?? ''}${partes.length > 1 ? apellido[0] : ''}`.toUpperCase()
}

// Estados en los que la postulación sigue abierta (se puede mover o retirar).
export const EN_PROCESO = ['pending', 'reviewing', 'interview', 'in_process']

// Etapa de entrevistas: se gestiona desde la pestaña Entrevistas de la empresa.
export const ETAPA_ENTREVISTAS = ['interview', 'in_process']

// El chat de la postulación queda de solo lectura (Conversation::CLOSED_STATES en el backend).
export const CHAT_CERRADO = ['rejected', 'withdrawn', 'finished']

// Situación de una entrevista (la calcula el backend con la fecha).
export const SITUACION_ENTREVISTA = {
  upcoming: { texto: 'Por realizar', color: 'blue' },
  done: { texto: 'Realizada', color: 'green' },
  cancelled: { texto: 'Cancelada', color: 'default' },
}

export const MODALIDAD_ENTREVISTA = { virtual: 'Virtual', presencial: 'Presencial' }

/** La próxima entrevista por realizar de una postulación, o null. */
export function proximaEntrevista(postulacion) {
  return postulacion?.interviews?.find((e) => e.status === 'upcoming') ?? null
}
