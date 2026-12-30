import { useState } from 'react'
import { Collapse, Tag } from 'antd'
import DatosEntrevista from './DatosEntrevista'
import { ordenarEntrevistas } from '../../utils/entrevistas'
import { MODALIDAD_ENTREVISTA, SITUACION_ENTREVISTA, fechaHora } from '../../utils/postulaciones'

// Entrevistas de una postulación en acordeón (pedido del 2026-12-15): cada una es una fila con su
// fecha y etiquetas (sin numerarlas), y solo una se despliega a la vez; empieza abierta la primera.
// Así, aunque un candidato tenga muchas entrevistas, el modal no crece.
//   entrevistas: en cualquier orden (la API las manda de la más antigua a la más reciente).
function AcordeonEntrevistas({ entrevistas }) {
  const ordenadas = ordenarEntrevistas(entrevistas)
  const inicial = ordenadas.length ? String(ordenadas[0].id) : null

  // Al agendar, reprogramar o cancelar cambia la lista: se vuelve al estado inicial (se ajusta
  // durante el render, sin efecto).
  const firma = entrevistas.map((e) => `${e.id}-${e.status}`).join('|')
  const [estado, setEstado] = useState({ firma, abierta: inicial })
  if (estado.firma !== firma) setEstado({ firma, abierta: inicial })
  const abierta = estado.firma === firma ? estado.abierta : inicial

  if (!ordenadas.length) return null

  const items = ordenadas.map((e) => {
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
      children: <DatosEntrevista entrevista={e} sinCabecera />,
    }
  })

  return (
    <Collapse
      accordion
      size="small"
      className="acordeon-entrevistas"
      activeKey={abierta ?? []}
      // En modo acordeón Ant Design manda la clave abierta (o un arreglo vacío al cerrarla).
      onChange={(clave) => setEstado({ firma, abierta: [].concat(clave)[0] ?? null })}
      items={items}
    />
  )
}

export default AcordeonEntrevistas
