import { useEffect, useState } from 'react'
import { Alert, Avatar, Descriptions, Skeleton } from 'antd'
import { companyTrackingApi } from '../../api/tracking'
import { parseApiError } from '../../api/errors'
import BarraFiltros from '../../components/dashboard/BarraFiltros'
import EstadoVacio from '../../components/dashboard/EstadoVacio'
import ListaUnificada, { FilaLista } from '../../components/dashboard/ListaUnificada'
import ModalApp from '../../components/dashboard/ModalApp'
import { IconSeguimiento } from '../../assets/icons/dashboard/Iconos'
import useFiltrosUrl from '../../hooks/useFiltrosUrl'
import { ESTADOS_OFERTA, TIPOS_SEGUIMIENTO, fechaCorta } from '../../utils/ofertas'
import { ESTADOS_POSTULACION, iniciales } from '../../utils/postulaciones'

// Pestaña Seguimiento de la empresa (DECISIONES.md › Seguimiento). Cada oferta de servicio social es
// un proyecto desde que se guarda, también como borrador, para preparar las tareas antes de
// seleccionar. En el detalle están sus estudiantes: los seleccionados y los que ya finalizaron.
// Parte 1 (base): lista y detalle. La bitácora, los entregables y los reportes vienen después.

const periodo = (p) => (p.end_date ? `Del ${fechaCorta(p.start_date)} al ${fechaCorta(p.end_date)}` : `Inicia el ${fechaCorta(p.start_date)}`)

const textoEstudiantes = (p) => {
  if (p.students_count === 0) return 'Sin estudiantes seleccionados'
  const base = `${p.students_count} ${p.students_count === 1 ? 'estudiante' : 'estudiantes'}`
  return p.finished_count ? `${base} (${p.finished_count} ${p.finished_count === 1 ? 'finalizado' : 'finalizados'})` : base
}

function FilaProyecto({ proyecto: p, onAbrir }) {
  const estado = ESTADOS_OFERTA[p.status]
  return (
    <FilaLista
      onAbrir={onAbrir}
      avatar={<Avatar shape="square" icon={<IconSeguimiento />} style={{ background: '#edf2ff', color: '#1a5bfa' }} />}
      titulo={p.title}
      meta={`${TIPOS_SEGUIMIENTO[p.tracking_type]?.texto ?? 'Sin tipo de seguimiento'} · ${p.total_hours} h · ${periodo(p)} · ${textoEstudiantes(p)}`}
      lado={<span className={`empresa-estado ${estado?.clase ?? ''}`}>{estado?.texto ?? p.status}</span>}
    />
  )
}

function FilaEstudiante({ estudiante: e }) {
  const estado = ESTADOS_POSTULACION[e.state]
  return (
    <FilaLista
      avatar={<Avatar src={e.avatar_url}>{iniciales(e.name)}</Avatar>}
      titulo={e.name}
      meta={`${e.career.name} · ${e.university.short_name ?? e.university.name} · ${e.email}${e.selected_at ? ` · Seleccionado el ${fechaCorta(e.selected_at)}` : ''}`}
      lado={<span className={`empresa-estado ${estado.clase}`}>{estado.texto}</span>}
    />
  )
}

// Detalle de un proyecto. `detalle` es la respuesta de GET /company/tracking/{id} (null mientras carga).
function DetalleProyecto({ proyecto: p, detalle, error, onCerrar }) {
  const tipo = p && TIPOS_SEGUIMIENTO[p.tracking_type]
  const estudiantes = detalle?.students ?? []

  return (
    <ModalApp
      abierto={Boolean(p)}
      onCerrar={onCerrar}
      icono={IconSeguimiento}
      titulo="Seguimiento del proyecto"
      descripcion={p?.title}
      ancho={900}
      cancelar="Cerrar"
    >
      {p && (
        <>
          <Descriptions column={1} size="small" bordered styles={{ label: { width: 170 } }}>
            <Descriptions.Item label="Tipo de seguimiento">
              {tipo ? <><strong>{tipo.texto}</strong> · {tipo.descripcion}</> : 'Sin definir'}
            </Descriptions.Item>
            <Descriptions.Item label="Horas a cumplir">
              {p.total_hours} h{p.hours_per_week ? ` · ${p.hours_per_week} h/semana` : ''}
            </Descriptions.Item>
            <Descriptions.Item label="Periodo">{periodo(p)}</Descriptions.Item>
            <Descriptions.Item label="Oferta">{ESTADOS_OFERTA[p.status]?.texto ?? p.status} · {p.slots} {p.slots === 1 ? 'vacante' : 'vacantes'}</Descriptions.Item>
          </Descriptions>

          <section>
            <h4>Estudiantes ({p.students_count})</h4>
            {error && <Alert type="error" showIcon title={error} />}
            {!error && !detalle && <Skeleton active avatar paragraph={{ rows: 1 }} />}
            {detalle && estudiantes.length === 0 && (
              <EstadoVacio
                Icono={IconSeguimiento}
                titulo="Todavía no hay estudiantes"
                texto="Aquí aparecerán los candidatos que selecciones en esta oferta."
              />
            )}
            {estudiantes.length > 0 && (
              <div className="lista-u-filas" role="list">
                {estudiantes.map((e) => <div key={e.application_id} role="listitem"><FilaEstudiante estudiante={e} /></div>)}
              </div>
            )}
          </section>
        </>
      )}
    </ModalApp>
  )
}

function SeguimientoEmpresa() {
  const filtrosUrl = useFiltrosUrl()
  const [proyectos, setProyectos] = useState(null) // null = cargando
  const [error, setError] = useState('')
  const [abiertoId, setAbiertoId] = useState(null)
  // Detalle del proyecto abierto, guardado con su id: si no coincide con abiertoId, está cargando.
  const [detalle, setDetalle] = useState({ id: null, datos: null, error: '' })

  useEffect(() => {
    companyTrackingApi.list()
      .then(setProyectos)
      .catch((err) => {
        setError(parseApiError(err).message)
        setProyectos([])
      })
  }, [])

  useEffect(() => {
    if (!abiertoId) return
    let vigente = true
    companyTrackingApi.show(abiertoId)
      .then((datos) => vigente && setDetalle({ id: abiertoId, datos, error: '' }))
      .catch((err) => vigente && setDetalle({ id: abiertoId, datos: null, error: parseApiError(err).message }))
    return () => { vigente = false }
  }, [abiertoId])

  const busqueda = filtrosUrl.texto('q')
  const tipos = filtrosUrl.lista('tipo')
  const estados = filtrosUrl.lista('estado')

  const lista = proyectos ?? []
  const texto = busqueda.trim().toLowerCase()
  const pasa = {
    texto: (p) => !texto || p.title.toLowerCase().includes(texto),
    tipo: (p) => !tipos.length || tipos.includes(p.tracking_type),
    estado: (p) => !estados.length || estados.includes(p.status),
  }
  // Los conteos de cada faceta aplican los demás filtros, no el suyo.
  const conFiltros = (excepto) => lista.filter((p) => Object.entries(pasa).every(([k, f]) => k === excepto || f(p)))
  const facetas = [
    {
      clave: 'tipo', etiqueta: 'Seguimiento', multiple: true, valor: tipos, onChange: (v) => filtrosUrl.poner({ tipo: v }),
      opciones: Object.entries(TIPOS_SEGUIMIENTO).map(([value, t]) => ({ value, label: t.texto, conteo: conFiltros('tipo').filter((p) => p.tracking_type === value).length })),
    },
    {
      clave: 'estado', etiqueta: 'Oferta', multiple: true, valor: estados, onChange: (v) => filtrosUrl.poner({ estado: v }),
      opciones: Object.entries(ESTADOS_OFERTA).map(([value, e]) => ({ value, label: e.texto, conteo: conFiltros('estado').filter((p) => p.status === value).length })),
    },
  ]

  const abierto = lista.find((p) => p.id === abiertoId) ?? null
  const detalleVigente = detalle.id === abiertoId ? detalle : { datos: null, error: '' }

  return (
    <section className="explorar">
      {error && <Alert type="error" showIcon title={error} />}

      <ListaUnificada
        items={conFiltros(null)}
        clave={`${texto}|${tipos}|${estados}`}
        cargando={proyectos === null}
        unidad={['proyecto', 'proyectos']}
        filtros={(
          <BarraFiltros
            busqueda={{ valor: busqueda, onChange: (v) => filtrosUrl.poner({ q: v }), placeholder: 'Buscar proyecto...' }}
            facetas={facetas}
          />
        )}
        fila={(p) => <FilaProyecto proyecto={p} onAbrir={() => setAbiertoId(p.id)} />}
        vacio={(
          <EstadoVacio
            Icono={IconSeguimiento}
            titulo={lista.length === 0 ? 'Todavía no hay proyectos de servicio social' : 'Nada por aquí'}
            texto={lista.length === 0
              ? 'Cada oferta de servicio social que guardes aparecerá aquí para dar seguimiento a los estudiantes seleccionados.'
              : 'Ningún proyecto coincide con los filtros.'}
          />
        )}
      />

      <DetalleProyecto
        proyecto={abierto}
        detalle={detalleVigente.datos}
        error={detalleVigente.error}
        onCerrar={() => setAbiertoId(null)}
      />
    </section>
  )
}

export default SeguimientoEmpresa
