import { useEffect, useState } from 'react'
import { Alert, App, Button, Popconfirm, Progress, Select, Skeleton, Tooltip } from 'antd'
import { companyDeliveryApi, companyTaskApi } from '../../api/tracking'
import { descargarArchivo } from '../../api/descargas'
import { parseApiError } from '../../api/errors'
import useAuth from '../../hooks/useAuth'
import { horas } from '../../utils/bitacora'
import { MAX_MB_ENTREGA, horasAsignadas } from '../../utils/entregables'
import { fechaCorta } from '../../utils/ofertas'
import { PERMISO, tienePermiso } from '../../utils/permisos'
import EstadoVacio from '../dashboard/EstadoVacio'
import { IconSeguimiento } from '../../assets/icons/dashboard/Iconos'
import Entregables from './Entregables'
import FormTarea from './FormTarea'
import { GanttEstudiante, GanttGeneral } from './Gantt'
import ModalDevolver from './ModalDevolver'

// Entregables del lado de la empresa (Seguimiento, parte 3): tareas del proyecto, Gantt y las entregas
// de un estudiante. El proyecto abierto y su recarga los maneja pages/empresa/SeguimientoEmpresa.jsx.

const textoError = (err) => (err.isAxiosError ? parseApiError(err).message : err.message)

// Pestaña Tareas: lista, horas por asignar, crear, editar y borrar (permiso tracking.tasks).
export function TareasProyecto({ proyecto: p, tareas, onCambio }) {
  const { user } = useAuth()
  const { message } = App.useApp()
  const gestiona = tienePermiso(user, PERMISO.GESTIONAR_TAREAS)
  const [form, setForm] = useState(null) // null = cerrado; { tarea: null | tarea }
  const editando = form?.tarea ?? null // con ?. : el compilador de React lee estos valores al dibujar
  const asignadas = horasAsignadas(tareas)
  const libres = Math.max(0, p.total_hours - asignadas)

  async function guardar(valores) {
    if (editando) await companyTaskApi.update(editando.id, valores)
    else await companyTaskApi.create(p.id, valores)
    setForm(null)
    message.success(editando ? 'Cambios guardados.' : 'Tarea creada.')
    onCambio()
  }

  async function borrar(t) {
    try {
      await companyTaskApi.remove(t.id)
      message.success('Tarea borrada.')
    } catch (err) {
      message.error(textoError(err))
    }
    onCambio() // también si falla: quizá acaba de recibir una entrega
  }

  return (
    <div className="bitacora">
      <div className="bitacora-resumen">
        <div className="bitacora-resumen-cifras"><strong>{horas(asignadas)}</strong><span>de {horas(p.total_hours)} asignadas en tareas</span></div>
        <Progress percent={Math.min(100, (asignadas / p.total_hours) * 100)} status={libres === 0 ? 'success' : 'normal'} showInfo={false} />
        <p className="bitacora-resumen-extra">{libres === 0 ? 'Todas las horas están asignadas' : `Faltan ${horas(libres)} por asignar`}</p>
      </div>

      {gestiona && (
        <div className="bitacora-barra">
          <p>Las tareas son las mismas para todos los estudiantes. Con entregas, sus horas quedan fijas.</p>
          <Tooltip title={libres === 0 ? 'Ya asignaste todas las horas del servicio.' : ''}>
            <Button type="primary" disabled={libres === 0} onClick={() => setForm({ tarea: null })}>+ Nueva tarea</Button>
          </Tooltip>
        </div>
      )}

      {tareas.length === 0 ? (
        <EstadoVacio Icono={IconSeguimiento} titulo="Todavía no hay tareas" texto="Divide las horas del servicio en tareas; los estudiantes entregarán cada una." />
      ) : (
        <div className="bitacora-lista entregables-lista">
          {tareas.map((t) => (
            <article key={t.id} className="entregable">
              <header>
                <div>
                  <h4>{t.name}</h4>
                  <p>{horas(t.hours)} · Del {fechaCorta(t.start_date)} al {fechaCorta(t.end_date)}</p>
                </div>
                {gestiona && (
                  <div className="entregable-lado">
                    <Button size="small" onClick={() => setForm({ tarea: t })}>Editar</Button>
                    {!t.locked && (
                      <Popconfirm title="¿Borrar esta tarea?" okText="Borrar" cancelText="No" okButtonProps={{ danger: true }} onConfirm={() => borrar(t)}>
                        <Button size="small" type="text" danger>Borrar</Button>
                      </Popconfirm>
                    )}
                  </div>
                )}
              </header>
              {t.description && <p className="entregable-descripcion">{t.description}</p>}
            </article>
          ))}
        </div>
      )}

      {form && (
        <FormTarea
          proyecto={p}
          tarea={editando}
          ultima={tareas.length ? tareas.reduce((a, t) => (t.id > a.id ? t : a)) : null}
          disponibles={libres + (editando?.hours ?? 0)}
          onGuardar={guardar}
          onCerrar={() => setForm(null)}
        />
      )}
    </div>
  )
}

// Pestaña Gantt: vista general o, con el filtro, las tareas de un estudiante.
export function GanttProyecto({ proyecto: p, tareas, estudiantes }) {
  const [quien, setQuien] = useState(null)
  if (tareas.length === 0) return <EstadoVacio Icono={IconSeguimiento} titulo="Todavía no hay tareas" texto="El Gantt aparece cuando el proyecto tiene tareas." />

  const deEstudiante = quien && tareas.map((t) => ({ ...t, ...t.progress.find((x) => x.application_id === quien) }))
  return (
    <div className="gantt-proyecto">
      {estudiantes.length > 0 && (
        <Select
          aria-label="Ver el avance de"
          value={quien ?? 0}
          onChange={(v) => setQuien(v || null)}
          options={[{ value: 0, label: 'Todos los estudiantes' }, ...estudiantes.map((e) => ({ value: e.application_id, label: e.name }))]}
          getPopupContainer={(n) => n.parentElement}
          style={{ width: 280, maxWidth: '100%' }}
        />
      )}
      {deEstudiante
        ? <GanttEstudiante inicio={p.start_date} fin={p.end_date} tareas={deEstudiante} />
        : <GanttGeneral inicio={p.start_date} fin={p.end_date} tareas={tareas} />}
    </div>
  )
}

// Entregas de un estudiante: terminar, devolver, reportes y finalizar.
export function EntregasEstudiante({ estudiante, onCambio }) {
  const { user } = useAuth()
  const { message } = App.useApp()
  const permisos = { validar: tienePermiso(user, PERMISO.VALIDAR_SEGUIMIENTO), reportes: tienePermiso(user, PERMISO.REPORTES_SEGUIMIENTO) }
  const [carpeta, setCarpeta] = useState(null)
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState('')
  const [devolviendo, setDevolviendo] = useState(null) // { entrega, tarea }

  const id = estudiante.application_id
  useEffect(() => {
    let vigente = true
    companyDeliveryApi.book(id)
      .then((datos) => vigente && setCarpeta(datos))
      .catch((err) => vigente && setError(parseApiError(err).message))
    return () => { vigente = false }
  }, [id])

  const actualizar = (datos) => {
    setCarpeta(datos)
    onCambio()
  }

  async function correr(clave, fn, exito) {
    setOcupado(clave)
    try {
      await fn()
      if (exito) message.success(exito)
    } catch (err) {
      message.error(textoError(err))
    } finally {
      setOcupado('')
    }
  }

  const acciones = {
    onTerminar: (e) => correr(`entrega:${e.id}`, async () => actualizar(await companyDeliveryApi.accept(e.id)), 'Tarea terminada.'),
    onDevolver: (entrega, tarea) => setDevolviendo({ entrega, tarea }),
    onFinalizar: () => correr('finalizar', async () => actualizar(await companyDeliveryApi.finish(id)), 'Servicio social finalizado.'),
    onArchivo: (e) => correr('', () => descargarArchivo(companyDeliveryApi.fileUrl(e.id), e.file_name)),
    onReporte: (t) => correr('', () => descargarArchivo(companyDeliveryApi.reportUrl(id, t.id), t.report.name)),
    onPdf: (t) => correr(`pdf:${t.id}`, () => descargarArchivo(`${companyDeliveryApi.reportUrl(id, t.id)}/pdf`, 'entregable.pdf')),
    onSubirReporte: (t, archivo) => {
      if (archivo.size > MAX_MB_ENTREGA * 1024 * 1024) {
        message.error(`El archivo pasa de ${MAX_MB_ENTREGA} MB.`)
        return
      }
      correr(`reporte:${t.id}`, async () => setCarpeta(await companyDeliveryApi.uploadReport(id, t.id, archivo)), 'Reporte subido.')
    },
    onQuitarReporte: (t) => correr(`reporte:${t.id}`, async () => setCarpeta(await companyDeliveryApi.removeReport(id, t.id)), 'Reporte quitado.'),
  }

  async function devolver(comentario) {
    actualizar(await companyDeliveryApi.giveBack(devolviendo?.entrega.id, comentario))
    setDevolviendo(null)
    message.success('Entrega devuelta al estudiante.')
  }

  if (error) return <Alert type="error" showIcon title={error} />
  if (!carpeta) return <Skeleton active avatar paragraph={{ rows: 4 }} />

  return (
    <>
      <Entregables carpeta={carpeta} modo="empresa" acciones={acciones} permisos={permisos} ocupado={ocupado} />
      <ModalDevolver
        abierto={Boolean(devolviendo)}
        titulo="Devolver entrega"
        descripcion="El estudiante verá tu comentario y subirá una nueva versión."
        cita={devolviendo && `${devolviendo.tarea.name} · versión ${devolviendo.entrega.version}`}
        ejemplo="Ej.: Falta el resumen de las fichas dañadas."
        onDevolver={devolver}
        onCerrar={() => setDevolviendo(null)}
      />
    </>
  )
}
