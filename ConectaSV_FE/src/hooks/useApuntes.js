import { useEffect, useState } from 'react'
import { candidateNotesApi } from '../api/interviews'
import { parseApiError } from '../api/errors'

// Apuntes de los entrevistadores sobre el candidato de una postulación. Los carga el modal (y no la
// pestaña) para poder mostrar cuántos hay sin abrirla.
//   postulacionId: null si no hay candidato abierto o no tiene permiso de ver apuntes: no consulta.
// crear, guardar y borrar rechazan con el error de la API; quien los llama lo muestra.
export default function useApuntes(postulacionId) {
  const [cargados, setCargados] = useState(null) // { id, apuntes } o { id, error } de la última carga

  useEffect(() => {
    if (!postulacionId) return
    let vigente = true
    candidateNotesApi.list(postulacionId)
      .then((apuntes) => vigente && setCargados({ id: postulacionId, apuntes }))
      .catch((err) => vigente && setCargados({ id: postulacionId, error: parseApiError(err).message }))
    return () => { vigente = false }
  }, [postulacionId])

  const actual = cargados?.id === postulacionId ? cargados : null
  // Si mientras tanto se abrió otro candidato, no se mezcla con los suyos.
  const actualizar = (fn) => setCargados((c) => (c?.id === postulacionId && c.apuntes ? { ...c, apuntes: fn(c.apuntes) } : c))

  return {
    apuntes: actual?.apuntes ?? null, // null = cargando o con error
    error: actual?.error ?? '',
    crear: (datos) => candidateNotesApi.create(postulacionId, datos)
      .then((nuevo) => actualizar((lista) => [nuevo, ...lista])),
    guardar: (id, datos) => candidateNotesApi.update(id, datos)
      .then((editado) => actualizar((lista) => lista.map((a) => (a.id === id ? editado : a)))),
    borrar: (id) => candidateNotesApi.remove(id)
      .then(() => actualizar((lista) => lista.filter((a) => a.id !== id))),
  }
}
