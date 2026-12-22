import api from './client'
import { parseApiError } from './errors'

// Descarga un archivo de la API (PDF, evidencia) con la cookie de sesión y lo guarda en el equipo.
// Se pide como blob en vez de abrir un enlace: así los errores (422 "falta validar...") llegan como
// mensaje y no como una pestaña con JSON. `url` es relativa a /api.
export async function descargarArchivo(url, nombrePorDefecto = 'archivo') {
  try {
    const r = await api.get(url, { responseType: 'blob' })
    const nombre = nombreDeCabecera(r.headers['content-disposition']) ?? nombrePorDefecto
    const enlace = document.createElement('a')
    enlace.href = URL.createObjectURL(r.data)
    enlace.download = nombre
    document.body.appendChild(enlace)
    enlace.click()
    enlace.remove()
    setTimeout(() => URL.revokeObjectURL(enlace.href), 10_000)
  } catch (err) {
    // Con responseType blob, el JSON del error también llega como blob.
    const data = err.response?.data
    if (data instanceof Blob) {
      try {
        err.response.data = JSON.parse(await data.text())
      } catch {
        err.response.data = null
      }
    }
    throw new Error(parseApiError(err).message, { cause: err })
  }
}

// Content-Disposition: attachment; filename="x.pdf"; filename*=UTF-8''x%C3%B1.pdf
function nombreDeCabecera(cabecera = '') {
  const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(cabecera)
  if (utf8) return decodeURIComponent(utf8[1])
  const simple = /filename="?([^";]+)"?/i.exec(cabecera)
  return simple?.[1] ?? null
}
