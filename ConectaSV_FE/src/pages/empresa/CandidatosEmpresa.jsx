import { useCallback, useEffect, useState } from 'react'
import { Alert, Avatar, Skeleton } from 'antd'
import { companyApplicationsApi } from '../../api/applications'
import { companyOffersApi } from '../../api/offers'
import { catalogApi } from '../../api/catalogs'
import { parseApiError } from '../../api/errors'
import EstadoVacio from '../../components/dashboard/EstadoVacio'
import BarraFiltros from '../../components/dashboard/BarraFiltros'
import Paginacion from '../../components/dashboard/Paginacion'
import usePaginacion from '../../hooks/usePaginacion'
import usePorPagina from '../../hooks/usePorPagina'
import useAuth from '../../hooks/useAuth'
import useFiltrosUrl from '../../hooks/useFiltrosUrl'
import { PERMISO, tienePermiso } from '../../utils/permisos'
import { IconPerfil } from '../../assets/icons/dashboard/Iconos'
import { fechaCorta, opcionesOferta } from '../../utils/ofertas'
import { ESTADOS_POSTULACION, iniciales } from '../../utils/postulaciones'
import DetalleCandidato from './DetalleCandidato'

// Candidatos: postulaciones a las ofertas de la empresa (owner y reclutadores), de mayor a menor
// compatibilidad. Filtros con la barra de empresa (BarraFiltros): buscador por nombre o carrera y
// facetas de oferta, estado (varios), universidad (varias) y compatibilidad mínima. Se pide todo una
// vez y se filtra aquí; las facetas viven en la URL para poder enlazarlas (Mis Ofertas, Dashboard).
// Sin elegir estado no se muestran las retiradas (se ven marcando "Retirado").

const ESTADOS = ['pending', 'reviewing', 'interview', 'in_process', 'selected', 'rejected', 'withdrawn']
const COMPATIBILIDAD = [
  { value: '50', label: '50% o más', corto: '50%+' },
  { value: '70', label: '70% o más', corto: '70%+' },
  { value: '80', label: '80% o más', corto: '80%+' },
  { value: '100', label: '100%', corto: '100%' },
]

const nombreUniversidad = (u) => u.short_name ?? u.name

function TarjetaCandidato({ postulacion: p, onAbrir }) {
  const estado = ESTADOS_POSTULACION[p.state]

  return (
    <button type="button" className="tarjeta empresa-candidato" onClick={() => onAbrir(p.id)}>
      <Avatar className="siglas" src={p.student.avatar_url} size={45} style={{ background: '#edf2ff', color: '#1a5bfa', fontWeight: 700 }}>
        {iniciales(p.student.name)}
      </Avatar>

      <div>
        <h3>{p.student.name}</h3>
        <p>{p.student.career.name} · {p.student.university.short_name ?? p.student.university.name}</p>
        <p className="empresa-candidato-oferta">{p.offer.title} · {p.offer.type} · postuló el {fechaCorta(p.created_at)}</p>
        <ul className="etiquetas">
          {p.student.tags.slice(0, 6).map((t) => (
            <li key={t.id} className={p.matched_tag_ids.includes(t.id) ? 'coincide' : undefined}>{t.name}</li>
          ))}
        </ul>
      </div>

      <div className="empresa-candidato-estado">
        <span className={`empresa-estado ${estado.clase}`}>{estado.texto}</span>
        <span className="empresa-match">{p.match}%<small>compatibilidad</small></span>
      </div>
    </button>
  )
}

function CandidatosEmpresa() {
  // La lista de ofertas (para mostrar solo las publicadas) pide "Ver ofertas"; sin ese permiso, el
  // filtro usa las ofertas de los propios candidatos.
  const verOfertas = tienePermiso(useAuth().user, PERMISO.VER_OFERTAS)
  const filtrosUrl = useFiltrosUrl()
  const ofertaId = filtrosUrl.texto('oferta')
  const estados = filtrosUrl.lista('estado').filter((e) => ESTADOS.includes(e))
  const universidades = filtrosUrl.lista('universidad')
  const compatUrl = filtrosUrl.texto('compat')
  const compat = COMPATIBILIDAD.some((c) => c.value === compatUrl) ? compatUrl : ''
  const [busqueda, setBusqueda] = useState('')

  const [ofertas, setOfertas] = useState([])
  const [catalogoUniversidades, setCatalogoUniversidades] = useState([])
  const [postulaciones, setPostulaciones] = useState(null) // null = cargando
  const [error, setError] = useState('')
  const [abierta, setAbierta] = useState(null) // id de la postulación en el panel lateral
  const [version, setVersion] = useState(0) // sube tras un cambio para recargar sin esqueleto

  useEffect(() => {
    if (verOfertas) companyOffersApi.list().then(setOfertas).catch(() => {})
  }, [verOfertas])

  // Todas las universidades registradas, aunque todavía no haya candidatos de alguna (con 0).
  useEffect(() => {
    catalogApi.universities().then(setCatalogoUniversidades).catch(() => {})
  }, [])

  useEffect(() => {
    let vigente = true
    companyApplicationsApi.list({ state: 'all' })
      .then(({ lista }) => vigente && setPostulaciones(lista))
      .catch((err) => {
        if (!vigente) return
        setError(parseApiError(err).message)
        setPostulaciones([])
      })
    return () => { vigente = false }
  }, [version])

  // El panel avisa cada cambio (incluido Pendiente -> En revisión al abrirlo): se actualiza la
  // tarjeta al momento y se vuelve a pedir la lista.
  const alCambiar = useCallback((actualizada) => {
    setPostulaciones((lista) => lista?.map((x) => (x.id === actualizada.id ? actualizada : x)) ?? lista)
    setVersion((v) => v + 1)
  }, [])

  // ---------- Filtros (en el navegador) ----------
  const todas = postulaciones ?? []
  const texto = busqueda.trim().toLowerCase()
  const pasa = {
    oferta: (p) => !ofertaId || String(p.offer.id) === ofertaId,
    // Sin estado elegido: todas menos las retiradas.
    estado: (p) => (estados.length ? estados.includes(p.state) : p.state !== 'withdrawn'),
    universidad: (p) => !universidades.length || universidades.includes(String(p.student.university.id)),
    compat: (p) => !compat || p.match >= Number(compat),
    texto: (p) => !texto || `${p.student.name} ${p.student.career.name}`.toLowerCase().includes(texto),
  }
  // Para los conteos de cada faceta se aplican los demás filtros, pero no el suyo.
  const conFiltros = (excepto) => todas.filter((p) => Object.entries(pasa).every(([k, f]) => k === excepto || f(p)))
  const lista = conFiltros(null)
  const contar = (excepto, clave) => conFiltros(excepto).reduce((c, p) => ({ ...c, [clave(p)]: (c[clave(p)] ?? 0) + 1 }), {})

  const porEstado = contar('estado', (p) => p.state)
  const porOferta = contar('oferta', (p) => String(p.offer.id))
  const porUniversidad = contar('universidad', (p) => String(p.student.university.id))
  // Catálogo completo más las de los candidatos (por si el catálogo no cargó).
  const universidadesDisponibles = [...new Map([
    ...catalogoUniversidades.map((u) => [String(u.id), u]),
    ...todas.map((p) => [String(p.student.university.id), p.student.university]),
  ]).entries()].sort(([, a], [, b]) => nombreUniversidad(a).localeCompare(nombreUniversidad(b)))

  const facetas = [
    {
      clave: 'oferta', etiqueta: 'Oferta', valor: ofertaId, todas: 'Todas las ofertas', ancho: 280,
      onChange: (v) => filtrosUrl.poner({ oferta: v }),
      opciones: (verOfertas
        ? opcionesOferta(ofertas, ofertaId)
        : [...new Map(todas.map((p) => [String(p.offer.id), { value: String(p.offer.id), label: p.offer.title }])).values()]
      ).map((o) => ({ ...o, conteo: porOferta[o.value] ?? 0 })),
    },
    {
      clave: 'estado', etiqueta: 'Estado', multiple: true, valor: estados,
      onChange: (v) => filtrosUrl.poner({ estado: v }),
      opciones: ESTADOS.map((e) => ({ value: e, label: ESTADOS_POSTULACION[e].texto, conteo: porEstado[e] ?? 0 })),
    },
    {
      clave: 'universidad', etiqueta: 'Universidad', multiple: true, valor: universidades,
      onChange: (v) => filtrosUrl.poner({ universidad: v }),
      opciones: universidadesDisponibles.map(([id, u]) => ({ value: id, label: nombreUniversidad(u), conteo: porUniversidad[id] ?? 0 })),
    },
    {
      clave: 'compat', etiqueta: 'Compatibilidad', valor: compat, todas: 'Cualquiera',
      onChange: (v) => filtrosUrl.poner({ compat: v }),
      opciones: COMPATIBILIDAD,
    },
  ]

  // Paginación del tamaño de la pantalla; vuelve a la página 1 al cambiar un filtro.
  const [refLista, porPagina] = usePorPagina({ selector: '.empresa-candidato' })
  const paginacion = usePaginacion(lista, porPagina, `${ofertaId}|${estados}|${universidades}|${compat}|${texto}`)

  const activas = todas.filter((p) => p.state !== 'withdrawn').length
  const filtrando = lista.length !== activas || estados.length > 0

  return (
    <section className="empresa-vista">
      <header className="empresa-encabezado">
        <div>
          <h2>Candidatos</h2>
          <p>
            {filtrando
              ? `Mostrando ${lista.length} de ${activas} ${activas === 1 ? 'postulación activa' : 'postulaciones activas'}`
              : `${activas} ${activas === 1 ? 'postulación activa' : 'postulaciones activas'}`}
            {' · de mayor a menor compatibilidad'}
          </p>
        </div>
      </header>

      <BarraFiltros
        busqueda={{ valor: busqueda, onChange: setBusqueda, placeholder: 'Buscar estudiante o carrera...' }}
        facetas={facetas}
        onLimpiar={() => {
          filtrosUrl.poner({ oferta: '', estado: [], universidad: [], compat: '' })
          setBusqueda('')
        }}
      />

      {error && <Alert type="error" showIcon closable title={error} onClose={() => setError('')} />}
      {postulaciones === null && <div className="tarjeta"><Skeleton avatar active /></div>}

      <div ref={refLista} className="lista-paginada">
        {paginacion.visibles.map((p) => <TarjetaCandidato key={p.id} postulacion={p} onAbrir={setAbierta} />)}
      </div>
      <Paginacion paginacion={paginacion} unidad={['candidato', 'candidatos']} />

      {postulaciones !== null && lista.length === 0 && (
        <EstadoVacio
          Icono={IconPerfil}
          titulo={todas.length === 0 ? 'Aún no tienes candidatos' : 'Sin candidatos con estos filtros'}
          texto={todas.length === 0
            ? 'Cuando los estudiantes postulen a tus ofertas publicadas, aparecerán aquí con su compatibilidad.'
            : 'Prueba quitando algún filtro.'}
        />
      )}

      <DetalleCandidato id={abierta} onCerrar={() => setAbierta(null)} onCambio={alCambiar} />
    </section>
  )
}

export default CandidatosEmpresa
