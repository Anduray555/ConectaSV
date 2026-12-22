// Textos y cálculos de los entregables de servicio social (Seguimiento, parte 3).

export const ESTADOS_ENTREGA = {
  pending: { texto: 'Pendiente', clase: 'estado-borrador' },
  submitted: { texto: 'En revisión', clase: 'estado-pendiente' },
  returned: { texto: 'Devuelta', clase: 'estado-rechazado' },
  accepted: { texto: 'Terminada', clase: 'estado-aceptado' },
}

export const TIPOS_ARCHIVO = '.pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip'
export const MAX_MB_ENTREGA = 10
export const AYUDA_ARCHIVO = `PDF, imagen, Word, Excel, PowerPoint o ZIP, hasta ${MAX_MB_ENTREGA} MB.`

// Regla de Ant Design para el tamaño del archivo de un <Upload>.
export const reglaTamano = {
  validator: (_, lista) => {
    const archivo = lista?.[0]?.originFileObj
    return archivo && archivo.size > MAX_MB_ENTREGA * 1024 * 1024
      ? Promise.reject(new Error(`El archivo pasa de ${MAX_MB_ENTREGA} MB.`))
      : Promise.resolve()
  },
}

export const horasAsignadas = (tareas) => tareas.reduce((suma, t) => suma + t.hours, 0)

// Días desde 1970 de un 'YYYY-MM-DD'. En UTC para que ningún cambio de hora mueva las barras.
export const diaNumero = (iso) => Date.parse(`${iso}T00:00:00Z`) / 86_400_000

// Hoy en la hora del equipo, 'YYYY-MM-DD'.
export function hoyIso() {
  const d = new Date()
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
}
