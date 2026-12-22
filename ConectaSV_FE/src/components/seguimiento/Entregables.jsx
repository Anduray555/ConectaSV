import { Alert, Button, Popconfirm, Upload } from 'antd'
import EstadoVacio from '../dashboard/EstadoVacio'
import { ResumenHoras } from './Bitacora'
import { IconSeguimiento } from '../../assets/icons/dashboard/Iconos'
import { fechaHora, horas } from '../../utils/bitacora'
import { ESTADOS_ENTREGA, MAX_MB_ENTREGA, TIPOS_ARCHIVO } from '../../utils/entregables'
import { fechaCorta } from '../../utils/ofertas'

// Entregables de un estudiante (Seguimiento, parte 3; DECISIONES.md › Seguimiento). Como Bitacora, la
// usan el estudiante (entrega) y la empresa (termina o devuelve, y sube reportes). Recibe la "carpeta"
// de la API (api/tracking.js); el padre llama a la API en cada acción.
//
//   modo:      'estudiante' | 'empresa'
//   acciones:  { onEntregar, onTerminar, onDevolver, onFinalizar, onArchivo, onPdf, onReporte,
//                onSubirReporte, onQuitarReporte } (solo las del modo)
//   permisos:  empresa: { validar, reportes }
//   ocupado:   clave de la acción en curso ('entrega:5', 'pdf:3', 'reporte:3', 'finalizar').
// Usa las clases .bitacora / .bitacora-lista: así el modal también deja el scroll solo en la lista.

function Entrega({ entrega: e, acciones }) {
  return (
    <div className="entrega">
      <p className="entrega-titulo">
        <strong>Versión {e.version}</strong>
        <span>{fechaHora(e.created_at)}</span>
        {e.late && <span className="empresa-estado estado-rechazado">Tardía</span>}
      </p>
      {e.comment && <p className="bitacora-actividad">{e.comment}</p>}
      <div className="bitacora-registro-meta">
        {e.has_file && <button type="button" className="bitacora-enlace" onClick={() => acciones.onArchivo(e)}>📎 {e.file_name}</button>}
        {e.link && <a className="bitacora-enlace" href={e.link} target="_blank" rel="noopener noreferrer">🔗 Enlace de la entrega</a>}
        {e.status === 'accepted' && e.reviewer && <span>Validada por {e.reviewer}</span>}
      </div>
      {e.status === 'returned' && (
        <p className="bitacora-devuelto"><strong>{`Devuelta${e.reviewer ? ` por ${e.reviewer}` : ''}:`}</strong> {e.return_comment}</p>
      )}
    </div>
  )
}

function Reportes({ tarea: t, modo, acciones, permisos, ocupado }) {
  const gestiona = modo === 'empresa' && permisos.reportes
  const generaPdf = modo === 'estudiante' || permisos.reportes
  if (!t.report_ready || (!generaPdf && !t.report)) return null

  return (
    <div className="entrega-reportes">
      <span>Reporte:</span>
      {t.report && <button type="button" className="bitacora-enlace" onClick={() => acciones.onReporte(t)}>📎 {t.report.name}</button>}
      {gestiona && (
        <Upload
          accept={TIPOS_ARCHIVO}
          showUploadList={false}
          beforeUpload={(archivo) => { acciones.onSubirReporte(t, archivo); return false }}
        >
          <Button size="small" loading={ocupado === `reporte:${t.id}`} title={`Hasta ${MAX_MB_ENTREGA} MB`}>{t.report ? 'Reemplazar' : 'Subir archivo'}</Button>
        </Upload>
      )}
      {gestiona && t.report && (
        <Popconfirm title="¿Quitar este reporte?" okText="Quitar" cancelText="No" okButtonProps={{ danger: true }} onConfirm={() => acciones.onQuitarReporte(t)}>
          <Button size="small" type="text" danger>Quitar</Button>
        </Popconfirm>
      )}
      {generaPdf && <Button size="small" loading={ocupado === `pdf:${t.id}`} onClick={() => acciones.onPdf(t)}>Generar PDF</Button>}
    </div>
  )
}

function Tarea({ tarea: t, modo, acciones, permisos, ocupado }) {
  const estado = ESTADOS_ENTREGA[t.status]
  const [ultima, ...anteriores] = t.submissions
  const revisable = modo === 'empresa' && permisos.validar && t.status === 'submitted'

  return (
    <article className="entregable">
      <header>
        <div>
          <h4>{t.name}</h4>
          <p>{horas(t.hours)} · Del {fechaCorta(t.start_date)} al {fechaCorta(t.end_date)}</p>
        </div>
        <div className="entregable-lado">
          {t.overdue && <span className="empresa-estado estado-rechazado">Atrasada</span>}
          <span className={`empresa-estado ${estado.clase}`}>{estado.texto}</span>
          {t.can_submit && (
            <Button size="small" type="primary" onClick={() => acciones.onEntregar(t)}>{t.status === 'returned' ? 'Entregar corrección' : 'Entregar'}</Button>
          )}
          {revisable && (
            <>
              <Popconfirm
                title="¿Marcar la tarea como terminada?"
                description={`Se suman ${horas(t.hours)} al estudiante. No se puede deshacer.`}
                okText="Terminado"
                cancelText="No"
                onConfirm={() => acciones.onTerminar(ultima)}
              >
                <Button size="small" type="primary" loading={ocupado === `entrega:${ultima.id}`}>Terminado</Button>
              </Popconfirm>
              <Button size="small" onClick={() => acciones.onDevolver(ultima, t)}>Devolver</Button>
            </>
          )}
        </div>
      </header>
      {t.description && <p className="entregable-descripcion">{t.description}</p>}
      {ultima && <Entrega entrega={ultima} acciones={acciones} />}
      {anteriores.length > 0 && (
        <details className="entrega-historial">
          <summary>{anteriores.length === 1 ? 'Ver la versión anterior' : `Ver las ${anteriores.length} versiones anteriores`}</summary>
          {anteriores.map((e) => <Entrega key={e.id} entrega={e} acciones={acciones} />)}
        </details>
      )}
      <Reportes tarea={t} modo={modo} acciones={acciones} permisos={permisos} ocupado={ocupado} />
    </article>
  )
}

function Entregables({ carpeta, modo, acciones, permisos = {}, ocupado = '' }) {
  const r = carpeta.summary
  const finalizado = carpeta.state === 'finished'
  const sinAsignar = r.total_hours - r.assigned_hours

  return (
    <div className="bitacora">
      <ResumenHoras resumen={r} modo={modo} />

      {finalizado && (
        <Alert type="success" showIcon title={modo === 'estudiante' ? 'Completaste este servicio social.' : 'Servicio social finalizado.'} description="Las entregas quedan como consulta." />
      )}
      {modo === 'empresa' && !finalizado && r.completed && (
        <Alert
          type="success"
          showIcon
          title="El estudiante completó sus horas"
          description={permisos.validar
            ? 'Revisa que todo esté en orden y marca su servicio social como finalizado.'
            : 'Un miembro con permiso para validar puede marcar su servicio social como finalizado.'}
          action={permisos.validar && (
            <Popconfirm title="¿Finalizar el servicio social?" description="El estudiante ya no podrá subir entregas. No se puede deshacer." okText="Finalizar" cancelText="No" onConfirm={acciones.onFinalizar}>
              <Button type="primary" loading={ocupado === 'finalizar'}>Finalizar</Button>
            </Popconfirm>
          )}
        />
      )}
      {!finalizado && carpeta.tasks.length > 0 && sinAsignar > 0 && (
        <p className="entregables-nota">
          {modo === 'estudiante'
            ? `La empresa todavía no asigna ${horas(sinAsignar)} en tareas.`
            : `Faltan ${horas(sinAsignar)} por asignar en tareas: sin ellas el estudiante no puede completar el servicio.`}
        </p>
      )}

      {carpeta.tasks.length === 0 ? (
        <EstadoVacio
          Icono={IconSeguimiento}
          titulo="Todavía no hay tareas"
          texto={modo === 'estudiante' ? 'Cuando la empresa cree las tareas del proyecto, las entregarás aquí.' : 'Créalas en la pestaña Tareas del proyecto.'}
        />
      ) : (
        <div className="bitacora-lista entregables-lista">
          {carpeta.tasks.map((t) => <Tarea key={t.id} tarea={t} modo={modo} acciones={acciones} permisos={permisos} ocupado={ocupado} />)}
        </div>
      )}
    </div>
  )
}

export default Entregables
