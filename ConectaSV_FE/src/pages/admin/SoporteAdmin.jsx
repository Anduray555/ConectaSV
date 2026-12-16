import { useState } from 'react'
import { useOutletContext, useSearchParams } from 'react-router-dom'
import { IconEnviar, IconMensajes } from '../../assets/icons/dashboard/Iconos'
import BarraFiltros from '../../components/dashboard/BarraFiltros'

const ESTADOS = { abierto: 'Abierto', proceso: 'En proceso', resuelto: 'Resuelto' }

// Filtros con la barra compartida (BarraFiltros): buscador, estado y tipo de usuario.
const TIPOS = [
  { value: 'estudiante', label: 'Estudiantes' },
  { value: 'empresa', label: 'Empresas' },
]

function TarjetaTicket({ ticket, seleccionado, onSeleccionar }) {
  return (
    <button
      type="button"
      className={`admin-ticket ${seleccionado ? 'seleccionado' : ''}`}
      onClick={() => onSeleccionar(ticket.id)}
    >
      <strong>{ticket.nombre}</strong>
      <span>{ticket.asunto}</span>
      <small>{ticket.tipo}</small>
      <div>
        <span className="admin-insignia">{ticket.prioridad}</span>
        <span className="admin-insignia">{ESTADOS[ticket.estado]}</span>
      </div>
    </button>
  )
}

function Conversacion({ ticket, accion, ocupado }) {
  return (
    <>
      <header>
        <div>
          <h2>{ticket.nombre}</h2>
          <p>{ticket.asunto}</p>
        </div>
        <label>
          Estado
          <select
            disabled={ocupado}
            value={ticket.estado}
            onChange={(e) => accion('cambiarEstadoTicket', ticket.id, { estado: e.target.value })}
          >
            {Object.entries(ESTADOS).map(([valor, texto]) => (
              <option key={valor} value={valor}>{texto}</option>
            ))}
          </select>
        </label>
      </header>

      <div className="admin-mensajes">
        {(ticket.mensajes ?? []).map((m) => (
          <article key={m.id} className={m.deAdmin ? 'de-admin' : ''}>
            <small>{m.autor}</small>
            <p>{m.texto}</p>
            <time dateTime={m.fecha}>{new Date(m.fecha).toLocaleString('es-SV')}</time>
          </article>
        ))}
        {!ticket.mensajes?.length && <p className="admin-vacio">No hay mensajes cargados.</p>}
      </div>
    </>
  )
}

function SoporteAdmin() {
  const { datos, accion, ocupado } = useOutletContext()
  const [params] = useSearchParams()

  const [seleccionado, setSeleccionado] = useState(params.get('ticket'))
  const [estado, setEstado] = useState('')
  const [tipo, setTipo] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [borradores, setBorradores] = useState({})

  // TODO BACKEND: consultar tickets filtrados y paginados; cargar mensajes del ticket
  // seleccionado, marcarlo como leído y actualizar por polling/WebSocket autorizado.
  const texto = busqueda.trim().toLowerCase()
  const visibles = datos.tickets.filter((t) =>
    (!estado || t.estado === estado) && (!tipo || t.tipo === tipo)
    && (!texto || `${t.nombre} ${t.asunto}`.toLowerCase().includes(texto)),
  )
  const facetas = [
    {
      clave: 'estado', etiqueta: 'Estado', valor: estado, onChange: setEstado, todas: 'Todos',
      opciones: Object.entries(ESTADOS).map(([value, label]) => ({ value, label })),
    },
    { clave: 'tipo', etiqueta: 'Usuario', valor: tipo, onChange: setTipo, todas: 'Todos', opciones: TIPOS },
  ]
  const ticket = visibles.find((t) => String(t.id) === String(seleccionado))
  const ticketId = ticket?.id
  const borrador = ticketId == null ? '' : borradores[ticketId] || ''

  function cambiarBorrador(event) {
    if (ticketId == null) return
    const texto = event.target.value
    setBorradores((anteriores) => ({ ...anteriores, [ticketId]: texto }))
  }

  async function responder(e) {
    e.preventDefault()
    const texto = (borradores[ticket?.id] || '').trim()
    if (!ticket || !texto || ocupado) return

    // TODO BACKEND: enviar texto e id al servidor; usar autor/fecha/id de su respuesta.
    // Conservar el borrador ante un error y evitar duplicados con idempotencia.
    const enviado = await accion('responderTicket', ticket.id, { texto })
    if (enviado) setBorradores((anteriores) => ({ ...anteriores, [ticket.id]: '' }))
  }

  return (
    <section className="admin-soporte" aria-label="Soporte">
      <aside className="admin-tickets">
        <BarraFiltros
          busqueda={{ valor: busqueda, onChange: setBusqueda, placeholder: 'Buscar por nombre o asunto...' }}
          facetas={facetas}
        />

        <div className="admin-ticket-lista">
          {visibles.map((t) => (
            <TarjetaTicket
              key={t.id}
              ticket={t}
              seleccionado={ticket?.id === t.id}
              onSeleccionar={setSeleccionado}
            />
          ))}
        </div>
        {!visibles.length && (
          <p className="admin-vacio">
            {datos.cargado ? 'No hay tickets con estos filtros.' : 'Los tickets se mostrarán cuando se conecte el servicio.'}
          </p>
        )}
      </aside>

      <section className="admin-conversacion">
        {ticket ? (
          <Conversacion ticket={ticket} accion={accion} ocupado={ocupado} />
        ) : (
          <div className="admin-chat-vacio">
            <IconMensajes />
            <h2>Mensajes de soporte</h2>
            <p>Selecciona un ticket para ver la conversación.</p>
          </div>
        )}

        <form onSubmit={responder}>
          <input
            aria-label="Respuesta al usuario"
            placeholder="Escribir respuesta al usuario..."
            disabled={!ticket || ocupado}
            value={borrador}
            onChange={cambiarBorrador}
          />
          <button type="submit" disabled={!ticket || ocupado || !borrador.trim()}>
            <IconEnviar />Responder
          </button>
        </form>
      </section>
    </section>
  )
}

export default SoporteAdmin
