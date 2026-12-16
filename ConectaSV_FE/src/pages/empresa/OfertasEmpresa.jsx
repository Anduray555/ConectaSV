import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert, App, Avatar, Button, Popconfirm, Skeleton, Space, Tooltip } from 'antd'
import { companyOffersApi } from '../../api/offers'
import { parseApiError } from '../../api/errors'
import { IconProyecto } from '../../assets/icons/dashboard/Iconos'
import EstadoVacio from '../../components/dashboard/EstadoVacio'
import BarraFiltros from '../../components/dashboard/BarraFiltros'
import Paginacion from '../../components/dashboard/Paginacion'
import usePaginacion from '../../hooks/usePaginacion'
import usePorPagina from '../../hooks/usePorPagina'
import useAuth from '../../hooks/useAuth'
import useFiltrosUrl from '../../hooks/useFiltrosUrl'
import { ESTADOS_OFERTA, MODALIDADES, fechaCorta, haceCuanto, hoyIso, textoHoras, textoPago, textoUbicacion } from '../../utils/ofertas'
import FormularioOferta from './FormularioOferta'
import { PERMISO, tienePermiso } from '../../utils/permisos'

// Mis Ofertas: crear, editar, publicar y cerrar las ofertas de la empresa. Cada botón depende del
// rol interno (utils/permisos.js): un "Reclutador Jr." solo prepara borradores y alguien con
// permiso de publicar los publica desde aquí (filtro Estado › Borradores).
// Ciclo: Borrador -> Publicada -> Cerrada (se puede reabrir). "Suspendida" la pone un admin.
// Una empresa pendiente de aprobación solo puede guardar borradores.
// Reabrir es solo para la misma convocatoria (antes de su fecha límite). Una cerrada y vencida ya
// no se edita ni se reabre: se duplica en una oferta nueva, para no mezclar candidatos de dos
// convocatorias (revisión del 2026-12-09). La original queda cerrada con su historial.

// Filtros (BarraFiltros, en la URL): buscador por título y facetas de estado, tipo y modalidad
// (todas de varias opciones; sin elegir = todas).
const ESTADOS_FILTRO = [
  { value: 'draft', label: 'Borradores' },
  { value: 'published', label: 'Publicadas' },
  { value: 'closed', label: 'Cerradas' },
  { value: 'suspended', label: 'Suspendidas' },
]
const TIPOS_FILTRO = ['Trabajo', 'Práctica', 'Servicio Social']

const TIPOS = { Trabajo: 'Empleo', Práctica: 'Práctica', 'Servicio Social': 'Servicio Social' }

function TarjetaOfertaEmpresa({ oferta: o, empresa, puedePublicar, permisos, onEditar, onDuplicar, onAccion, onEliminar }) {
  const estado = ESTADOS_OFERTA[o.status]
  const vencida = o.application_deadline < hoyIso()
  // Se cerró sola al seleccionar al último candidato: para reabrirla hay que agregar cupos.
  const llena = o.remaining_slots === 0
  const terminada = o.status === 'closed' && vencida
  const pago = textoPago(o)

  const publicar = (
    <Button size="small" type="primary" disabled={!puedePublicar} onClick={() => onAccion(o, 'publish')}>Publicar</Button>
  )
  const reabrir = (
    <Button size="small" disabled={vencida || llena} onClick={() => onAccion(o, 'reopen')}>Reabrir</Button>
  )

  return (
    <article className="tarjeta empresa-oferta">
      <Avatar src={empresa?.logo_url} shape="square" size={45} style={{ background: '#edf2ff', color: '#1a5bfa', fontWeight: 700 }}>
        {empresa?.name?.slice(0, 2).toUpperCase()}
      </Avatar>

      <div className="empresa-oferta-datos">
        <h3>{o.title}</h3>
        <p>{[textoUbicacion(o), textoHoras(o), pago].filter(Boolean).join(' · ')}</p>
        <ul className="etiquetas">
          {o.tags.map((t) => <li key={t.id}>{t.name}</li>)}
        </ul>
        <div className="empresa-oferta-meta">
          <span className="empresa-estado">{TIPOS[o.type.name] ?? o.type.name}</span>
          <small>{o.remaining_slots} de {o.slots} {o.slots === 1 ? 'cupo libre' : 'cupos libres'}</small>
          {o.status !== 'draft' && permisos.verCandidatos && (
            <Link to={`/empresa/candidatos?oferta=${o.id}`}>
              {o.applications_count} {o.applications_count === 1 ? 'postulación' : 'postulaciones'} →
            </Link>
          )}
          <small>Postulaciones hasta el {fechaCorta(o.application_deadline)}</small>
          <small>
            {o.status === 'draft' ? `Creada ${haceCuanto(o.created_at)}` : o.published_at ? `Publicada ${haceCuanto(o.published_at)}` : ''}
            {o.created_by && ` por ${o.created_by}`}
          </small>
        </div>
      </div>

      <div className="empresa-acciones">
        <span className={`empresa-estado ${estado.clase}`}>{estado.texto}</span>

        {o.status === 'draft' && permisos.publicar && (puedePublicar ? publicar : (
          <Tooltip title="Podrás publicar cuando un administrador apruebe tu empresa.">{publicar}</Tooltip>
        ))}

        {o.status === 'published' && permisos.publicar && (
          <Popconfirm
            title="¿Cerrar esta oferta?"
            description="Dejará de verse en Explorar. Podrás reabrirla después."
            okText="Cerrar oferta"
            cancelText="Cancelar"
            onConfirm={() => onAccion(o, 'close')}
          >
            <Button size="small">Cerrar</Button>
          </Popconfirm>
        )}

        {o.status === 'closed' && !terminada && permisos.publicar && (llena ? (
          <Tooltip title="Todos los cupos están ocupados. Edita la oferta y agrega cupos para reabrirla.">
            {reabrir}
          </Tooltip>
        ) : reabrir)}

        {/* Un borrador lo edita quien hace borradores; una publicada o cerrada, quien publica. */}
        {o.status !== 'suspended' && !terminada && (o.status === 'draft' ? permisos.borradores : permisos.publicar) && (
          <Button size="small" onClick={() => onEditar(o)}>Editar</Button>
        )}

        {o.status !== 'suspended' && permisos.borradores && (
          <Tooltip title={terminada ? 'Esta convocatoria ya terminó. Duplícala para abrir una nueva con otras fechas.' : 'Crea una oferta nueva con estos datos.'}>
            <Button size="small" type={terminada ? 'primary' : 'default'} ghost={terminada} onClick={() => onDuplicar(o)}>Duplicar</Button>
          </Tooltip>
        )}

        {o.status === 'draft' && permisos.eliminar && (
          <Popconfirm
            title="¿Eliminar este borrador?"
            description="No se puede deshacer."
            okText="Eliminar"
            okButtonProps={{ danger: true }}
            cancelText="Cancelar"
            onConfirm={() => onEliminar(o)}
          >
            <Button size="small" danger>Eliminar</Button>
          </Popconfirm>
        )}
      </div>
    </article>
  )
}

function OfertasEmpresa() {
  const { message } = App.useApp()
  const { user } = useAuth()
  const empresa = user?.company_member?.company
  const puedePublicar = empresa?.status === 'approved'
  const permisos = {
    borradores: tienePermiso(user, PERMISO.BORRADORES),
    publicar: tienePermiso(user, PERMISO.PUBLICAR),
    eliminar: tienePermiso(user, PERMISO.ELIMINAR_BORRADORES),
    verCandidatos: tienePermiso(user, PERMISO.VER_CANDIDATOS),
  }
  const puedeCrear = permisos.borradores || permisos.publicar

  const [ofertas, setOfertas] = useState(null) // null = cargando
  const [error, setError] = useState('')
  const filtrosUrl = useFiltrosUrl()
  const estados = filtrosUrl.lista('estado')
  const tipos = filtrosUrl.lista('tipo')
  const modalidades = filtrosUrl.lista('modalidad')
  const [busqueda, setBusqueda] = useState('')
  const [editando, setEditando] = useState(null)

  useEffect(() => {
    companyOffersApi.list()
      .then(setOfertas)
      .catch((err) => {
        setError(parseApiError(err).message)
        setOfertas([])
      })
  }, [])

  // Reemplaza (o agrega al inicio) la oferta que devolvió la API.
  const reemplazar = (oferta) =>
    setOfertas((lista) => (lista.some((o) => o.id === oferta.id)
      ? lista.map((o) => (o.id === oferta.id ? oferta : o))
      : [oferta, ...lista]))

  async function accion(oferta, accion) {
    try {
      reemplazar(await companyOffersApi.changeStatus(oferta.id, accion))
      message.success({ publish: 'Oferta publicada.', close: 'Oferta cerrada.', reopen: 'Oferta publicada de nuevo.' }[accion])
    } catch (err) {
      message.error(parseApiError(err).message)
    }
  }

  async function eliminar(oferta) {
    try {
      await companyOffersApi.remove(oferta.id)
      setOfertas((lista) => lista.filter((o) => o.id !== oferta.id))
      message.success('Borrador eliminado.')
    } catch (err) {
      message.error(parseApiError(err).message)
    }
  }

  const lista = ofertas ?? []
  const texto = busqueda.trim().toLowerCase()
  const pasa = {
    estado: (o) => !estados.length || estados.includes(o.status),
    tipo: (o) => !tipos.length || tipos.includes(o.type?.name),
    modalidad: (o) => !modalidades.length || modalidades.includes(o.modality),
    texto: (o) => !texto || o.title.toLowerCase().includes(texto),
  }
  // Para los conteos de cada faceta se aplican los demás filtros, pero no el suyo.
  const conFiltros = (excepto) => lista.filter((o) => Object.entries(pasa).every(([k, f]) => k === excepto || f(o)))
  const visibles = conFiltros(null)
  const contar = (excepto, clave) => conFiltros(excepto).reduce((c, o) => ({ ...c, [clave(o)]: (c[clave(o)] ?? 0) + 1 }), {})
  const porEstado = contar('estado', (o) => o.status)
  const porTipo = contar('tipo', (o) => o.type?.name)
  const porModalidad = contar('modalidad', (o) => o.modality)

  // Paginación del tamaño de la pantalla; vuelve a la página 1 al cambiar un filtro.
  const [refLista, porPagina] = usePorPagina({ selector: '.empresa-oferta' })
  const paginacion = usePaginacion(visibles, porPagina, `${estados}|${tipos}|${modalidades}|${texto}`)

  const facetas = [
    {
      clave: 'estado', etiqueta: 'Estado', multiple: true, valor: estados,
      onChange: (v) => filtrosUrl.poner({ estado: v }),
      opciones: ESTADOS_FILTRO.map((e) => ({ ...e, conteo: porEstado[e.value] ?? 0 })),
    },
    {
      clave: 'tipo', etiqueta: 'Tipo', multiple: true, valor: tipos,
      onChange: (v) => filtrosUrl.poner({ tipo: v }),
      opciones: TIPOS_FILTRO.map((t) => ({ value: t, label: TIPOS[t], conteo: porTipo[t] ?? 0 })),
    },
    {
      clave: 'modalidad', etiqueta: 'Modalidad', multiple: true, valor: modalidades,
      onChange: (v) => filtrosUrl.poner({ modalidad: v }),
      opciones: MODALIDADES.map((m) => ({ ...m, conteo: porModalidad[m.value] ?? 0 })),
    },
  ]

  return (
    <section className="empresa-vista">
      <header className="empresa-encabezado">
        <div>
          <h2>Gestión de Ofertas</h2>
          <p>Crea, edita y administra las ofertas de empleo, práctica y servicio social de tu empresa.</p>
        </div>
        {puedeCrear && <Button type="primary" size="large" onClick={() => setEditando({})}>+ Nueva oferta</Button>}
      </header>

      {error && <Alert type="error" showIcon title={error} />}

      <Space orientation="vertical" size={16} style={{ width: '100%' }}>
        <BarraFiltros
          busqueda={{ valor: busqueda, onChange: setBusqueda, placeholder: 'Buscar oferta por título...' }}
          facetas={facetas}
          onLimpiar={() => {
            filtrosUrl.poner({ estado: [], tipo: [], modalidad: [] })
            setBusqueda('')
          }}
        />

        {ofertas === null && <div className="tarjeta"><Skeleton active /></div>}

        <div ref={refLista} className="lista-paginada">
        {paginacion.visibles.map((o) => (
          <TarjetaOfertaEmpresa
            key={o.id}
            oferta={o}
            empresa={empresa}
            puedePublicar={puedePublicar}
            permisos={permisos}
            onEditar={setEditando}
            onDuplicar={(oferta) => setEditando({ copiaDe: oferta })}
            onAccion={accion}
            onEliminar={eliminar}
          />
        ))}
        </div>
        <Paginacion paginacion={paginacion} unidad={['oferta', 'ofertas']} />

        {ofertas !== null && visibles.length === 0 && (
          <div className="tarjeta">
            <EstadoVacio
              Icono={IconProyecto}
              titulo={lista.length === 0 ? 'Aún no tienes ofertas' : 'No hay ofertas con estos filtros'}
              texto={lista.length === 0 && puedeCrear
                ? (!puedePublicar
                  ? 'Puedes ir preparando tus ofertas como borradores; podrán publicarse cuando aprueben tu empresa.'
                  : permisos.publicar
                    ? 'Crea tu primera oferta de empleo, práctica o servicio social.'
                    : 'Prepara tus ofertas como borradores; alguien de tu equipo con permiso para publicar las publicará.')
                : undefined}
            />
          </div>
        )}
      </Space>

      <FormularioOferta
        oferta={editando}
        puedePublicar={puedePublicar}
        permisos={permisos}
        onCerrar={() => setEditando(null)}
        onGuardada={(oferta) => {
          reemplazar(oferta)
          setEditando(null)
        }}
      />
    </section>
  )
}

export default OfertasEmpresa
