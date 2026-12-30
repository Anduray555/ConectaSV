import { useCallback, useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Alert } from 'antd'
import { IconMensajes } from '../../assets/icons/dashboard/Iconos'
import EstadoVacio from '../dashboard/EstadoVacio'
import ListaConversaciones from './ListaConversaciones'
import Chat from './Chat'
import useFiltrosUrl from '../../hooks/useFiltrosUrl'
import { parseApiError } from '../../api/errors'
import { juntarConversaciones } from '../../utils/mensajes'

// Bandeja de mensajes de estudiante y empresa. El chat abierto va en la URL:
//   ?chat=5         -> conversación 5
//   ?postulacion=8  -> (empresa) desde Candidatos: abre su conversación o prepara una nueva
function Bandeja({ api, puedeEnviar = true, textoVacio }) {
  const { mensajeria } = useOutletContext()
  const { escuchar, refrescarSinLeer } = mensajeria
  const { texto, poner } = useFiltrosUrl()
  const chatId = Number(texto('chat')) || null
  const postulacionId = Number(texto('postulacion')) || null

  const [busqueda, setBusqueda] = useState('')
  const [filtro, setFiltro] = useState('') // la búsqueda ya aplicada
  const [datos, setDatos] = useState(null) // { filtro, lista, pagina, hayMas } de la última carga
  const [error, setError] = useState('')
  const [nueva, setNueva] = useState(null) // conversación de ?postulacion

  // Espera a que deje de escribir antes de buscar.
  useEffect(() => {
    const espera = setTimeout(() => setFiltro(busqueda.trim()), 300)
    return () => clearTimeout(espera)
  }, [busqueda])

  // Trae la primera página y la junta con lo que ya hay: un chat con mensaje nuevo sube al inicio.
  const refrescar = useCallback(() => api.list({ search: filtro || undefined })
    .then(({ lista, hayMas }) => {
      setError('')
      setDatos((antes) => (antes?.filtro === filtro
        ? { ...antes, lista: juntarConversaciones(antes.lista, lista), hayMas: antes.pagina > 1 ? antes.hayMas : hayMas }
        : { filtro, lista, pagina: 1, hayMas }))
    })
    .catch((err) => setError(parseApiError(err).message)), [api, filtro])

  useEffect(() => {
    refrescar()
    return escuchar(refrescar)
  }, [refrescar, escuchar])

  const alCambiar = useCallback(() => {
    refrescar()
    refrescarSinLeer()
  }, [refrescar, refrescarSinLeer])

  function verMas() {
    const pagina = (datos?.pagina ?? 1) + 1 // `?.`: React Compiler lo lee al renderizar, con datos en null
    api.list({ search: filtro || undefined, page: pagina })
      .then(({ lista, hayMas }) => setDatos((antes) => (antes.filtro === filtro
        ? { ...antes, lista: juntarConversaciones(antes.lista, lista), pagina, hayMas }
        : antes)))
      .catch((err) => setError(parseApiError(err).message))
  }

  useEffect(() => {
    if (!postulacionId || !api.forApplication) return
    let vigente = true
    api.forApplication(postulacionId)
      .then((c) => vigente && setNueva({ postulacionId, conversacion: c }))
      .catch((err) => vigente && setNueva({ postulacionId, error: parseApiError(err).message }))
    return () => { vigente = false }
  }, [api, postulacionId])

  const abrir = (id) => poner({ chat: String(id), postulacion: '' })

  // Si la postulación ya tenía conversación, se abre esa.
  const deCandidato = nueva?.postulacionId === postulacionId ? nueva : null
  const abiertaId = chatId ?? deCandidato?.conversacion?.id ?? null
  const borrador = !abiertaId && deCandidato?.conversacion
  const lista = datos?.lista ?? []
  const sinNada = datos && !filtro && !busqueda && lista.length === 0 && !chatId && !postulacionId

  if (sinNada) return <EstadoVacio Icono={IconMensajes} titulo="Todavía no tienes conversaciones" texto={textoVacio} />

  return (
    <section className="mensajes">
      <ListaConversaciones
        lista={lista}
        cargando={datos?.filtro !== filtro && !error}
        error={error}
        activaId={abiertaId}
        busqueda={busqueda}
        onBuscar={setBusqueda}
        onElegir={abrir}
        hayMas={datos?.hayMas}
        onVerMas={verMas}
      />

      {abiertaId || borrador ? (
        <Chat
          key={abiertaId ?? `postulacion-${postulacionId}`}
          api={api}
          id={abiertaId}
          inicial={borrador || null}
          puedeEnviar={puedeEnviar}
          escuchar={escuchar}
          onCambio={alCambiar}
          onCreada={(id) => { abrir(id); alCambiar() }}
        />
      ) : (
        <div className="mensajes-sin-chat">
          {deCandidato?.error
            ? <Alert type="error" showIcon title={deCandidato.error} />
            : <p className="vacio">{postulacionId ? 'Abriendo conversación...' : 'Selecciona una conversación.'}</p>}
        </div>
      )}
    </section>
  )
}

export default Bandeja
