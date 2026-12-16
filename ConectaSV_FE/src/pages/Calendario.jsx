import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import dayjs from 'dayjs'
import { Alert, Button, Calendar, Segmented, Select } from 'antd'
import { IconCalendario } from '../assets/icons/dashboard/Iconos'
import useEventosCalendario from '../hooks/useEventosCalendario'
import { MESES, TIPOS_EVENTO, horaCorta, horaDeEvento, rangoAnio, rangoMes, rutaDeEvento, textoDia } from '../utils/calendario'

// Pantalla "Calendario" de los tres roles (diseño "calendario_conectasv" del 2026-12-15): el mes (o
// el año) con los eventos en cada día y, a la derecha, la agenda del día elegido. Los eventos son
// automáticos (GET /api/calendar): entrevistas, cierres de postulación e inicio y fin de ofertas.
// No hay eventos personales: las entrevistas se agendan donde ya se hacía (decisión del 2026-12-15).
// Al hacer clic en un evento de la agenda se abre la pantalla donde se gestiona.

// El admin (provisional) solo recibe cierres e inicios de ofertas.
const LEYENDA = { admin: ['deadline', 'start'], otros: ['interview', 'deadline', 'start', 'end'] }
const MAX_POR_DIA = 2

// Una línea por evento dentro de la celda del día ("10:00 Entrevista: Ana..."); el detalle completo
// está en la agenda de la derecha.
function PildoraEvento({ evento: e }) {
  return (
    <li className={`cal-pildora ${TIPOS_EVENTO[e.type].clase}`} title={e.title}>
      {horaCorta(e) && <b>{horaCorta(e)}</b>} {e.title}
    </li>
  )
}

function Calendario({ rol }) {
  const navigate = useNavigate()
  const [fecha, setFecha] = useState(() => dayjs())
  const [modo, setModo] = useState('month') // 'month' (mes) | 'year' (año)
  const rango = modo === 'year' ? rangoAnio(fecha.year()) : rangoMes(fecha.year(), fecha.month())
  const { porDia, error } = useEventosCalendario(rango.desde, rango.hasta)

  const elegido = fecha.format('YYYY-MM-DD')
  const delDia = porDia[elegido] ?? []
  const anioActual = new Date().getFullYear()
  const anios = Array.from({ length: 5 }, (_, i) => anioActual - 2 + i)

  function celda(actual, info) {
    if (info.type === 'month') {
      // Vista de año: cuántos eventos tiene cada mes.
      const prefijo = actual.format('YYYY-MM')
      const total = Object.entries(porDia).filter(([dia]) => dia.startsWith(prefijo)).reduce((n, [, l]) => n + l.length, 0)
      return total > 0 ? <span className="cal-total-mes">{total === 1 ? '1 evento' : `${total} eventos`}</span> : null
    }
    const eventos = porDia[actual.format('YYYY-MM-DD')] ?? []
    if (!eventos.length) return null
    return (
      <ul className="cal-pildoras">
        {eventos.slice(0, MAX_POR_DIA).map((e) => <PildoraEvento key={e.id} evento={e} />)}
        {eventos.length > MAX_POR_DIA && <li className="cal-mas">+{eventos.length - MAX_POR_DIA} más</li>}
      </ul>
    )
  }

  return (
    <section className="calendario">
      {rol === 'admin' && (
        <Alert
          type="info"
          showIcon
          title="Calendario provisional"
          description="Por ahora muestra el cierre de postulaciones y el inicio de las ofertas publicadas en la plataforma. Su contenido se definirá con el feedback de la próxima revisión."
        />
      )}
      {error && <Alert type="error" showIcon title={error} />}

      <div className="calendario-cuerpo">
        <div className="calendario-mes">
          <Calendar
            value={fecha}
            mode={modo}
            onPanelChange={(d, m) => { setFecha(d); setModo(m) }}
            // Elegir un mes en la vista de año abre ese mes.
            onSelect={(d, { source }) => { setFecha(d); if (source === 'month') setModo('month') }}
            cellRender={celda}
            headerRender={() => (
              <div className="calendario-barra">
                <ul className="calendario-leyenda" aria-label="Tipos de evento">
                  {(LEYENDA[rol] ?? LEYENDA.otros).map((t) => <li key={t} className={TIPOS_EVENTO[t].clase}>{TIPOS_EVENTO[t].texto}</li>)}
                </ul>
                <div className="calendario-controles">
                  <Select
                    aria-label="Año"
                    value={fecha.year()}
                    onChange={(a) => setFecha(fecha.year(a))}
                    options={anios.map((a) => ({ value: a, label: a }))}
                  />
                  {modo === 'month' && (
                    <Select
                      aria-label="Mes"
                      value={fecha.month()}
                      onChange={(m) => setFecha(fecha.month(m))}
                      options={MESES.map((m, i) => ({ value: i, label: m }))}
                      style={{ width: 130 }}
                    />
                  )}
                  <Button onClick={() => { setFecha(dayjs()); setModo('month') }}>Hoy</Button>
                  <Segmented value={modo} onChange={setModo} options={[{ value: 'month', label: 'Mes' }, { value: 'year', label: 'Año' }]} />
                </div>
              </div>
            )}
          />
        </div>

        <aside className="calendario-agenda" aria-label="Agenda del día elegido">
          <header>
            <span>Día seleccionado</span>
            <h2>{textoDia(elegido)}</h2>
            <p>{delDia.length === 1 ? '1 evento' : `${delDia.length} eventos`}</p>
          </header>

          {delDia.length === 0 ? (
            <div className="calendario-libre">
              <IconCalendario />
              <strong>Día libre</strong>
              <p>No hay entrevistas ni fechas de ofertas este día.</p>
            </div>
          ) : (
            <ul className="calendario-eventos">
              {delDia.map((e) => {
                const ruta = rutaDeEvento(e, rol)
                const contenido = (
                  <>
                    <span className="calendario-evento-cabecera">
                      <span className={`cal-etiqueta ${TIPOS_EVENTO[e.type].clase}`}>{TIPOS_EVENTO[e.type].texto}</span>
                      <small>{horaDeEvento(e) || 'Todo el día'}</small>
                    </span>
                    <strong>{e.title}</strong>
                    {e.meta && <small>{e.meta}</small>}
                  </>
                )
                return (
                  <li key={e.id}>
                    {ruta
                      ? <button type="button" className="calendario-evento" onClick={() => navigate(ruta)}>{contenido}</button>
                      : <div className="calendario-evento">{contenido}</div>}
                  </li>
                )
              })}
            </ul>
          )}
        </aside>
      </div>
    </section>
  )
}

export default Calendario
