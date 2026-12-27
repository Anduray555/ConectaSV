import { useCallback, useEffect, useState } from 'react'
import { Alert, Avatar } from 'antd'
import { companyApplicationsApi } from '../../api/applications'
import { companyOffersApi } from '../../api/offers'
import { parseApiError } from '../../api/errors'
import EstadoVacio from '../../components/dashboard/EstadoVacio'
import BarraFiltros from '../../components/dashboard/BarraFiltros'
import ListaUnificada, { FilaLista } from '../../components/dashboard/ListaUnificada'
import useAuth from '../../hooks/useAuth'
import useFiltrosUrl from '../../hooks/useFiltrosUrl'
import { PERMISO, tienePermiso } from '../../utils/permisos'
import { IconPerfil, IconProyecto } from '../../assets/icons/dashboard/Iconos'
import { ESTADOS_OFERTA, esEmpleo, fechaCorta } from '../../utils/ofertas'
import CandidatosOferta from './CandidatosOferta'
import DetalleCandidato from './DetalleCandidato'

// Candidatos, agrupados por oferta (pedido del 2026-12-27): primero la lista de ofertas y, al hacer
// clic en una, el panel con quienes postularon a ella (CandidatosOferta). La oferta abierta va en la
// URL (?oferta=3): se enlaza desde Mis Ofertas y el Dashboard, y "Atrás" del navegador vuelve a la lista.
// Nunca salen los borradores (nadie puede postular a ellos) y, sin elegir estado, tampoco las cerradas
// (pedido del 2026-12-27): se ven marcando "Cerrada". Un enlace directo a una cerrada sí abre su panel.

const ESTADOS = ['published', 'closed', 'suspended']
const TIPOS = ['Trabajo', 'Práctica', 'Servicio Social']
const textoTipo = (nombre) => (esEmpleo(nombre) ? 'Empleo' : nombre)

// Filtros propios del panel de una oferta: se borran al entrar y al salir de ella.
const SIN_FILTROS_PANEL = { estado: [], universidad: [], compat: '' }

// id de oferta -> sus postulaciones, en el orden en que llegan (compatibilidad).
function agrupar(postulaciones) {
  const grupos = new Map()
  postulaciones.forEach((p) => grupos.set(p.offer.id, [...(grupos.get(p.offer.id) ?? []), p]))
  return grupos
}

const datosOferta = (o) => [
  textoTipo(o.type.name),
  `${o.remaining_slots} de ${o.slots} ${o.slots === 1 ? 'cupo libre' : 'cupos libres'}`,
  o.application_deadline && `Hasta el ${fechaCorta(o.application_deadline)}`,
].filter(Boolean).join(' · ')

function FilaOferta({ oferta: o, candidatos, sinRevisar, onAbrir }) {
  const estado = ESTADOS_OFERTA[o.status]

  return (
    <FilaLista
      onAbrir={onAbrir}
      etiqueta={`Ver candidatos de ${o.title}`}
      avatar={<Avatar shape="square" icon={<IconProyecto />} style={{ background: '#edf2ff', color: '#1a5bfa' }} />}
      titulo={o.title}
      meta={`${candidatos} ${candidatos === 1 ? 'candidato' : 'candidatos'} · ${datosOferta(o)}`}
      lado={(
        <>
          {sinRevisar > 0 && <span className="fila-match candidatos-sin-revisar">{sinRevisar} sin revisar</span>}
          {estado && <span className={`empresa-estado ${estado.clase}`}>{estado.texto}</span>}
        </>
      )}
    />
  )
}

function CandidatosEmpresa() {
  // La lista de ofertas pide "Ver ofertas". Sin ese permiso se arma con las ofertas de los propios
  // candidatos: sin fecha límite, y sin las que no tienen postulaciones.
  const verOfertas = tienePermiso(useAuth().user, PERMISO.VER_OFERTAS)
  const filtrosUrl = useFiltrosUrl()
  const ofertaId = filtrosUrl.texto('oferta')
  const estados = filtrosUrl.lista('estadoOferta').filter((e) => ESTADOS.includes(e))
  const tipos = filtrosUrl.lista('tipo').filter((t) => TIPOS.includes(t))
  const [busqueda, setBusqueda] = useState('')

  const [ofertas, setOfertas] = useState(null) // null = cargando
  const [postulaciones, setPostulaciones] = useState(null) // null = cargando
  const [error, setError] = useState('')
  const [abierta, setAbierta] = useState(null) // id de la postulación abierta en el modal
  const [version, setVersion] = useState(0) // sube tras un cambio para recargar sin esqueleto

  // También se recarga tras un cambio: seleccionar usa un cupo y puede cerrar la oferta.
  useEffect(() => {
    if (!verOfertas) return undefined
    let vigente = true
    companyOffersApi.list()
      .then((lista) => vigente && setOfertas(lista))
      .catch((err) => {
        if (!vigente) return
        setError(parseApiError(err).message)
        setOfertas((lista) => lista ?? [])
      })
    return () => { vigente = false }
  }, [verOfertas, version])

  useEffect(() => {
    let vigente = true
    companyApplicationsApi.list({ state: 'all' })
      .then(({ lista }) => vigente && setPostulaciones(lista))
      .catch((err) => {
        if (!vigente) return
        setError(parseApiError(err).message)
        setPostulaciones((lista) => lista ?? [])
      })
    return () => { vigente = false }
  }, [version])

  // El detalle avisa cada cambio (incluido Pendiente -> En revisión al abrirlo): se actualiza la
  // fila al momento y se vuelve a pedir la lista.
  const alCambiar = useCallback((actualizada) => {
    setPostulaciones((lista) => lista?.map((x) => (x.id === actualizada.id ? actualizada : x)) ?? lista)
    setVersion((v) => v + 1)
  }, [])

  const cargando = postulaciones === null || (verOfertas && ofertas === null)

  // ---------- Agrupar por oferta ----------
  const porOferta = agrupar(postulaciones ?? [])
  const grupos = [...new Map([
    ...[...porOferta.values()].map(([p]) => [p.offer.id, { ...p.offer, type: { name: p.offer.type } }]),
    ...(ofertas ?? []).filter((o) => o.status !== 'draft').map((o) => [o.id, o]),
  ]).values()]
    .map((oferta) => {
      const suyas = porOferta.get(oferta.id) ?? []
      return {
        id: oferta.id,
        oferta,
        postulaciones: suyas,
        candidatos: suyas.filter((p) => p.state !== 'withdrawn').length,
        sinRevisar: suyas.filter((p) => p.state === 'pending').length,
      }
    })
    // Primero las publicadas; dentro de cada grupo, la más reciente arriba.
    .sort((a, b) => (b.oferta.status === 'published') - (a.oferta.status === 'published') || b.id - a.id)

  const abiertaOferta = cargando ? null : grupos.find((g) => String(g.id) === ofertaId)

  // ---------- Filtros de la lista de ofertas ----------
  const texto = busqueda.trim().toLowerCase()
  const pasa = {
    texto: ({ oferta }) => !texto || oferta.title.toLowerCase().includes(texto),
    estado: ({ oferta }) => (estados.length ? estados.includes(oferta.status) : oferta.status !== 'closed'),
    tipo: ({ oferta }) => !tipos.length || tipos.includes(oferta.type.name),
  }
  const hayFiltros = Boolean(estados.length || tipos.length || texto)
  // Los conteos de cada faceta aplican los demás filtros, no el suyo.
  const conFiltros = (excepto) => grupos.filter((g) => Object.entries(pasa).every(([k, f]) => k === excepto || f(g)))
  const facetas = [
    {
      clave: 'estado', etiqueta: 'Estado', multiple: true, valor: estados,
      onChange: (v) => filtrosUrl.poner({ estadoOferta: v }),
      opciones: ESTADOS.map((e) => ({ value: e, label: ESTADOS_OFERTA[e].texto, conteo: conFiltros('estado').filter((g) => g.oferta.status === e).length })),
    },
    {
      clave: 'tipo', etiqueta: 'Tipo', multiple: true, valor: tipos,
      onChange: (v) => filtrosUrl.poner({ tipo: v }),
      opciones: TIPOS.map((t) => ({ value: t, label: textoTipo(t), conteo: conFiltros('tipo').filter((g) => g.oferta.type.name === t).length })),
    },
  ]

  // Sin filtros y con grupos, lo único que puede faltar son las cerradas, ocultas por defecto.
  const vacio = grupos.length === 0
    ? { titulo: 'Aún no tienes candidatos', texto: 'Cuando publiques una oferta aparecerá aquí, con los estudiantes que postulen a ella.' }
    : hayFiltros
      ? { titulo: 'Sin ofertas con estos filtros', texto: 'Prueba quitando algún filtro. Las ofertas cerradas se ven marcando "Cerrada" en Estado.' }
      : { titulo: 'No tienes ofertas abiertas', texto: 'Para ver los candidatos de las cerradas, marca "Cerrada" en el filtro Estado.' }

  return (
    <section className="empresa-vista">
      {error && <Alert type="error" showIcon closable title={error} onClose={() => setError('')} />}

      {abiertaOferta ? (
        <CandidatosOferta
          key={abiertaOferta.id}
          oferta={abiertaOferta.oferta}
          datos={datosOferta(abiertaOferta.oferta)}
          postulaciones={abiertaOferta.postulaciones}
          onAbrir={setAbierta}
          onVolver={() => filtrosUrl.poner({ oferta: '', ...SIN_FILTROS_PANEL }, { historial: true })}
        />
      ) : (
        <ListaUnificada
          key="ofertas"
          items={cargando ? [] : conFiltros(null)}
          clave={`${estados}|${tipos}|${texto}`}
          cargando={cargando}
          unidad={['oferta', 'ofertas']}
          filtros={(
            <BarraFiltros
              busqueda={{ valor: busqueda, onChange: setBusqueda, placeholder: 'Buscar oferta...' }}
              facetas={facetas}
              onLimpiar={() => {
                filtrosUrl.poner({ estadoOferta: [], tipo: [] })
                setBusqueda('')
              }}
            />
          )}
          fila={(g) => (
            <FilaOferta
              oferta={g.oferta}
              candidatos={g.candidatos}
              sinRevisar={g.sinRevisar}
              onAbrir={() => filtrosUrl.poner({ ...SIN_FILTROS_PANEL, oferta: String(g.id) }, { historial: true })}
            />
          )}
          vacio={(
            <EstadoVacio
              Icono={IconPerfil}
              {...vacio}
            />
          )}
        />
      )}

      <DetalleCandidato id={abierta} onCerrar={() => setAbierta(null)} onCambio={alCambiar} />
    </section>
  )
}

export default CandidatosEmpresa
