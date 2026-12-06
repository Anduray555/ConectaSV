import { useCallback, useEffect, useState } from 'react'
import { App } from 'antd'
import { parseApiError } from '../../../api/errors'

// Carga una lista y permite recargarla. `cargar` debe ser estable (useCallback) o no depender
// de nada; si devuelve null no se pide nada (por ejemplo, sin universidad elegida).
export function useListaCatalogo(cargar) {
  const { message } = App.useApp()
  // `de` y `version` dicen a qué consulta pertenece la lista: si no coinciden con la actual,
  // la lista es vieja (por ejemplo, las carreras de la universidad anterior) y no se muestra.
  const [estado, setEstado] = useState({ lista: [], de: null, version: -1 })
  const [recarga, setRecarga] = useState(0)

  useEffect(() => {
    const promesa = cargar()
    if (!promesa) return
    let vigente = true
    promesa
      .then((lista) => vigente && setEstado({ lista, de: cargar, version: recarga }))
      .catch((err) => {
        if (!vigente) return
        setEstado({ lista: [], de: cargar, version: recarga })
        message.error(parseApiError(err).message)
      })
    return () => { vigente = false }
  }, [cargar, recarga, message])

  const recargar = useCallback(() => setRecarga((n) => n + 1), [])

  const alDia = estado.de === cargar && estado.version === recarga
  const deEstaConsulta = estado.de === cargar
  return {
    // Al recargar la misma consulta se mantiene la lista anterior mientras llega la nueva.
    lista: deEstaConsulta ? estado.lista : [],
    cargando: !alDia,
    recargar,
  }
}

// Regla de campo obligatorio (sin aceptar solo espacios).
export const requerido = (mensaje) => ({ required: true, whitespace: true, message: mensaje })

// "1 estudiante" / "3 estudiantes"
export const estudiantes = (n) => `${n} ${n === 1 ? 'estudiante' : 'estudiantes'}`
