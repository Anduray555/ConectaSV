import { useSearchParams } from 'react-router-dom'

// Filtros guardados en la URL (?estado=pending,reviewing&oferta=3): se pueden enlazar desde otras
// pantallas (p. ej. el Dashboard) y sobreviven a recargar la página.
export default function useFiltrosUrl() {
  const [params, setParams] = useSearchParams()

  const texto = (clave) => params.get(clave) ?? ''
  const lista = (clave) => (params.get(clave) ?? '').split(',').filter(Boolean)

  // cambios: { clave: valor } (arreglo o string; vacío borra la clave). Todo en una sola navegación.
  // historial: true si "Atrás" del navegador debe deshacerlo (p. ej. abrir una oferta en Candidatos).
  function poner(cambios, { historial = false } = {}) {
    const nuevos = new URLSearchParams(params)
    Object.entries(cambios).forEach(([clave, valor]) => {
      const v = Array.isArray(valor) ? valor.join(',') : valor
      if (v) nuevos.set(clave, v)
      else nuevos.delete(clave)
    })
    setParams(nuevos, { replace: !historial })
  }

  return { texto, lista, poner }
}
