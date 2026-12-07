// Textos y formatos de las postulaciones, compartidos por estudiante y empresa.

export const ESTADOS_POSTULACION = {
  pending: { texto: 'Pendiente', clase: 'estado-pendiente' },
  reviewing: { texto: 'En revisión', clase: 'estado-pendiente' },
  interview: { texto: 'Entrevista', clase: 'estado-entrevista' },
  selected: { texto: 'Seleccionado', clase: 'estado-aceptado' },
  rejected: { texto: 'Rechazado', clase: 'estado-rechazado' },
  withdrawn: { texto: 'Retirado', clase: '' },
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
