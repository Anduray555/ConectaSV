// Textos y formatos de las ofertas, compartidos por la vista de empresa y Explorar.

export const DEPARTAMENTOS = [
  'Ahuachapán', 'Cabañas', 'Chalatenango', 'Cuscatlán', 'La Libertad', 'La Paz', 'La Unión',
  'Morazán', 'San Miguel', 'San Salvador', 'San Vicente', 'Santa Ana', 'Sonsonate', 'Usulután',
]

export const MODALIDADES = [
  { value: 'presencial', label: 'Presencial' },
  { value: 'hibrido', label: 'Híbrido' },
  { value: 'remoto', label: 'Remoto' },
]

export const ESTADOS_OFERTA = {
  draft: { texto: 'Borrador', clase: '' },
  published: { texto: 'Publicada', clase: 'estado-aceptado' },
  closed: { texto: 'Cerrada', clase: 'estado-pendiente' },
  suspended: { texto: 'Suspendida', clase: 'estado-rechazado' },
}

// Tipo de seguimiento de una oferta de servicio social (DECISIONES.md › Seguimiento).
export const TIPOS_SEGUIMIENTO = {
  time_log: {
    texto: 'Bitácora de horas',
    descripcion: 'El estudiante registra sus horas y actividades; la empresa las valida cada mes.',
    paraEstudiante: 'Registrarás tus horas y actividades, y la empresa las validará cada mes.',
  },
  deliverables: {
    texto: 'Entregables',
    descripcion: 'La empresa define tareas con horas equivalentes; el estudiante entrega cada una.',
    paraEstudiante: 'La empresa define las tareas y sus horas; tú entregas cada una para que la valide.',
  },
}

// Nombre del tipo en la API -> clave usada por los filtros y los colores de las tarjetas.
const CLAVES_TIPO = { Trabajo: 'empleo', Práctica: 'practica', 'Servicio Social': 'servicio' }
export const claveTipo = (nombre) => CLAVES_TIPO[nombre] ?? 'empleo'
export const esEmpleo = (nombreTipo) => claveTipo(nombreTipo) === 'empleo'

// Color de la barra de compatibilidad según el porcentaje.
export const colorMatch = (match) => (match >= 70 ? 'alto' : match >= 40 ? 'medio' : 'bajo')

export function textoUbicacion(o) {
  const modalidad = MODALIDADES.find((m) => m.value === o.modality)?.label ?? ''
  if (o.modality === 'remoto') return modalidad
  const lugar = [o.municipality, o.department].filter(Boolean).join(', ')
  return lugar ? `${modalidad} · ${lugar}` : modalidad
}

export const textoSeguimiento = (o) => TIPOS_SEGUIMIENTO[o.tracking_type]?.texto ?? ''

export function textoHoras(o) {
  if (o.total_hours) {
    return o.hours_per_week ? `${o.total_hours} h en total · ${o.hours_per_week} h/semana` : `${o.total_hours} h en total`
  }
  return o.hours_per_week ? `${o.hours_per_week} h/semana` : ''
}

// Empleo: salario mensual. Práctica: ayuda económica. Servicio social: sin pago.
export function textoPago(o) {
  if (o.salary == null) return claveTipo(o.type?.name) === 'servicio' ? '' : 'Sin remuneración'
  const monto = `$${Number(o.salary).toLocaleString('es-SV', { maximumFractionDigits: 2 })}`
  return esEmpleo(o.type?.name) ? `${monto}/mes` : `Ayuda de ${monto}`
}

// '2026-12-20' -> '20 dic 2026' (sin pasar por la zona horaria del navegador).
export function fechaCorta(iso) {
  if (!iso) return ''
  const [a, m, d] = iso.slice(0, 10).split('-').map(Number)
  return new Date(a, m - 1, d).toLocaleDateString('es-SV', { day: 'numeric', month: 'short', year: 'numeric' })
}

// Fecha de hoy como 'YYYY-MM-DD' en la hora local (para los mínimos de los campos de fecha).
export function hoyIso() {
  return isoLocal(new Date())
}

const isoLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

// Suma días / años a una fecha 'YYYY-MM-DD' y devuelve otra en el mismo formato.
export function sumarFecha(iso, { dias = 0, anios = 0 }) {
  const [a, m, d] = iso.split('-').map(Number)
  return isoLocal(new Date(a + anios, m - 1, d + dias))
}

// "Publicada hace 3 días", a partir de un timestamp de la API.
export function haceCuanto(iso) {
  if (!iso) return ''
  const dias = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000)
  if (dias <= 0) return 'hoy'
  if (dias === 1) return 'ayer'
  if (dias < 30) return `hace ${dias} días`
  return `el ${fechaCorta(iso)}`
}

// Opciones del filtro "oferta" (Candidatos y Entrevistas): solo las publicadas, para no repetir
// títulos de ofertas cerradas o duplicadas. Si la URL trae otra (p. ej. desde Mis Ofertas, en una
// cerrada), se agrega esa sola con su estado para que el selector no muestre un número.
export function opcionesOferta(ofertas, seleccionada = '') {
  const opciones = ofertas
    .filter((o) => o.status === 'published')
    .map((o) => ({ value: String(o.id), label: o.title }))
  const extra = ofertas.find((o) => String(o.id) === seleccionada && o.status !== 'published')
  if (extra) opciones.push({ value: String(extra.id), label: `${extra.title} (${ESTADOS_OFERTA[extra.status]?.texto ?? extra.status})` })
  return opciones
}
