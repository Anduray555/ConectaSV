import { Tag } from 'antd'
import { MODALIDAD_ENTREVISTA, SITUACION_ENTREVISTA, fechaHora } from '../../utils/postulaciones'

// Una entrevista tal como la ven el estudiante y la empresa: fecha, modalidad, situación,
// enlace o lugar y la nota para el estudiante. `acciones` va a la derecha (botones de la empresa).
// `sinCabecera`: sin la línea de título y etiquetas (el acordeón ya la muestra en su encabezado).
function DatosEntrevista({ entrevista: e, titulo, acciones, sinCabecera = false }) {
  const situacion = SITUACION_ENTREVISTA[e.status]
  const cancelada = e.status === 'cancelled'

  return (
    <div className={`entrevista-datos${cancelada ? ' cancelada' : ''}${sinCabecera ? ' sin-cabecera' : ''}`}>
      {!sinCabecera && <div className="entrevista-datos-cabecera">
        <strong>{titulo ?? 'Entrevista'}: {fechaHora(e.at)}</strong>
        <span>
          <Tag color={situacion.color}>{situacion.texto}</Tag>
          <Tag>{MODALIDAD_ENTREVISTA[e.modality]}</Tag>
          {e.rescheduled && !cancelada && <Tag color="orange">Reprogramada</Tag>}
        </span>
      </div>}
      {e.modality === 'virtual' && e.meeting_url && (
        cancelada || e.status === 'done'
          ? <span className="entrevista-datos-lugar">{e.meeting_url}</span>
          : <a href={e.meeting_url} target="_blank" rel="noopener noreferrer">{e.meeting_url}</a>
      )}
      {e.modality === 'presencial' && e.location && <span className="entrevista-datos-lugar">{e.location}</span>}
      {e.notes && <p>{e.notes}</p>}
      {cancelada && <p className="entrevista-datos-motivo">Cancelada{e.cancel_reason ? `: ${e.cancel_reason}` : '.'}</p>}
      {acciones && <div className="entrevista-datos-acciones">{acciones}</div>}
    </div>
  )
}

export default DatosEntrevista
