import { useState } from 'react'
import { Collapse, Tag } from 'antd'
import DatosEntrevista from './DatosEntrevista'
import { MODALIDAD_ENTREVISTA, SITUACION_ENTREVISTA, fechaHora } from '../../utils/postulaciones'

// Entrevistas de una postulación en acordeón (pedido del 2026-12-15): cada una es una fila con su
// fecha y etiquetas (sin numerarlas), y solo una se despliega a la vez. Así, aunque un candidato
// tenga muchas entrevistas, el modal no crece.
// Orden: primero las por realizar, de la más próxima a la más lejana; después las realizadas y
// canceladas, de la más reciente a la más antigua.
//   entrevistas: en cualquier orden (la API las manda de la más antigua a la más reciente).
//   acciones:    (entrevista) => botones de la empresa para esa entrevista (o null).
//   enfoque:     al abrir una, las demás se ocultan hasta cerrarla (detalle del candidato en
//                Entrevistas, pedido del 2026-12-15). Empiezan todas cerradas para que se vea la
//                lista completa. Sin enfoque, la primera empieza abierta.
function AcordeonEntrevistas({ entrevistas, acciones, enfoque = false }) {
  const fecha = (e) => new Date(e.at).getTime()
  const porRealizar = entrevistas.filter((e) => e.status === 'upcoming').sort((a, b) => fecha(a) - fecha(b))
  const anteriores = entrevistas.filter((e) => e.status !== 'upcoming').sort((a, b) => fecha(b) - fecha(a))
  const ordenadas = [...porRealizar, ...anteriores]
  const inicial = enfoque || !ordenadas.length ? null : String(ordenadas[0].id)

  // Al agendar, reprogramar o cancelar cambia la lista: se vuelve al estado inicial (se ajusta
  // durante el render, sin efecto).
  const firma = entrevistas.map((e) => `${e.id}-${e.status}`).join('|')
  const [estado, setEstado] = useState({ firma, abierta: inicial })
  if (estado.firma !== firma) setEstado({ firma, abierta: inicial })
  const abierta = estado.firma === firma ? estado.abierta : inicial

  if (!ordenadas.length) return null

  const visibles = enfoque && abierta ? ordenadas.filter((e) => String(e.id) === abierta) : ordenadas
  const items = visibles.map((e) => {
    const situacion = SITUACION_ENTREVISTA[e.status]
    return {
      key: String(e.id),
      className: `acordeon-entrevista ${e.status}`,
      label: <strong>{fechaHora(e.at)}</strong>,
      extra: (
        <span className="acordeon-entrevista-etiquetas">
          {e.rescheduled && e.status !== 'cancelled' && <Tag color="orange">Reprogramada</Tag>}
          <Tag>{MODALIDAD_ENTREVISTA[e.modality]}</Tag>
          <Tag color={situacion.color}>{situacion.texto}</Tag>
        </span>
      ),
      children: <DatosEntrevista entrevista={e} sinCabecera acciones={acciones?.(e)} />,
    }
  })
  const ocultas = ordenadas.length - visibles.length

  return (
    <>
      <Collapse
        accordion
        size="small"
        className="acordeon-entrevistas"
        activeKey={abierta ?? []}
        // En modo acordeón Ant Design manda la clave abierta (o un arreglo vacío al cerrarla).
        onChange={(clave) => setEstado({ firma, abierta: [].concat(clave)[0] ?? null })}
        items={items}
      />
      {ocultas > 0 && (
        <small className="acordeon-entrevistas-nota">
          Cierra esta entrevista para ver {ocultas === 1 ? 'la otra' : `las otras ${ocultas}`}.
        </small>
      )}
    </>
  )
}

export default AcordeonEntrevistas
