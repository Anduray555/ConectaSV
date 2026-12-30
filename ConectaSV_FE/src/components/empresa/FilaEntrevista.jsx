import { Button, Dropdown, Tag } from 'antd'
import { useNavigate } from 'react-router-dom'
import { FilaLista } from '../dashboard/ListaUnificada'
import { IconMasOpciones, IconVideo } from '../../assets/icons/dashboard/Iconos'
import useAuth from '../../hooks/useAuth'
import { cercania, enCurso } from '../../utils/entrevistas'
import { PERMISO, tienePermiso } from '../../utils/permisos'
import { CHAT_CERRADO, ESTADOS_POSTULACION, ETAPA_ENTREVISTAS, MODALIDAD_ENTREVISTA, SITUACION_ENTREVISTA } from '../../utils/postulaciones'

// Una fila de la pestaña Entrevistas (diseño "entrevistas_mejorada" del 2026-12-28): la fecha hace de
// avatar, un botón con lo más útil según el caso (Unirse, Ver apuntes o Ver detalle) y el menú ⋮.
//   proxima:  la siguiente por realizar; su fecha va resaltada.
//   onAbrir:  (entrevista, tipo?) abre el detalle; con tipo ('reprogramar' | 'cancelar' | 'otra' |
//             'apuntes'), ya en ese formulario o pestaña.

const hora = (iso) => new Date(iso).toLocaleTimeString('es-SV', { hour: 'numeric', minute: '2-digit' })
const diaSemana = (iso) => new Date(iso).toLocaleDateString('es-SV', { weekday: 'long' })
const mes = (iso) => new Date(iso).toLocaleDateString('es-SV', { month: 'short' }).replace('.', '')

function FilaEntrevista({ entrevista: e, ahora, proxima, onAbrir }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { student, offer, state } = e.application
  const situacion = SITUACION_ENTREVISTA[e.status]
  const cerca = cercania(e, ahora)
  const puedeUnirse = e.modality === 'virtual' && e.meeting_url && (e.status === 'upcoming' || enCurso(e, ahora))
  const gestiona = tienePermiso(user, PERMISO.GESTIONAR_ENTREVISTAS) && ETAPA_ENTREVISTAS.includes(state)
  const cambiable = gestiona && e.status === 'upcoming'
  const puedeEscribir = tienePermiso(user, PERMISO.ENVIAR_MENSAJES) && !CHAT_CERRADO.includes(state)

  const opciones = [
    { key: 'detalle', label: 'Ver detalle del candidato', onClick: () => onAbrir(e) },
    puedeEscribir && { key: 'mensaje', label: 'Enviar mensaje', onClick: () => navigate(`/empresa/mensajes?postulacion=${e.application.id}`) },
    gestiona && { key: 'otra', label: 'Agendar otra entrevista', onClick: () => onAbrir(e, 'otra') },
    cambiable && { key: 'reprogramar', label: 'Reprogramar', onClick: () => onAbrir(e, 'reprogramar') },
    cambiable && { type: 'divider' },
    cambiable && { key: 'cancelar', label: 'Cancelar entrevista', danger: true, onClick: () => onAbrir(e, 'cancelar') },
  ].filter(Boolean)

  const verApuntes = e.status === 'done' && tienePermiso(user, PERMISO.VER_APUNTES)

  return (
    <FilaLista
      className={`fila-entrevista ${e.status}${proxima ? ' proxima' : ''}`}
      onAbrir={() => onAbrir(e)}
      etiqueta={`Ver detalle de ${student.name}`}
      avatar={(
        <span className="fila-fecha">
          <strong>{new Date(e.at).getDate()}</strong>
          <small>{mes(e.at)}</small>
        </span>
      )}
      titulo={student.name}
      meta={[
        hora(e.at), diaSemana(e.at), offer.title, MODALIDAD_ENTREVISTA[e.modality],
        // "Entrevista" sobra en esta pantalla; los demás estados sí dicen algo del candidato.
        state !== 'interview' && ESTADOS_POSTULACION[state].texto,
      ].filter(Boolean).join(' · ')}
      lado={(
        <>
          {e.rescheduled && e.status === 'upcoming' && <Tag color="orange" className="fila-entrevista-reprogramada">Reprogramada</Tag>}
          {cerca ? <Tag color={/min|ahora/.test(cerca) ? 'red' : 'gold'}>{cerca}</Tag> : <Tag color={situacion.color}>{situacion.texto}</Tag>}
          {puedeUnirse ? (
            <Button type="primary" className="fila-entrevista-boton" icon={<IconVideo />} href={e.meeting_url} target="_blank" rel="noopener noreferrer">Unirse</Button>
          ) : (
            <Button className="fila-entrevista-boton" onClick={() => onAbrir(e, verApuntes ? 'apuntes' : undefined)}>{verApuntes ? 'Ver apuntes' : 'Ver detalle'}</Button>
          )}
          <Dropdown trigger={['click']} placement="bottomRight" menu={{ items: opciones }}>
            <Button className="fila-entrevista-menu" aria-label={`Más acciones para ${student.name}`} icon={<IconMasOpciones />} />
          </Dropdown>
        </>
      )}
    />
  )
}

export default FilaEntrevista
