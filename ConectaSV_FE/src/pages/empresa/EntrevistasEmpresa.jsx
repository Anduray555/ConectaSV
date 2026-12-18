import { useCallback, useEffect, useState } from 'react'
import { Alert, Tag } from 'antd'
import { companyInterviewsApi } from '../../api/interviews'
import { companyOffersApi } from '../../api/offers'
import { parseApiError } from '../../api/errors'
import { opcionesOferta } from '../../utils/ofertas'
import EstadoVacio from '../../components/dashboard/EstadoVacio'
import BarraFiltros from '../../components/dashboard/BarraFiltros'
import ListaUnificada, { FilaLista } from '../../components/dashboard/ListaUnificada'
import useAuth from '../../hooks/useAuth'
import useFiltrosUrl from '../../hooks/useFiltrosUrl'
import { PERMISO, tienePermiso } from '../../utils/permisos'
import { IconCalendario } from '../../assets/icons/dashboard/Iconos'
import { ESTADOS_POSTULACION, MODALIDAD_ENTREVISTA, SITUACION_ENTREVISTA } from '../../utils/postulaciones'
import PanelEntrevista from './PanelEntrevista'

// Entrevistas de la empresa: la lista y, al hacer clic en una, el detalle del candidato en un modal
// (antes cambiaba la pantalla a una vista de detalle; se unificó con el resto el 2026-12-15). Por defecto se ven
// todas: primero las por realizar (la más próxima arriba) y después las realizadas y canceladas (la
// más reciente arriba). Filtros con BarraFiltros: buscador por nombre y facetas de oferta,
// situación (varias) y estado del candidato (varios; por defecto sin seleccionados, rechazados ni retirados);
// se pide todo una vez y se filtra aquí, con las facetas en la URL.
// La primera entrevista de un candidato se agenda desde Candidatos.

const SITUACIONES = ['upcoming', 'done', 'cancelled']

// Estado de la postulación del candidato. Sin elegir ninguno no se muestran las entrevistas de
// quienes ya fueron seleccionados, rechazados o se retiraron (proceso terminado; pedido del
// 2026-12-15): se ven marcándolos en el filtro "Candidato".
const ESTADOS = ['reviewing', 'interview', 'in_process', 'selected', 'finished', 'rejected', 'withdrawn']
const TERMINADOS = ['selected', 'finished', 'rejected', 'withdrawn']

// '15 dic' y '10:00 a. m.' en la hora del navegador.
const dia = (iso) => new Date(iso).toLocaleDateString('es-SV', { day: 'numeric', month: 'short' })
const hora = (iso) => new Date(iso).toLocaleTimeString('es-SV', { hour: 'numeric', minute: '2-digit' })
const diaSemana = (iso) => new Date(iso).toLocaleDateString('es-SV', { weekday: 'long' })

// Una fila de la lista: la fecha hace de avatar. Al hacer clic se abre el detalle del candidato.
function FilaEntrevista({ entrevista: e, onAbrir }) {
  const { student, offer, state } = e.application
  const situacion = SITUACION_ENTREVISTA[e.status]
  const estado = ESTADOS_POSTULACION[state]

  return (
    <FilaLista
      className={`fila-entrevista ${e.status}`}
      onAbrir={() => onAbrir(e.application.id)}
      etiqueta={`Ver detalle de ${student.name}`}
      avatar={(
        <span className="fila-fecha">
          <strong>{dia(e.at).split(' ')[0]}</strong>
          <small>{dia(e.at).split(' ')[1]}</small>
        </span>
      )}
      titulo={student.name}
      meta={`${hora(e.at)} · ${diaSemana(e.at)} · ${offer.title} · ${MODALIDAD_ENTREVISTA[e.modality]}`}
      lado={(
        <>
          {e.rescheduled && e.status === 'upcoming' && <Tag color="orange">Reprogramada</Tag>}
          <Tag color={situacion.color}>{situacion.texto}</Tag>
          <span className={`empresa-estado ${estado.clase}`}>{estado.texto}</span>
        </>
      )}
    />
  )
}

function EntrevistasEmpresa() {
  // La lista de ofertas (para mostrar solo las publicadas) pide "Ver ofertas"; sin ese permiso, el
  // filtro usa las ofertas de las propias entrevistas.
  const verOfertas = tienePermiso(useAuth().user, PERMISO.VER_OFERTAS)
  const filtrosUrl = useFiltrosUrl()
  const ofertaId = filtrosUrl.texto('oferta')
  const situaciones = filtrosUrl.lista('situacion').filter((x) => SITUACIONES.includes(x))
  const estados = filtrosUrl.lista('estado').filter((x) => ESTADOS.includes(x))
  const [busqueda, setBusqueda] = useState('')

  const [ofertas, setOfertas] = useState([])
  const [entrevistas, setEntrevistas] = useState(null) // null = cargando
  const [error, setError] = useState('')
  // Postulación abierta en el detalle (null = cerrado). Se guarda la postulación y no la fila: así
  // el detalle sigue abierto aunque tras un cambio la entrevista ya no entre en el filtro.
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
    estado: (e) => (estados.length ? estados.includes(e.application.state) : !TERMINADOS.includes(e.application.state)),
    texto: (e) => !texto || e.application.student.name.toLowerCase().includes(texto),
  }
  const conFiltros = (excepto) => todas.filter((e) => Object.entries(pasa).every(([k, f]) => k === excepto || f(e)))
  const visibles = conFiltros(null)
  const contar = (excepto, clave) => conFiltros(excepto).reduce((c, e) => ({ ...c, [clave(e)]: (c[clave(e)] ?? 0) + 1 }), {})
  const porSituacion = contar('situacion', (e) => e.status)
  const porOferta = contar('oferta', (e) => String(e.application.offer.id))
  const porEstado = contar('estado', (e) => e.application.state)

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
    {
      clave: 'estado', etiqueta: 'Candidato', multiple: true, valor: estados,
      onChange: (v) => filtrosUrl.poner({ estado: v }),
      opciones: ESTADOS.map((x) => ({ value: x, label: ESTADOS_POSTULACION[x].texto, conteo: porEstado[x] ?? 0 })),
    },
  ]

  return (
    <section className="empresa-vista">
      {error && <Alert type="error" showIcon closable title={error} onClose={() => setError('')} />}

      {/* Ya vienen ordenadas: primero las por realizar (la más próxima arriba), luego las demás. */}
      <ListaUnificada
        items={visibles}
        clave={`${ofertaId}|${situaciones}|${estados}|${texto}`}
        cargando={entrevistas === null}
        unidad={['entrevista', 'entrevistas']}
        filtros={(
          <BarraFiltros
            busqueda={{ valor: busqueda, onChange: setBusqueda, placeholder: 'Buscar candidato por nombre...' }}
            facetas={facetas}
            onLimpiar={() => {
              filtrosUrl.poner({ oferta: '', situacion: [], estado: [] })
              setBusqueda('')
            }}
          />
        )}
        fila={(e) => <FilaEntrevista entrevista={e} onAbrir={setElegida} />}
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

      <PanelEntrevista id={elegida} onCambio={alCambiar} onCerrar={() => setElegida(null)} />
    </section>
  )
}

export default EntrevistasEmpresa
