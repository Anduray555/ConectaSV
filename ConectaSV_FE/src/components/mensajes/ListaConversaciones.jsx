import { Avatar, Button, Skeleton } from 'antd'
import { IconBuscar } from '../../assets/icons/dashboard/Iconos'
import { iniciales } from '../../utils/postulaciones'
import { cuando } from '../../utils/mensajes'

function Conversacion({ conversacion: c, activa, onElegir }) {
  const ultimo = c.last_message
  const autor = ultimo?.mine ? 'Tú: ' : ultimo?.ours ? `${ultimo.sender.split(' ')[0]}: ` : ''

  return (
    <li>
      <button type="button" className={activa ? 'activo' : ''} aria-current={activa || undefined} onClick={() => onElegir(c.id)}>
        <Avatar src={c.avatar_url} size={45} shape="square" className="mensajes-avatar">{iniciales(c.name)}</Avatar>
        <strong>{c.name}</strong>
        <small className="hora">{ultimo && cuando(ultimo.created_at)}</small>
        <small className="vacante">{c.offer.title}</small>
        <small className="preview">{autor}{ultimo?.body}</small>
        {c.unread > 0 && <small className="insignia" aria-label={`${c.unread} sin leer`}>{c.unread}</small>}
      </button>
    </li>
  )
}

// Columna izquierda: buscador (en el servidor, para encontrar también las no cargadas) y los chats.
function ListaConversaciones({ lista, cargando, error, activaId, busqueda, onBuscar, onElegir, hayMas, onVerMas }) {
  return (
    <aside className="conversaciones">
      <label className="buscador">
        <IconBuscar />
        <input
          type="search"
          aria-label="Buscar conversación"
          placeholder="Buscar por nombre u oferta..."
          maxLength={100}
          value={busqueda}
          onChange={(e) => onBuscar(e.target.value)}
        />
      </label>

      <ul>
        {lista.map((c) => <Conversacion key={c.id} conversacion={c} activa={c.id === activaId} onElegir={onElegir} />)}
        {hayMas && <li className="mensajes-ver-mas"><Button type="link" onClick={onVerMas}>Ver más conversaciones</Button></li>}
      </ul>
      {cargando && lista.length === 0 && <div className="mensajes-cargando"><Skeleton avatar active paragraph={{ rows: 1 }} /></div>}
      {error && <p className="vacio" role="alert">{error}</p>}
      {!cargando && !error && lista.length === 0 && <p className="vacio">{busqueda.trim() ? 'Ninguna conversación coincide.' : 'Sin conversaciones.'}</p>}
    </aside>
  )
}

export default ListaConversaciones
