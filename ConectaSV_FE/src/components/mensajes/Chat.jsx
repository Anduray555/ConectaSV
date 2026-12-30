import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { Alert, App, Avatar, Button, Input, Skeleton } from 'antd'
import { IconEnviar } from '../../assets/icons/dashboard/Iconos'
import { parseApiError } from '../../api/errors'
import { ESTADOS_POSTULACION, iniciales } from '../../utils/postulaciones'
import { MAX_MENSAJE, dia, hora, juntarMensajes, partirEnlaces } from '../../utils/mensajes'

// Un chat abierto. Se monta con key por conversación, así que empieza limpio al cambiar de chat.
//   inicial    -> conversación sin mensajes todavía (la empresa va a escribir el primero), o null
//   puedeEnviar -> false: rol de empresa con "Ver conversaciones" sin "Enviar mensajes"
//   escuchar   -> avisos en vivo (hooks/useMensajeria)
//   onCambio   -> se envió o leyó algo: refrescar la lista y el contador
//   onCreada   -> se envió el primer mensaje: recibe el id de la conversación nueva
function Chat({ api, id, inicial, puedeEnviar, escuchar, onCambio, onCreada }) {
  const { message } = App.useApp()
  const [conversacion, setConversacion] = useState(inicial)
  // Juntos en un estado: hayAnteriores habla del mensaje más antiguo que está en pantalla.
  const [{ mensajes, hayAnteriores }, setHistoria] = useState({ mensajes: [], hayAnteriores: false })
  const [cargandoAnteriores, setCargandoAnteriores] = useState(false)
  const [error, setError] = useState('')
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [visible, setVisible] = useState(() => document.visibilityState === 'visible')
  const historial = useRef(null)

  // Trae los últimos mensajes y los suma a los que ya están en pantalla.
  const cargar = useCallback(async () => {
    try {
      const d = await api.show(id)
      setConversacion(d.conversation)
      setHistoria((antes) => {
        // Primera carga, o tras una desconexión larga (falta un tramo en medio): solo lo último.
        const desdeCero = antes.mensajes.length === 0 || (d.has_more && d.messages[0].id > antes.mensajes.at(-1).id)
        return desdeCero
          ? { mensajes: d.messages, hayAnteriores: d.has_more }
          : { ...antes, mensajes: juntarMensajes(antes.mensajes, d.messages) }
      })
      setError('')
    } catch (err) {
      setError(parseApiError(err).message)
    }
  }, [api, id])

  useEffect(() => {
    if (!id) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial: el estado cambia al responder la API
    cargar()
    return escuchar((aviso) => {
      if (!aviso || aviso.conversation_id === id) cargar()
    })
  }, [id, cargar, escuchar])

  // Leído solo si la pestaña está a la vista: un chat abierto en segundo plano no cuenta como "Visto".
  useEffect(() => {
    const alCambiar = () => setVisible(document.visibilityState === 'visible')
    document.addEventListener('visibilitychange', alCambiar)
    return () => document.removeEventListener('visibilitychange', alCambiar)
  }, [])

  const ultimoId = mensajes.at(-1)?.id
  const sinLeer = conversacion?.unread ?? 0
  useEffect(() => {
    if (!id || !visible || !sinLeer || !ultimoId) return
    api.markRead(id, ultimoId)
      .then(() => {
        setConversacion((c) => ({ ...c, unread: 0 }))
        onCambio()
      })
      .catch(() => {}) // se reintenta con el siguiente mensaje o al volver a abrir el chat
  }, [api, id, visible, sinLeer, ultimoId, onCambio])

  async function verAnteriores() {
    setCargandoAnteriores(true)
    try {
      const d = await api.show(id, mensajes[0]?.id)
      setHistoria((antes) => ({ mensajes: juntarMensajes(antes.mensajes, d.messages), hayAnteriores: d.has_more }))
    } catch (err) {
      message.error(parseApiError(err).message)
    } finally {
      setCargandoAnteriores(false)
    }
  }

  async function enviar(e) {
    e?.preventDefault()
    const body = texto.trim()
    if (!body || enviando) return
    setEnviando(true)
    try {
      const nuevo = id ? await api.send(id, body) : await api.start(conversacion?.application_id, body)
      setTexto('')
      if (!id) {
        onCreada(nuevo.conversation_id)
        return
      }
      setHistoria((antes) => ({ ...antes, mensajes: juntarMensajes(antes.mensajes, [nuevo]) }))
      if (historial.current) historial.current.scrollTop = 0 // el final: ver .mensajes-historial
      onCambio()
    } catch (err) {
      // El texto se queda en el campo para reintentar.
      const { message: motivo, fieldErrors } = parseApiError(err)
      message.error(fieldErrors.body ?? motivo)
      if (err.response?.status === 409 && id) cargar() // el proceso terminó mientras escribía
    } finally {
      setEnviando(false)
    }
  }

  // Enter envía y Shift+Enter baja de línea (isComposing: confirmar un acento o palabra del teclado no envía).
  function alPresionar(e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) enviar(e)
  }

  if (!conversacion) {
    return (
      <section className="chat">
        <div className="mensajes-cargando">
          {error ? <Alert type="error" showIcon title={error} /> : <Skeleton avatar active />}
        </div>
      </section>
    )
  }

  const c = conversacion
  const estado = ESTADOS_POSTULACION[c.state]
  const ultimoNuestro = mensajes.findLast((m) => m.ours)

  return (
    <section className="chat">
      <header>
        <Avatar src={c.avatar_url} size={42} shape="square" className="mensajes-avatar">{iniciales(c.name)}</Avatar>
        <h3>{c.name}</h3>
        <p>{c.offer.title}</p>
        <span className={`empresa-estado ${estado.clase}`}>{estado.texto}</span>
      </header>

      <div ref={historial} className="mensajes-historial">
        <ol className="burbujas" aria-label="Historial de mensajes" aria-live="polite">
          {hayAnteriores && (
            <li className="mensajes-ver-mas"><Button size="small" loading={cargandoAnteriores} onClick={verAnteriores}>Ver mensajes anteriores</Button></li>
          )}
          {error && <li><Alert type="error" showIcon title={error} /></li>}
          {!id && <li className="mensajes-dia">Escribe el primer mensaje para abrir la conversación.</li>}
          {mensajes.map((m, i) => {
            const nuevoDia = i === 0 || dia(m.created_at) !== dia(mensajes[i - 1].created_at)
            return (
              <Fragment key={m.id}>
                {nuevoDia && <li className="mensajes-dia">{dia(m.created_at)}</li>}
                <li className={`burbuja ${m.ours ? 'yo' : 'empresa'}`}>
                  {!m.ours && <Avatar src={c.avatar_url} size={32} shape="square" className="mensajes-avatar">{iniciales(c.name)}</Avatar>}
                  <p>
                    {partirEnlaces(m.body).map((t, j) => (t.url
                      ? <a key={j} href={t.url} target="_blank" rel="noopener noreferrer">{t.texto}</a>
                      : <Fragment key={j}>{t.texto}</Fragment>))}
                  </p>
                  <small>
                    {/* La empresa puede tener varias personas escribiendo en el mismo chat. */}
                    {!m.mine && `${m.sender} · `}{hora(m.created_at)}
                    {m.id === ultimoNuestro?.id && (c.seen_message_id >= m.id ? ' · Visto' : ' · Enviado')}
                  </small>
                </li>
              </Fragment>
            )
          })}
        </ol>
      </div>

      {c.closed ? (
        <p className="mensajes-cerrado">Este proceso ya terminó: la conversación es de solo lectura.</p>
      ) : puedeEnviar ? (
        <form onSubmit={enviar}>
          <Input.TextArea
            autoFocus
            aria-label="Escribe un mensaje"
            placeholder="Escribe un mensaje..."
            autoSize={{ minRows: 1, maxRows: 5 }}
            maxLength={MAX_MENSAJE}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={alPresionar}
          />
          <button type="submit" className="btn-enviar" disabled={!texto.trim() || enviando}>
            <IconEnviar /> Enviar
          </button>
        </form>
      ) : (
        <p className="mensajes-cerrado">Tu rol solo puede leer las conversaciones.</p>
      )}
    </section>
  )
}

export default Chat
