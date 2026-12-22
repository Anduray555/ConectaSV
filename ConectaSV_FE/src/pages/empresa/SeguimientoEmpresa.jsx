import { useCallback, useEffect, useState } from 'react'
import { Alert, App, Avatar, Button, Descriptions, Skeleton, Tabs } from 'antd'
import { companyTimeLogApi, companyTrackingApi } from '../../api/tracking'
import { parseApiError } from '../../api/errors'
import { descargarArchivo } from '../../api/descargas'
import Bitacora from '../../components/seguimiento/Bitacora'
import ModalDevolver from '../../components/seguimiento/ModalDevolver'
import { EntregasEstudiante, GanttProyecto, TareasProyecto } from '../../components/seguimiento/EntregablesEmpresa'
import useAuth from '../../hooks/useAuth'
import { PERMISO, tienePermiso } from '../../utils/permisos'
import { horas } from '../../utils/bitacora'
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
// Parte 2 (bitácora): clic en un estudiante = su bitácora en el mismo modal, para validar, devolver,
// bajar el reporte mensual y finalizar.
// Parte 3 (entregables): el proyecto tiene además las pestañas Tareas y Gantt, y clic en un estudiante
// = sus entregas.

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

function FilaEstudiante({ estudiante: e, onAbrir }) {
  const estado = ESTADOS_POSTULACION[e.state]
  const avance = ` · ${horas(e.validated_hours)} validadas${e.submitted_hours > 0 ? ` · ${horas(e.submitted_hours)} por validar` : ''}`
  return (
    <FilaLista
      onAbrir={onAbrir}
      avatar={<Avatar src={e.avatar_url}>{iniciales(e.name)}</Avatar>}
      titulo={e.name}
      meta={`${e.career.name} · ${e.university.short_name ?? e.university.name}${avance}`}
      lado={<span className={`empresa-estado ${estado.clase}`}>{estado.texto}</span>}
    />
  )
}

// Bitácora de un estudiante del proyecto: validar uno a uno o todo el mes, devolver, reporte y finalizar.
function BitacoraEmpresa({ estudiante, onCambio }) {
  const { user } = useAuth()
  const { message } = App.useApp()
  const permisos = { validar: tienePermiso(user, PERMISO.VALIDAR_SEGUIMIENTO), reportes: tienePermiso(user, PERMISO.REPORTES_SEGUIMIENTO) }
  const [libro, setLibro] = useState(null)
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState('')
  const [devolviendo, setDevolviendo] = useState(null)

  const id = estudiante.application_id
  useEffect(() => {
    let vigente = true
    companyTimeLogApi.book(id)
      .then((datos) => vigente && setLibro(datos))
      .catch((err) => vigente && setError(parseApiError(err).message))
    return () => { vigente = false }
  }, [id])

  const actualizar = (datos) => {
    setLibro(datos)
    onCambio(datos)
  }
  const recargar = () => companyTimeLogApi.book(id).then(actualizar)

  async function correr(clave, fn, exito) {
    setOcupado(clave)
    try {
      await fn()
      if (exito) message.success(exito)
    } catch (err) {
      message.error(err.isAxiosError ? parseApiError(err).message : err.message)
    } finally {
      setOcupado('')
    }
  }

  const acciones = {
    onValidar: (l) => correr(`log:${l.id}`, async () => { await companyTimeLogApi.validate(l.id); await recargar() }, 'Registro validado.'),
    onDevolver: (l) => setDevolviendo(l),
    onValidarMes: (m) => correr(`mes:${m.month}`, async () => actualizar(await companyTimeLogApi.validateMonth(id, m.month)), `Validaste ${m.label}.`),
    onFinalizar: () => correr('finalizar', async () => actualizar(await companyTimeLogApi.finish(id)), 'Servicio social finalizado.'),
    onReporte: (m) => correr(`pdf:${m.month}`, () => descargarArchivo(companyTimeLogApi.reportUrl(id, m.month), `bitacora-${m.month}.pdf`)),
    onEvidencia: (l) => correr('', () => descargarArchivo(companyTimeLogApi.evidenceUrl(l.id), l.evidence_name)),
  }

  async function devolver(comentario) {
    await companyTimeLogApi.giveBack(devolviendo?.id, comentario)
    await recargar()
    setDevolviendo(null)
    message.success('Registro devuelto al estudiante.')
  }

  if (error) return <Alert type="error" showIcon title={error} />
  if (!libro) return <Skeleton active avatar paragraph={{ rows: 4 }} />

  return (
    <>
      <Bitacora libro={libro} modo="empresa" acciones={acciones} permisos={permisos} ocupado={ocupado} />
      <ModalDevolver
        abierto={Boolean(devolviendo)}
        titulo="Devolver registro"
        descripcion="El estudiante verá tu comentario, lo corregirá y volverá a enviarlo."
        cita={devolviendo && `“${devolviendo.activity}” · ${horas(devolviendo.hours)} · ${fechaCorta(devolviendo.work_date)}`}
        ejemplo="Ej.: Adjunta una foto o enlace de las fichas digitalizadas."
        onDevolver={devolver}
        onCerrar={() => setDevolviendo(null)}
      />
    </>
  )
}

// Detalle de un proyecto. `detalle` es la respuesta de GET /company/tracking/{id} (null mientras carga).
// Con un estudiante abierto, el mismo modal muestra su bitácora ("← Volver al proyecto").
function DetalleProyecto({ proyecto: p, detalle, error, estudianteId, onAbrirEstudiante, onCambioEstudiante, onRecargar, pestana, onPestana, onCerrar }) {
  const tipo = p && TIPOS_SEGUIMIENTO[p.tracking_type]
  const estudiantes = detalle?.students ?? []
  const conBitacora = p?.tracking_type === 'time_log'
  const estudiante = estudiantes.find((e) => e.application_id === estudianteId) ?? null

  const conDetalle = (contenido) => {
    if (error) return <Alert type="error" showIcon title={error} />
    return detalle ? contenido() : <Skeleton active paragraph={{ rows: 4 }} />
  }

  const resumen = p && (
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
            {estudiantes.map((e) => (
              <div key={e.application_id} role="listitem">
                <FilaEstudiante estudiante={e} onAbrir={() => onAbrirEstudiante(e.application_id)} />
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  )

  return (
    <ModalApp
      abierto={Boolean(p)}
      onCerrar={onCerrar}
      icono={IconSeguimiento}
      titulo={estudiante ? estudiante.name : 'Seguimiento del proyecto'}
      descripcion={estudiante ? `${p?.title} · ${estudiante.career.name} · ${estudiante.email}` : p?.title}
      ancho={900}
      cancelar="Cerrar"
    >
      {p && estudiante && (
        <>
          <Button type="link" className="bitacora-volver" onClick={() => onAbrirEstudiante(null)}>← Volver al proyecto</Button>
          {conBitacora
            ? <BitacoraEmpresa key={estudiante.application_id} estudiante={estudiante} onCambio={onCambioEstudiante} />
            : <EntregasEstudiante key={estudiante.application_id} estudiante={estudiante} onCambio={onRecargar} />}
        </>
      )}
      {p && !estudiante && (conBitacora ? resumen : (
        <Tabs
          activeKey={pestana}
          onChange={onPestana}
          items={[
            { key: 'proyecto', label: 'Proyecto', children: <div className="proyecto-resumen">{resumen}</div> },
            { key: 'tareas', label: detalle ? `Tareas (${detalle.tasks.length})` : 'Tareas', children: conDetalle(() => <TareasProyecto proyecto={p} tareas={detalle.tasks} onCambio={onRecargar} />) },
            { key: 'gantt', label: 'Gantt', children: conDetalle(() => <GanttProyecto proyecto={p} tareas={detalle.tasks} estudiantes={estudiantes} />) },
          ]}
        />
      ))}
    </ModalApp>
  )
}

function SeguimientoEmpresa() {
  const filtrosUrl = useFiltrosUrl()
  const [proyectos, setProyectos] = useState(null) // null = cargando
  const [error, setError] = useState('')
  const [abiertoId, setAbiertoId] = useState(null)
  const [estudianteId, setEstudianteId] = useState(null)
  const [pestana, setPestana] = useState('proyecto') // con entregables: proyecto | tareas | gantt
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

  // Pide el detalle de un proyecto. Si mientras tanto se abrió otro, su id no coincide y no se muestra.
  const cargarDetalle = useCallback((id) => companyTrackingApi.show(id)
    .then((datos) => setDetalle({ id, datos, error: '' }))
    .catch((err) => setDetalle({ id, datos: null, error: parseApiError(err).message })), [])

  useEffect(() => {
    if (abiertoId) cargarDetalle(abiertoId)
  }, [abiertoId, cargarDetalle])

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
        fila={(p) => <FilaProyecto proyecto={p} onAbrir={() => { setAbiertoId(p.id); setEstudianteId(null); setPestana('proyecto') }} />}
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
        pestana={pestana}
        onPestana={setPestana}
        proyecto={abierto}
        detalle={detalleVigente.datos}
        error={detalleVigente.error}
        estudianteId={estudianteId}
        onAbrirEstudiante={setEstudianteId}
        // Al validar o finalizar, la fila del estudiante (horas y estado) queda al día.
        onCambioEstudiante={(libro) => setDetalle((d) => (d.datos ? {
          ...d,
          datos: {
            ...d.datos,
            students: d.datos.students.map((e) => (e.application_id === libro.application_id
              ? { ...e, state: libro.state, validated_hours: libro.summary.validated_hours, submitted_hours: libro.summary.submitted_hours }
              : e)),
          },
        } : d))}
        // Entregables: tareas, Gantt y horas de los estudiantes salen del mismo detalle.
        onRecargar={() => cargarDetalle(abiertoId)}
        onCerrar={() => setAbiertoId(null)}
      />
    </section>
  )
}

export default SeguimientoEmpresa
