import { useCallback, useEffect, useRef, useState } from 'react'

// Cuántos elementos caben en la pantalla sin hacer scroll (regla del usuario del 2026-12-15:
// la paginación de todas las listas se adapta al alto de la pantalla).
//
// Uso: const [ref, porPagina] = usePorPagina({ selector: '.tarjeta' })
//      <div ref={ref}> ...elementos... </div>
//
// Mide el alto de los elementos ya dibujados (promedio de los primeros) y cuántos caben por fila
// (para listas en cuadrícula), y calcula cuántas filas entran entre el inicio de la lista y el final
// de la zona visible, dejando `reserva` px para la paginación. Se mide una vez y se vuelve a medir
// al cambiar el tamaño de la ventana: así cambiar de página no hace saltar el tamaño.
//
//   selector: elementos de la lista dentro del contenedor (en tablas: 'tbody tr.ant-table-row').
//   reserva:  px que se dejan abajo (paginación; en tablas también el encabezado).

// Contenedor que hace scroll (en los dashboards, .contenido); si no hay, la ventana.
function padreConScroll(el) {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const { overflowY } = getComputedStyle(p)
    if (overflowY === 'auto' || overflowY === 'scroll') return p
  }
  return null
}

const px = (valor) => Number.parseFloat(valor) || 0

export default function usePorPagina({ selector = ':scope > *', reserva = 72, minimo = 3, maximo = 60, inicial = 10 } = {}) {
  const [nodo, setNodo] = useState(null)
  const [porPagina, setPorPagina] = useState(inicial)
  const medida = useRef(null) // { alto, columnas } de la última medición

  useEffect(() => {
    if (!nodo) return undefined
    const padre = padreConScroll(nodo)

    function calcular(remedir) {
      const elementos = [...nodo.querySelectorAll(selector)]
      if (!elementos.length) return

      if (remedir || !medida.current) {
        const primero = elementos[0]
        const caja = primero.parentElement
        const estilo = getComputedStyle(caja)
        const muestra = elementos.slice(0, 10).map((e) => e.getBoundingClientRect().height)
        const alto = muestra.reduce((a, b) => a + b, 0) / muestra.length + px(estilo.rowGap)
        const ancho = primero.getBoundingClientRect().width
        if (alto <= 0 || ancho <= 0) return // oculto (p. ej. en una pestaña inactiva)
        const gapColumna = px(estilo.columnGap)
        const columnas = Math.max(1, Math.round((caja.clientWidth + gapColumna) / (ancho + gapColumna)))
        medida.current = { alto, columnas }
      }

      const { alto, columnas } = medida.current
      const inicioVista = padre ? padre.getBoundingClientRect().top : 0
      const altoVista = padre ? padre.clientHeight : window.innerHeight
      const desplazado = padre ? padre.scrollTop : window.scrollY
      const arriba = nodo.getBoundingClientRect().top - inicioVista + desplazado
      const filas = Math.max(1, Math.floor((altoVista - arriba - reserva) / alto))
      setPorPagina(Math.min(maximo, Math.max(minimo, filas * columnas)))
    }

    calcular(false)
    // Los elementos suelen llegar después (carga de la API): se mide cuando aparecen.
    const observador = new MutationObserver(() => { if (!medida.current) calcular(false) })
    observador.observe(nodo, { childList: true, subtree: true })
    const alRedimensionar = () => calcular(true)
    window.addEventListener('resize', alRedimensionar)
    return () => {
      observador.disconnect()
      window.removeEventListener('resize', alRedimensionar)
    }
  }, [nodo, selector, reserva, minimo, maximo])

  const ref = useCallback((el) => setNodo(el), [])
  return [ref, porPagina]
}
