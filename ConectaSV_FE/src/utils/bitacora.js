// Textos de la bitácora de servicio social (Seguimiento, parte 2), compartidos por estudiante y empresa.

export const ESTADOS_REGISTRO = {
  draft: { texto: 'Borrador', clase: 'estado-borrador' },
  submitted: { texto: 'Por validar', clase: 'estado-pendiente' },
  validated: { texto: 'Validado', clase: 'estado-aceptado' },
  returned: { texto: 'Devuelto', clase: 'estado-rechazado' },
}

// 4 -> '4 h', 2.5 -> '2.5 h'
export const horas = (n) => `${Number(n ?? 0).toLocaleString('es-SV', { maximumFractionDigits: 1 })} h`

// '2026-12' -> 'Diciembre 2026' (el backend manda 'diciembre 2026').
export const mayuscula = (texto = '') => texto.charAt(0).toUpperCase() + texto.slice(1)

// '2026-12-05' -> { dia: '5', mes: 'dic' } para la columna de fecha de cada registro.
export function diaMes(iso) {
  const [a, m, d] = iso.split('-').map(Number)
  const fecha = new Date(a, m - 1, d)
  return { dia: String(d), mes: fecha.toLocaleDateString('es-SV', { month: 'short' }).replace('.', ''), semana: fecha.toLocaleDateString('es-SV', { weekday: 'short' }).replace('.', '') }
}

// Avance: solo cuentan las horas validadas (las enviadas se muestran aparte como "por validar").
export const porcentaje = (r) => (r.total_hours ? Math.min(100, Math.round((r.validated_hours / r.total_hours) * 100)) : 0)

// ISO con hora -> '21/12/2026, 10:35 a. m.' (cuándo se hizo un registro).
export const fechaHora = (iso) => (iso
  ? new Date(iso).toLocaleString('es-SV', { day: '2-digit', month: '2-digit', year: 'numeric', hour: 'numeric', minute: '2-digit' })
  : '')
