import { useState } from 'react'
import { Link } from 'react-router-dom'
import dayjs from 'dayjs'
import { Calendar } from 'antd'
import useEventosCalendario from '../../hooks/useEventosCalendario'
import { MESES, TIPOS_EVENTO, diaDeEvento, horaDeEvento, rangoMes, textoDia } from '../../utils/calendario'

// Versión pequeña del calendario para las pantallas de inicio de los tres roles (pedido del
// 2026-12-15): el mes con un punto en los días con eventos y los eventos del día elegido (por
// defecto hoy, y si hoy no hay, los próximos). "Ver calendario" abre la pantalla completa.
//   ruta: pantalla Calendario del rol.

const PROXIMOS = 3

function MiniCalendario({ ruta }) {
  const [fecha, setFecha] = useState(() => dayjs())
  const [elegidoPorUsuario, setElegidoPorUsuario] = useState(false)
  const { desde, hasta } = rangoMes(fecha.year(), fecha.month())
  const { eventos, porDia } = useEventosCalendario(desde, hasta)

  const hoy = dayjs().format('YYYY-MM-DD')
  const elegido = fecha.format('YYYY-MM-DD')
  const delDia = porDia[elegido] ?? []
  // Sin elegir un día y sin eventos hoy, se muestran los próximos del mes.
  const mostrarProximos = !elegidoPorUsuario && delDia.length === 0
  const lista = mostrarProximos
    ? eventos.filter((e) => diaDeEvento(e) >= hoy).slice(0, PROXIMOS)
    : delDia

  return (
    <section className="tarjeta mini-calendario" aria-label="Calendario">
      <header className="mini-calendario-cabecera">
        <h3>{MESES[fecha.month()]} {fecha.year()}</h3>
        <Link to={ruta}>Ver calendario →</Link>
      </header>

      <Calendar
        fullscreen={false}
        value={fecha}
        onPanelChange={(d) => setFecha(d)}
        onSelect={(d) => { setFecha(d); setElegidoPorUsuario(true) }}
        headerRender={({ value, onChange }) => (
          <div className="mini-calendario-nav">
            <button type="button" aria-label="Mes anterior" onClick={() => onChange(value.subtract(1, 'month'))}>‹</button>
            <button type="button" onClick={() => { onChange(dayjs()); setElegidoPorUsuario(false) }}>Hoy</button>
            <button type="button" aria-label="Mes siguiente" onClick={() => onChange(value.add(1, 'month'))}>›</button>
          </div>
        )}
        cellRender={(actual, info) => {
          if (info.type !== 'date') return null
          const eventos = porDia[actual.format('YYYY-MM-DD')] ?? []
          return eventos.length > 0 ? (
            <span className="mini-calendario-puntos" aria-label={`${eventos.length} eventos`}>
              {[...new Set(eventos.map((e) => e.type))].slice(0, 3).map((t) => <i key={t} className={TIPOS_EVENTO[t].clase} />)}
            </span>
          ) : null
        }}
      />

      <div className="mini-calendario-lista">
        <small>{mostrarProximos ? 'Próximos eventos' : textoDia(elegido)}</small>
        {lista.length === 0 && <p>{mostrarProximos ? 'No hay eventos próximos este mes.' : 'Día libre.'}</p>}
        <ul>
          {lista.map((e) => (
            <li key={e.id} className={TIPOS_EVENTO[e.type].clase}>
              <strong>{e.title}</strong>
              <span>
                {mostrarProximos ? `${textoDia(diaDeEvento(e))} · ` : ''}
                {horaDeEvento(e) || 'Todo el día'}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export default MiniCalendario
