import { Tooltip } from 'antd'
import { diaNumero, hoyIso } from '../../utils/entregables'
import { horas } from '../../utils/bitacora'
import { fechaCorta } from '../../utils/ofertas'

// Gantt de los entregables de un proyecto (Seguimiento, parte 3). Solo dibuja: la escala es el periodo
// del servicio social y cada tarea es una barra colocada en porcentajes.
//
//   inicio, fin: 'YYYY-MM-DD' del servicio.
//   barras: [{ id, nombre, inicio, fin, horas, estado, texto, avance }]
//     estado: 'pending' | 'submitted' | 'returned' | 'accepted' | 'overdue' (color); texto: lo que dice la barra.
//     avance: 0-100 (vista general): parte de la barra pintada como terminada.
//   leyenda: [[estado, texto]]

function mesesDe(inicio, fin) {
  const meses = []
  const [a, m] = inicio.split('-').map(Number)
  for (let i = 0; ; i += 1) {
    const d = new Date(Date.UTC(a, m - 1 + i, 1))
    const iso = d.toISOString().slice(0, 10)
    if (iso > fin) return meses
    meses.push({ iso, texto: d.toLocaleDateString('es-SV', { month: 'short', year: '2-digit', timeZone: 'UTC' }).replace('.', '') })
  }
}

function Gantt({ inicio, fin, barras, leyenda }) {
  const base = diaNumero(inicio)
  const total = diaNumero(fin) - base + 1 // el último día cuenta completo
  const pos = (iso) => Math.max(0, Math.min(100, ((diaNumero(iso) - base) / total) * 100))
  const meses = mesesDe(inicio, fin)
  // En periodos largos no caben todos los nombres de mes: se escribe uno de cada `salto`.
  const salto = Math.ceil(meses.length / 9)
  const hoy = hoyIso()
  const conHoy = hoy >= inicio && hoy <= fin
  const lineas = (
    <>
      {meses.slice(1).map((m) => <i key={m.iso} className="gantt-linea" style={{ left: `${pos(m.iso)}%` }} />)}
      {conHoy && <i className="gantt-hoy" style={{ left: `${pos(hoy)}%` }} />}
    </>
  )

  return (
    <div className="gantt">
      <div className="gantt-scroll">
        <div className="gantt-tabla">
          <div className="gantt-fila gantt-cabecera" aria-hidden="true">
            <span>Tarea</span>
            <div className="gantt-pista">
              {meses.map((m, i) => i % salto === 0 && <span key={m.iso} className="gantt-mes" style={{ left: `${pos(m.iso)}%` }}>{m.texto}</span>)}
            </div>
          </div>
          <div role="list">
            {barras.map((b) => {
              const izquierda = pos(b.inicio)
              const ancho = ((diaNumero(b.fin) - diaNumero(b.inicio) + 1) / total) * 100
              const detalle = `${b.nombre}: ${b.texto} · ${horas(b.horas)} · del ${fechaCorta(b.inicio)} al ${fechaCorta(b.fin)}`
              return (
                <div key={b.id} role="listitem" className="gantt-fila">
                  <div className="gantt-nombre"><strong title={b.nombre}>{b.nombre}</strong><span>{horas(b.horas)} · {b.texto}</span></div>
                  <div className="gantt-pista">
                    {lineas}
                    <Tooltip title={detalle}>
                      <div
                        className={`gantt-barra gantt-${b.estado}`}
                        style={{ left: `${izquierda}%`, width: `${Math.min(ancho, 100 - izquierda)}%` }}
                        role="img"
                        aria-label={detalle}
                        tabIndex={0}
                      >
                        {b.avance > 0 && <i style={{ width: `${b.avance}%` }} />}
                      </div>
                    </Tooltip>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
      <div className="gantt-leyenda">
        {leyenda.map(([estado, texto]) => <span key={estado}><i className={`gantt-${estado}`} />{texto}</span>)}
        {conHoy && <span><i className="gantt-muestra-hoy" />Hoy</span>}
      </div>
    </div>
  )
}

// Un estudiante: el color es el estado de cada una de sus tareas.
export function GanttEstudiante({ inicio, fin, tareas }) {
  const texto = { pending: 'Pendiente', submitted: 'En revisión', returned: 'Devuelta', accepted: 'Terminada' }
  return (
    <Gantt
      inicio={inicio}
      fin={fin}
      barras={tareas.map((t) => ({
        id: t.id, nombre: t.name, inicio: t.start_date, fin: t.end_date, horas: t.hours,
        estado: t.overdue ? 'overdue' : t.status,
        texto: t.overdue ? `${texto[t.status]}, atrasada` : texto[t.status],
      }))}
      leyenda={[['pending', 'Pendiente'], ['submitted', 'En revisión'], ['returned', 'Devuelta'], ['accepted', 'Terminada'], ['overdue', 'Atrasada']]}
    />
  )
}

// Todo el proyecto: cuántos estudiantes terminaron cada tarea.
export function GanttGeneral({ inicio, fin, tareas }) {
  return (
    <Gantt
      inicio={inicio}
      fin={fin}
      barras={tareas.map((t) => {
        const total = t.progress.length
        const listos = t.progress.filter((p) => p.status === 'accepted').length
        return {
          id: t.id, nombre: t.name, inicio: t.start_date, fin: t.end_date, horas: t.hours, estado: 'pending',
          avance: total ? (listos / total) * 100 : 0,
          texto: total ? `Terminada por ${listos} de ${total}` : 'Sin estudiantes',
        }
      })}
      leyenda={[['accepted', 'Parte de los estudiantes que ya la terminó'], ['pending', 'Falta']]}
    />
  )
}
