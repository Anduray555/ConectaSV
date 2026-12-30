import { useCallback, useEffect, useState } from 'react'
import { Alert, Button, Segmented } from 'antd'
import { companyInterviewsApi } from '../../api/interviews'
import { companyOffersApi } from '../../api/offers'
import { parseApiError } from '../../api/errors'
import { opcionesOferta } from '../../utils/ofertas'
import EstadoVacio from '../../components/dashboard/EstadoVacio'
import BarraFiltros from '../../components/dashboard/BarraFiltros'
import ListaUnificada from '../../components/dashboard/ListaUnificada'
import AgendarEntrevista from '../../components/empresa/AgendarEntrevista'
import CalendarioEntrevistas from '../../components/empresa/CalendarioEntrevistas'
import FilaEntrevista from '../../components/empresa/FilaEntrevista'
import useAhora from '../../hooks/useAhora'
import useAuth from '../../hooks/useAuth'
import useFiltrosUrl from '../../hooks/useFiltrosUrl'
import { esEstaSemana, esHoy } from '../../utils/entrevistas'
import { PERMISO, tienePermiso } from '../../utils/permisos'
import { IconCalendario } from '../../assets/icons/dashboard/Iconos'
import { ESTADOS_POSTULACION, SITUACION_ENTREVISTA } from '../../utils/postulaciones'
import PanelEntrevista from './PanelEntrevista'

// Entrevistas de la empresa: la lista y, al hacer clic en una, el detalle del candidato en un modal
// (antes cambiaba la pantalla a una vista de detalle; se unificó con el resto el 2026-12-15). Por defecto se ven
// todas: primero las por realizar (la más próxima arriba) y después las realizadas y canceladas (la
// más reciente arriba). Filtros con BarraFiltros: buscador por nombre y facetas de oferta,
// situación (varias) y estado del candidato (varios; por defecto sin seleccionados, rechazados ni retirados);
// se pide todo una vez y se filtra aquí, con las facetas en la URL.
// La primera entrevista de un candidato se agenda desde Candidatos.
// Desde el 2026-12-28 (diseño "entrevistas_mejorada"): tarjetas de resumen, grupos Próximas y
// Anteriores, acciones en cada fila, botón para agendar otra y vista de calendario (?vista=calendario).

const SITUACIONES = ['upcoming', 'done', 'cancelled']

// Estado de la postulación del candidato. Sin elegir ninguno no se muestran las entrevistas de
// quienes ya fueron seleccionados, rechazados o se retiraron (proceso terminado; pedido del
// 2026-12-15): se ven marcándolos en el filtro "Candidato".
const ESTADOS = ['reviewing', 'interview', 'in_process', 'selected', 'finished', 'rejected', 'withdrawn']
const TERMINADOS = ['selected', 'finished', 'rejected', 'withdrawn']

const FECHAS = { hoy: { texto: 'Hoy', pasa: esHoy }, semana: { texto: 'Esta semana', pasa: esEstaSemana } }

// Tarjetas de arriba. Cada una cuenta y, al hacer clic, deja la lista solo con eso (otro clic lo quita).
const RESUMEN = [
  { clave: 'hoy', texto: 'Hoy', detalle: 'Entrevistas por realizar', filtros: { fecha: 'hoy', situacion: ['upcoming'] } },
  { clave: 'semana', texto: 'Esta semana', detalle: 'Por realizar, hasta el domingo', filtros: { fecha: 'semana', situacion: ['upcoming'] } },
  { clave: 'decidir', texto: 'Por decidir', detalle: 'Candidatos ya entrevistados', filtros: { estado: ['in_process'] } },
]
const SIN_FILTROS = { oferta: '', fecha: '', situacion: [], estado: [] }

const grupoDe = (e) => (e.status === 'upcoming' ? 'Próximas' : 'Anteriores')

function EntrevistasEmpresa() {
  // La lista de ofertas (para mostrar solo las publicadas) pide "Ver ofertas"; sin ese permiso, el
  // filtro usa las ofertas de las propias entrevistas.
  const { user } = useAuth()
  const verOfertas = tienePermiso(user, PERMISO.VER_OFERTAS)
  const puedeGestionar = tienePermiso(user, PERMISO.GESTIONAR_ENTREVISTAS)
  const ahora = useAhora()
  const filtrosUrl = useFiltrosUrl()
  const ofertaId = filtrosUrl.texto('oferta')
  const situaciones = filtrosUrl.lista('situacion').filter((x) => SITUACIONES.includes(x))
  const estados = filtrosUrl.lista('estado').filter((x) => ESTADOS.includes(x))
  const fecha = FECHAS[filtrosUrl.texto('fecha')] ? filtrosUrl.texto('fecha') : ''
  const enCalendario = filtrosUrl.texto('vista') === 'calendario'
  const [busqueda, setBusqueda] = useState('')
  const [agendando, setAgendando] = useState(false)

  const [ofertas, setOfertas] = useState([])
  const [entrevistas, setEntrevistas] = useState(null) // null = cargando
  const [error, setError] = useState('')
  // { id, entrevistaId, modo } de la postulación abierta en el detalle (null = cerrado). Se guarda la postulación y no la fila: así
  // el detalle sigue abierto aunque tras un cambio la entrevista ya no entre en el filtro.
  const [elegida, setElegida] = useState(null)
  const [version, setVersion] = useState(0) // sube tras un cambio en el panel para recargar
  // Al llegar la hora de una entrevista se recarga: el backend la pasa a realizada y al candidato a "En proceso".
  const recienCumplidas = (entrevistas ?? []).filter((e) => e.status === 'upcoming' && new Date(e.at).getTime() <= ahora).length

  useEffect(() => {
    if (verOfertas) companyOffersApi.list().then(setOfertas).catch(() => {})
  }, [verOfertas])

  useEffect(() => {
    let vigente = true
    companyInterviewsApi.list({ filter: 'all' })
      .then(({ lista }) => vigente && setEntrevistas(lista))
      .catch((err) => {
        if (!vigente) return
        setError(parseApiError(err).message)
        setEntrevistas([])
      })
    return () => { vigente = false }
  }, [version, recienCumplidas])

  const alCambiar = useCallback(() => setVersion((v) => v + 1), [])
  // tipo: 'reprogramar' | 'cancelar' | 'otra' | 'apuntes' para abrir el detalle ya en ese formulario o pestaña.
  const abrir = (e, tipo) => setElegida({ id: e.application.id, entrevistaId: e.id, modo: tipo ? { tipo, entrevista: e } : null })

  // ---------- Filtros (en el navegador) ----------
  const todas = entrevistas ?? [] // ya vienen ordenadas por el backend
  const texto = busqueda.trim().toLowerCase()
  const pasa = {
    oferta: (e) => !ofertaId || String(e.application.offer.id) === ofertaId,
    situacion: (e) => !situaciones.length || situaciones.includes(e.status),
    estado: (e) => (estados.length ? estados.includes(e.application.state) : !TERMINADOS.includes(e.application.state)),
    fecha: (e) => !fecha || FECHAS[fecha].pasa(e, ahora),
    texto: (e) => !texto || e.application.student.name.toLowerCase().includes(texto),
  }
  const conFiltros = (excepto) => todas.filter((e) => Object.entries(pasa).every(([k, f]) => k === excepto || f(e)))
  const visibles = conFiltros(null)
  const contar = (excepto, clave) => conFiltros(excepto).reduce((c, e) => ({ ...c, [clave(e)]: (c[clave(e)] ?? 0) + 1 }), {})
  const porSituacion = contar('situacion', (e) => e.status)
  const porOferta = contar('oferta', (e) => String(e.application.offer.id))
  const porEstado = contar('estado', (e) => e.application.state)
  const sinTerminar = todas.filter((e) => !TERMINADOS.includes(e.application.state))
  const proximaId = sinTerminar.find((e) => e.status === 'upcoming')?.id

  // ---------- Tarjetas de resumen (de todas, sin importar los filtros puestos) ----------
  const porRealizar = sinTerminar.filter((e) => e.status === 'upcoming')
  const totales = {
    hoy: porRealizar.filter((e) => esHoy(e, ahora)).length,
    semana: porRealizar.filter((e) => esEstaSemana(e, ahora)).length,
    decidir: new Set(todas.filter((e) => e.application.state === 'in_process').map((e) => e.application.id)).size,
  }
  const actuales = { oferta: ofertaId, fecha, situacion: situaciones, estado: estados }
  const activa = (r) => !texto && Object.entries({ ...SIN_FILTROS, ...r.filtros }).every(([k, v]) => String(v) === String(actuales[k]))
  function elegirResumen(r) {
    filtrosUrl.poner(activa(r) ? SIN_FILTROS : { ...SIN_FILTROS, ...r.filtros })
    setBusqueda('')
  }

  const facetas = [
    {
      clave: 'oferta', etiqueta: 'Oferta', valor: ofertaId, todas: 'Todas las ofertas', ancho: 280,
      onChange: (v) => filtrosUrl.poner({ oferta: v }),
      opciones: (verOfertas
        ? opcionesOferta(ofertas, ofertaId)
        : [...new Map(todas.map((e) => [String(e.application.offer.id), { value: String(e.application.offer.id), label: e.application.offer.title }])).values()]
      ).map((o) => ({ ...o, conteo: porOferta[o.value] ?? 0 })),
    },
    {
      clave: 'fecha', etiqueta: 'Fecha', valor: fecha, todas: 'Cualquier fecha',
      onChange: (v) => filtrosUrl.poner({ fecha: v }),
      opciones: Object.entries(FECHAS).map(([value, f]) => ({ value, label: f.texto, conteo: conFiltros('fecha').filter((e) => f.pasa(e, ahora)).length })),
    },
    {
      clave: 'situacion', etiqueta: 'Situación', multiple: true, valor: situaciones,
      onChange: (v) => filtrosUrl.poner({ situacion: v }),
      opciones: SITUACIONES.map((x) => ({ value: x, label: SITUACION_ENTREVISTA[x].texto, conteo: porSituacion[x] ?? 0 })),
    },
    {
      clave: 'estado', etiqueta: 'Candidato', multiple: true, valor: estados,
      onChange: (v) => filtrosUrl.poner({ estado: v }),
      opciones: ESTADOS.map((x) => ({ value: x, label: ESTADOS_POSTULACION[x].texto, conteo: porEstado[x] ?? 0 })),
    },
  ]

  const filtros = (
    <BarraFiltros
      busqueda={{ valor: busqueda, onChange: setBusqueda, placeholder: 'Buscar candidato por nombre...' }}
      facetas={facetas}
      onLimpiar={() => {
        filtrosUrl.poner(SIN_FILTROS)
        setBusqueda('')
      }}
    />
  )

  return (
    <section className={`empresa-vista${enCalendario ? ' entrevistas-calendario' : ''}`}>
      {error && <Alert type="error" showIcon closable title={error} onClose={() => setError('')} />}

      <header className="entrevistas-cabecera">
        <div>
          <h2>Agenda de entrevistas</h2>
          <p>Únete a las reuniones, reprograma y da seguimiento a cada candidato.</p>
        </div>
        <div className="entrevistas-cabecera-acciones">
          <Segmented
            aria-label="Formato de vista"
            value={enCalendario ? 'calendario' : 'lista'}
            onChange={(v) => filtrosUrl.poner({ vista: v === 'calendario' ? v : '' })}
            options={[{ value: 'lista', label: 'Lista' }, { value: 'calendario', label: 'Calendario' }]}
          />
          {puedeGestionar && (
            <Button type="primary" disabled={entrevistas === null} onClick={() => setAgendando(true)}>+ Agendar entrevista</Button>
          )}
        </div>
      </header>

      {enCalendario ? (
        <>
          <div className="lista-u lista-u-solo-barra">
            <div className="lista-u-barra">
              <div className="lista-u-filtros">{filtros}</div>
              <div className="lista-u-lado">
                <span className="lista-u-conteo">{visibles.length === 1 ? '1 entrevista' : `${visibles.length} entrevistas`}</span>
              </div>
            </div>
          </div>
          <CalendarioEntrevistas entrevistas={visibles} onAbrir={abrir} />
        </>
      ) : (
        <>
          <div className="entrevistas-resumen">
            {RESUMEN.map((r) => (
              <button key={r.clave} type="button" aria-pressed={activa(r)} onClick={() => elegirResumen(r)}>
                <strong>{entrevistas === null ? '–' : totales[r.clave]}</strong>
                <span>{r.texto}<small>{r.detalle}</small></span>
              </button>
            ))}
          </div>

          {/* Ya vienen ordenadas: primero las por realizar (la más próxima arriba), luego las demás. */}
          <ListaUnificada
            items={visibles}
            clave={`${ofertaId}|${fecha}|${situaciones}|${estados}|${texto}`}
            cargando={entrevistas === null}
            unidad={['entrevista', 'entrevistas']}
            grupo={grupoDe}
            filtros={filtros}
            fila={(e) => <FilaEntrevista entrevista={e} ahora={ahora} proxima={e.id === proximaId} onAbrir={abrir} />}
            vacio={(
              <EstadoVacio
                Icono={IconCalendario}
                titulo={todas.length === 0 ? 'Aún no hay entrevistas' : 'Sin entrevistas con estos filtros'}
                texto={todas.length === 0
                  ? 'Invita a un candidato a entrevista desde Candidatos y aparecerá aquí, con sus apuntes.'
                  : 'Prueba quitando algún filtro.'}
              />
            )}
          />
        </>
      )}

      {puedeGestionar && (
        <AgendarEntrevista abierto={agendando} entrevistas={todas} onCambio={alCambiar} onCerrar={() => setAgendando(false)} />
      )}
      <PanelEntrevista
        id={elegida?.id ?? null}
        entrevistaId={elegida?.entrevistaId}
        modoInicial={elegida?.modo ?? null}
        onCambio={alCambiar}
        onCerrar={() => setElegida(null)}
      />
    </section>
  )
}

export default EntrevistasEmpresa
