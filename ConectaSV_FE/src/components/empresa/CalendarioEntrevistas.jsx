import { useState } from 'react'
import dayjs from 'dayjs'
import { Button, Calendar } from 'antd'
import { IconCalendario } from '../../assets/icons/dashboard/Iconos'
import { MESES, agruparPorDia, horaCorta, horaDeEvento, textoDia } from '../../utils/calendario'
import { MODALIDAD_ENTREVISTA, SITUACION_ENTREVISTA } from '../../utils/postulaciones'

// Vista "Calendario" de la pestaña Entrevistas: el mes solo con las entrevistas que pasan los
// filtros y, a la derecha, las del día elegido. Un clic en una abre el detalle del candidato. Usa los
// mismos estilos que la pantalla Calendario (que además muestra las fechas de las ofertas).
const MAX_POR_DIA = 2

function CalendarioEntrevistas({ entrevistas, onAbrir }) {
  const [fecha, setFecha] = useState(() => dayjs())
  const ordenadas = [...entrevistas].sort((a, b) => new Date(a.at) - new Date(b.at))
  const porDia = agruparPorDia(ordenadas)
  const elegido = fecha.format('YYYY-MM-DD')
  const delDia = porDia[elegido] ?? []

  function celda(actual, info) {
    const lista = info.type === 'date' ? porDia[actual.format('YYYY-MM-DD')] ?? [] : []
    if (!lista.length) return null
    return (
      <ul className="cal-pildoras">
        {lista.slice(0, MAX_POR_DIA).map((e, i) => (
          <li
            key={e.id}
            className={`cal-pildora evento-entrevista ${e.status}${i > 0 ? ' cal-segunda' : ''}`}
            title={`${e.application.student.name} · ${SITUACION_ENTREVISTA[e.status].texto}`}
            // Con el teclado se llega a la misma entrevista desde la agenda del día.
            onClick={(ev) => { ev.stopPropagation(); setFecha(actual); onAbrir(e) }}
          >
            <b>{horaCorta(e)}</b> {e.application.student.name}
          </li>
        ))}
        {lista.length > MAX_POR_DIA && <li className="cal-mas cal-mas-dos">+{lista.length - MAX_POR_DIA}<span> más</span></li>}
        {lista.length > 1 && <li className="cal-mas cal-mas-una">+{lista.length - 1}<span> más</span></li>}
      </ul>
    )
  }

  return (
    <div className="calendario">
      <div className="calendario-cuerpo">
        <div className="calendario-mes">
          <Calendar
            value={fecha}
            mode="month"
            onSelect={setFecha}
            cellRender={celda}
            headerRender={() => (
              <div className="calendario-barra">
                <strong className="entrevistas-mes" aria-live="polite">{MESES[fecha.month()]} {fecha.year()}</strong>
                <div className="calendario-controles">
                  <Button aria-label="Mes anterior" onClick={() => setFecha(fecha.subtract(1, 'month'))}>‹</Button>
                  <Button onClick={() => setFecha(dayjs())}>Hoy</Button>
                  <Button aria-label="Mes siguiente" onClick={() => setFecha(fecha.add(1, 'month'))}>›</Button>
                </div>
              </div>
            )}
          />
        </div>

        <aside className="calendario-agenda" aria-label="Entrevistas del día elegido">
          <header>
            <span>Día seleccionado</span>
            <h2>{textoDia(elegido)}</h2>
            <p>{delDia.length === 1 ? '1 entrevista' : `${delDia.length} entrevistas`}</p>
          </header>
          {delDia.length === 0 ? (
            <div className="calendario-libre">
              <IconCalendario />
              <strong>Sin entrevistas</strong>
              <p>No hay entrevistas este día.</p>
            </div>
          ) : (
            <ul className="calendario-eventos">
              {delDia.map((e) => (
                <li key={e.id}>
                  <button type="button" className="calendario-evento" onClick={() => onAbrir(e)}>
                    <span className="calendario-evento-cabecera">
                      <span className={`cal-etiqueta evento-entrevista ${e.status}`}>{SITUACION_ENTREVISTA[e.status].texto}</span>
                      <small>{horaDeEvento(e)}</small>
                    </span>
                    <strong>{e.application.student.name}</strong>
                    <small>{e.application.offer.title} · {MODALIDAD_ENTREVISTA[e.modality]}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  )
}

export default CalendarioEntrevistas
