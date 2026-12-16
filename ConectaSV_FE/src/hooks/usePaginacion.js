import { useState } from 'react'

// Paginación en el navegador de una lista ya filtrada.
//   clave: cambia cuando cambian los filtros o la búsqueda; entonces se vuelve a la página 1.
// Si la lista se achica (p. ej. tras un cambio), la página se ajusta a la última que exista.
export default function usePaginacion(items, porPagina, clave = '') {
  const [estado, setEstado] = useState({ clave, pagina: 1 })
  // Cambiaron los filtros: página 1 (se ajusta durante el render, sin efecto).
  if (estado.clave !== clave) setEstado({ clave, pagina: 1 })

  const totalPaginas = Math.max(1, Math.ceil(items.length / porPagina))
  const pagina = Math.min(estado.clave === clave ? estado.pagina : 1, totalPaginas)

  return {
    pagina,
    porPagina,
    total: items.length,
    visibles: items.slice((pagina - 1) * porPagina, pagina * porPagina),
    setPagina: (p) => setEstado({ clave, pagina: p }),
  }
}
