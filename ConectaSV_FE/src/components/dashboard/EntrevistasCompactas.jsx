import { useState } from 'react'
import { Tag } from 'antd'
import { IconCalendario } from '../../assets/icons/dashboard/Iconos'
import { MODALIDAD_ENTREVISTA, SITUACION_ENTREVISTA, fechaHora } from '../../utils/postulaciones'

// Entrevistas de una postulación en formato compacto (diseño "tarjeta de postulación compacta" que
// pidió el usuario el 2026-12-15): una sola franja con la entrevista que importa (la próxima por
// realizar o, si no hay, la más reciente) y un botón para desplegar su nota y el historial.

const numero = (entrevistas, e) => entrevistas.indexOf(e) + 1

// Enlace o lugar de una entrevista (el enlace solo sirve mientras no se haya hecho; una cancelada
// no muestra ninguno).
function Lugar({ entrevista: e }) {
  if (e.status === 'cancelled') return null
  if (e.modality === 'virtual' && e.meeting_url && e.status === 'upcoming') {
    return <a href={e.meeting_url} target="_blank" rel="noopener noreferrer">Abrir enlace de la reunión</a>
  }
  if (e.modality === 'presencial' && e.location) return <span>{e.location}</span>
  return null
}

function EntrevistasCompactas({ entrevistas }) {
  const [abierto, setAbierto] = useState(false)
  if (!entrevistas?.length) return null

  // Vienen de la más antigua a la más reciente.
  const principal = entrevistas.find((e) => e.status === 'upcoming') ?? entrevistas[entrevistas.length - 1]
  const otras = [...entrevistas].reverse().filter((e) => e !== principal)
  const extras = otras.length + (principal.notes ? 1 : 0)
  const titulo = (e) => (entrevistas.length > 1 ? `Entrevista ${numero(entrevistas, e)}` : 'Entrevista')
  const situacion = SITUACION_ENTREVISTA[principal.status]

  return (
    <div className="entrevistas-compactas">
      <div className={`entrevista-franja ${principal.status}`}>
        <div className="entrevista-franja-datos">
          <IconCalendario />
          <strong>{titulo(principal)} · {fechaHora(principal.at)}</strong>
          <span>{MODALIDAD_ENTREVISTA[principal.modality]} · {situacion.texto}{principal.rescheduled && principal.status === 'upcoming' ? ' · Reprogramada' : ''}</span>
          <Lugar entrevista={principal} />
        </div>
        {extras > 0 && (
          <button type="button" className="entrevista-franja-boton" aria-expanded={abierto} onClick={() => setAbierto((a) => !a)}>
            {abierto ? 'Ocultar notas e historial' : `Ver notas e historial (${extras})`}
            <span aria-hidden="true">{abierto ? '▴' : '▾'}</span>
          </button>
        )}
      </div>

      {abierto && (
        <div className="entrevista-historial">
          {principal.notes && (
            <div className="entrevista-historial-nota">
              <strong>Notas de {titulo(principal).toLowerCase()}</strong>
              <p>{principal.notes}</p>
            </div>
          )}
          {principal.status === 'cancelled' && principal.cancel_reason && (
            <p className="entrevista-historial-motivo">Motivo de cancelación: {principal.cancel_reason}</p>
          )}
          {otras.map((e) => (
            <div key={e.id} className="entrevista-historial-fila">
              <div>
                <strong>{titulo(e)} · {fechaHora(e.at)} · {MODALIDAD_ENTREVISTA[e.modality]}</strong>
                {e.status === 'cancelled' && e.cancel_reason && <span>Motivo de cancelación: {e.cancel_reason}</span>}
                {e.status !== 'cancelled' && e.notes && <span>{e.notes}</span>}
                <Lugar entrevista={e} />
              </div>
              <Tag color={SITUACION_ENTREVISTA[e.status].color}>{SITUACION_ENTREVISTA[e.status].texto}</Tag>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default EntrevistasCompactas
