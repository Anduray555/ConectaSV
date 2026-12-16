import { useCallback, useEffect, useState } from 'react'
import { Alert, Card, Skeleton, Tag } from 'antd'
import { companyInterviewsApi } from '../../api/interviews'
import { companyOffersApi } from '../../api/offers'
import { parseApiError } from '../../api/errors'
import { opcionesOferta } from '../../utils/ofertas'
import EstadoVacio from '../../components/dashboard/EstadoVacio'
import BarraFiltros from '../../components/dashboard/BarraFiltros'
import Paginacion from '../../components/dashboard/Paginacion'
import usePaginacion from '../../hooks/usePaginacion'
import usePorPagina from '../../hooks/usePorPagina'
import useAuth from '../../hooks/useAuth'
import useFiltrosUrl from '../../hooks/useFiltrosUrl'
import { PERMISO, tienePermiso } from '../../utils/permisos'
import { IconCalendario } from '../../assets/icons/dashboard/Iconos'
import { ESTADOS_POSTULACION, MODALIDAD_ENTREVISTA, SITUACION_ENTREVISTA } from '../../utils/postulaciones'
import PanelEntrevista from './PanelEntrevista'

// Entrevistas de la empresa. Dos vistas en la misma pantalla (sin modal): la lista y, al elegir una
// entrevista, el detalle del candidato a todo el ancho, con "Volver a la lista". Por defecto se ven
// todas: primero las por realizar (la más próxima arriba) y después las realizadas y canceladas (la
// más reciente arriba). Filtros con BarraFiltros: buscador por nombre y facetas de oferta y
// situación (varias); se pide todo una vez y se filtra aquí, con las facetas en la URL.
// La primera entrevista de un candidato se agenda desde Candidatos.

const SITUACIONES = ['upcoming', 'done', 'cancelled']

// '15 dic' y '10:00 a. m.' en la hora del navegador.
const dia = (iso) => new Date(iso).toLocaleDateString('es-SV', { day: 'numeric', month: 'short' })
const hora = (iso) => new Date(iso).toLocaleTimeString('es-SV', { hour: 'numeric', minute: '2-digit' })
const diaSemana = (iso) => new Date(iso).toLocaleDateString('es-SV', { weekday: 'long' })

// Una fila de la lista. Al elegirla, la pantalla cambia al detalle del candidato.
function ItemEntrevista({ entrevista: e, onElegir }) {
  const { student, offer, state } = e.application
  const situacion = SITUACION_ENTREVISTA[e.status]
  const estado = ESTADOS_POSTULACION[state]

  return (
    <button
      type="button"
      className={`roles-item entrevista-item ${e.status}`}
      onClick={() => onElegir(e.application.id)}
    >
      <span className="entrevista-fecha">
        <strong>{dia(e.at)}</strong>
        <span>{hora(e.at)}</span>
        <small>{diaSemana(e.at)}</small>
      </span>
      <span className="entrevista-item-info">
        <strong>{student.name}</strong>
        <small>{offer.title} · {MODALIDAD_ENTREVISTA[e.modality]}</small>
        <span className="entrevista-item-etiquetas">
          <Tag color={situacion.color}>{situacion.texto}</Tag>
          {e.rescheduled && e.status === 'upcoming' && <Tag color="orange">Reprogramada</Tag>}
          <span className={`empresa-estado ${estado.clase}`}>{estado.texto}</span>
        </span>
      </span>
    </button>
  )
}

function EntrevistasEmpresa() {
  // La lista de ofertas (para mostrar solo las publicadas) pide "Ver ofertas"; sin ese permiso, el
  // filtro usa las ofertas de las propias entrevistas.
  const verOfertas = tienePermiso(useAuth().user, PERMISO.VER_OFERTAS)
  const filtrosUrl = useFiltrosUrl()
  const ofertaId = filtrosUrl.texto('oferta')
  const situaciones = filtrosUrl.lista('situacion').filter((x) => SITUACIONES.includes(x))
  const [busqueda, setBusqueda] = useState('')

  const [ofertas, setOfertas] = useState([])
  const [entrevistas, setEntrevistas] = useState(null) // null = cargando
  const [error, setError] = useState('')
  // Postulación abierta en el detalle (null = se ve la lista). Se guarda la postulación y no la fila:
  // así el detalle sigue abierto aunque tras un cambio la entrevista ya no entre en el filtro.
  const [elegida, setElegida] = useState(null)
  const [version, setVersion] = useState(0) // sube tras un cambio en el panel para recargar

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
  }, [version])

  const alCambiar = useCallback(() => setVersion((v) => v + 1), [])

  // ---------- Filtros (en el navegador) ----------
  const todas = entrevistas ?? [] // ya vienen ordenadas por el backend
  const texto = busqueda.trim().toLowerCase()
  const pasa = {
    oferta: (e) => !ofertaId || String(e.application.offer.id) === ofertaId,
    situacion: (e) => !situaciones.length || situaciones.includes(e.status),
    texto: (e) => !texto || e.application.student.name.toLowerCase().includes(texto),
  }
  const conFiltros = (excepto) => todas.filter((e) => Object.entries(pasa).every(([k, f]) => k === excepto || f(e)))
  const visibles = conFiltros(null)
  const contar = (excepto, clave) => conFiltros(excepto).reduce((c, e) => ({ ...c, [clave(e)]: (c[clave(e)] ?? 0) + 1 }), {})
  const porSituacion = contar('situacion', (e) => e.status)
  const porOferta = contar('oferta', (e) => String(e.application.offer.id))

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
      clave: 'situacion', etiqueta: 'Situación', multiple: true, valor: situaciones,
      onChange: (v) => filtrosUrl.poner({ situacion: v }),
      opciones: SITUACIONES.map((x) => ({ value: x, label: SITUACION_ENTREVISTA[x].texto, conteo: porSituacion[x] ?? 0 })),
    },
  ]

  // Paginación del tamaño de la pantalla (cuenta las columnas de la cuadrícula). Se pagina la lista
  // ya ordenada y luego se agrupa la página; la reserva cubre los títulos de grupo y el borde.
  const [refLista, porPagina] = usePorPagina({ selector: '.entrevista-item', reserva: 130 })
  const paginacion = usePaginacion(visibles, porPagina, `${ofertaId}|${situaciones}|${texto}`)
  const porRealizar = paginacion.visibles.filter((e) => e.status === 'upcoming')
  const anteriores = paginacion.visibles.filter((e) => e.status !== 'upcoming')
  const grupos = [['Por realizar', porRealizar], ['Anteriores', anteriores]].filter(([, l]) => l.length > 0)
  const total = (estado) => todas.filter((e) => e.status === estado).length

  return (
    <section className="empresa-vista">
      <header className="empresa-encabezado">
        <div>
          <h2>Entrevistas</h2>
          <p>{total('upcoming')} por realizar · {total('done')} realizadas</p>
        </div>
      </header>

      {elegida ? (
        <PanelEntrevista id={elegida} onCambio={alCambiar} onCerrar={() => setElegida(null)} />
      ) : (
        <>
          <BarraFiltros
            busqueda={{ valor: busqueda, onChange: setBusqueda, placeholder: 'Buscar candidato por nombre...' }}
            facetas={facetas}
            onLimpiar={() => {
              filtrosUrl.poner({ oferta: '', situacion: [] })
              setBusqueda('')
            }}
          />

          {error && <Alert type="error" showIcon closable title={error} onClose={() => setError('')} />}
          {entrevistas === null && <div className="tarjeta"><Skeleton active paragraph={{ rows: 4 }} /></div>}

          {entrevistas !== null && visibles.length === 0 && (
            <EstadoVacio
              Icono={IconCalendario}
              titulo={todas.length === 0 ? 'Aún no hay entrevistas' : 'Sin entrevistas con estos filtros'}
              texto={todas.length === 0
                ? 'Invita a un candidato a entrevista desde Candidatos y aparecerá aquí, con sus apuntes.'
                : 'Prueba quitando algún filtro.'}
            />
          )}

          {visibles.length > 0 && (
            <Card size="small" className="entrevistas-lista">
              <div ref={refLista} className="entrevista-items">
                {grupos.map(([titulo, lista]) => (
                  <div key={titulo} className="entrevista-grupo">
                    <h3 className="entrevista-grupo-titulo">{titulo}</h3>
                    {lista.map((e) => <ItemEntrevista key={e.id} entrevista={e} onElegir={setElegida} />)}
                  </div>
                ))}
              </div>
            </Card>
          )}
          {visibles.length > 0 && (
            <Paginacion paginacion={paginacion} unidad={['entrevista', 'entrevistas']} />
          )}
        </>
      )}
    </section>
  )
}

export default EntrevistasEmpresa
