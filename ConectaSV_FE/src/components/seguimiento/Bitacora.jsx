import { Alert, Button, Collapse, Popconfirm, Progress, Tooltip } from 'antd'
import EstadoVacio from '../dashboard/EstadoVacio'
import { IconSeguimiento } from '../../assets/icons/dashboard/Iconos'
import { ESTADOS_REGISTRO, diaMes, fechaHora, horas, mayuscula, porcentaje } from '../../utils/bitacora'
import { fechaCorta } from '../../utils/ofertas'

// Bitácora de un estudiante en un servicio social (Seguimiento, parte 2; DECISIONES.md › Seguimiento).
// La usan el estudiante (registra, edita y envía, uno a uno o por mes) y la empresa (valida o devuelve). Recibe
// el "libro" de la API (api/tracking.js) y avisa de cada acción al padre, que llama a la API.
//
//   modo:      'estudiante' | 'empresa'
//   acciones:  { onNuevo, onEditar, onBorrar, onEnviar, onEnviarMes, onValidar, onDevolver, onValidarMes,
//                onFinalizar, onReporte, onEvidencia } (solo las del modo)
//   permisos:  empresa: { validar, reportes } (tracking.validate / tracking.reports)
//   ocupado:   clave de la acción en curso ('mes:2026-12', 'log:5', 'enviar:5', 'finalizar') para su spinner.

export function ResumenHoras({ resumen: r, modo }) {
  const extras = [
    r.submitted_hours > 0 && `${horas(r.submitted_hours)} por validar`,
    r.returned_hours > 0 && `${horas(r.returned_hours)} devueltas`,
    modo === 'estudiante' && r.draft_hours > 0 && `${horas(r.draft_hours)} en borrador`,
  ].filter(Boolean)

  return (
    <div className="bitacora-resumen">
      <div className="bitacora-resumen-cifras">
        <strong>{horas(r.validated_hours)}</strong>
        <span>de {horas(r.total_hours)} validadas</span>
      </div>
      <Progress percent={porcentaje(r)} status={r.completed ? 'success' : 'active'} showInfo={false} />
      <p className="bitacora-resumen-extra">
        {r.completed ? 'Horas completas' : `Faltan ${horas(r.remaining_hours)}`}
        {extras.length > 0 && ` · ${extras.join(' · ')}`}
      </p>
    </div>
  )
}

function FilaRegistro({ registro: l, modo, acciones, permisos, ocupado }) {
  const estado = ESTADOS_REGISTRO[l.status]
  const { dia, mes, semana } = diaMes(l.work_date)
  const editable = modo === 'estudiante' && acciones.onEditar && ['draft', 'returned'].includes(l.status)
  const validable = modo === 'empresa' && permisos.validar && l.status === 'submitted'

  return (
    <article className={`bitacora-registro bitacora-registro-${l.status}`}>
      <div className="bitacora-fecha" title={fechaCorta(l.work_date)}>
        <span>{semana}</span>
        <strong>{dia}</strong>
        <span>{mes}</span>
      </div>

      <div className="bitacora-registro-cuerpo">
        <p className="bitacora-actividad">{l.activity}</p>
        <div className="bitacora-registro-meta">
          <span className="bitacora-horas">{horas(l.hours)}</span>
          {l.has_file && (
            <button type="button" className="bitacora-enlace" onClick={() => acciones.onEvidencia(l)}>
              📎 {l.evidence_name}
            </button>
          )}
          {l.evidence_link && (
            <a className="bitacora-enlace" href={l.evidence_link} target="_blank" rel="noopener noreferrer">🔗 Enlace de evidencia</a>
          )}
          {l.status === 'validated' && l.reviewer && <span>Validado por {l.reviewer}</span>}
        </div>
        {/* Cuándo lo registró el estudiante: puede ser distinto del día de la actividad. */}
        {l.created_at && (
          <p className="bitacora-registrado">
            Registrado el {fechaHora(l.created_at)}
          </p>
        )}
        {l.status === 'returned' && l.return_comment && (
          <p className="bitacora-devuelto">
            <strong>{`Devuelto${l.reviewer ? ` por ${l.reviewer}` : ''}:`}</strong> {l.return_comment}
          </p>
        )}
      </div>

      <div className="bitacora-registro-lado">
        <span className={`empresa-estado ${estado.clase}`}>{estado.texto}</span>
        {editable && (
          <div className="bitacora-botones">
            <Popconfirm
              title="¿Enviar este registro a validar?"
              description="Ya no podrás cambiarlo mientras la empresa lo revisa."
              okText="Enviar"
              cancelText="No"
              onConfirm={() => acciones.onEnviar(l)}
            >
              <Button size="small" type="primary" ghost loading={ocupado === `enviar:${l.id}`}>Enviar</Button>
            </Popconfirm>
            <Button size="small" onClick={() => acciones.onEditar(l)}>Editar</Button>
            <Popconfirm title="¿Borrar este registro?" okText="Borrar" cancelText="No" okButtonProps={{ danger: true }} onConfirm={() => acciones.onBorrar(l)}>
              <Button size="small" danger type="text" loading={ocupado === `log:${l.id}`}>Borrar</Button>
            </Popconfirm>
          </div>
        )}
        {validable && (
          <div className="bitacora-botones">
            <Button size="small" type="primary" loading={ocupado === `log:${l.id}`} onClick={() => acciones.onValidar(l)}>Validar</Button>
            <Button size="small" onClick={() => acciones.onDevolver(l)}>Devolver</Button>
          </div>
        )}
      </div>
    </article>
  )
}

// Cabecera de cada mes: nombre, horas y cuántos registros hay en cada estado.
function CabeceraMes({ mes: m }) {
  const chips = Object.entries(m.counts).filter(([, n]) => n > 0)
  return (
    <div className="bitacora-mes-cabecera">
      <strong>{mayuscula(m.label)}</strong>
      <span className="bitacora-mes-horas">{horas(m.hours)}</span>
      {chips.map(([estado, n]) => (
        <span key={estado} className={`empresa-estado ${ESTADOS_REGISTRO[estado].clase}`}>{n} {ESTADOS_REGISTRO[estado].texto.toLowerCase()}</span>
      ))}
    </div>
  )
}

// Botones del mes: enviar (estudiante), validar todo (empresa) y reporte PDF (cuando todo está validado).
function AccionesMes({ mes: m, modo, acciones, permisos, ocupado }) {
  const parar = (e) => e.stopPropagation() // que el clic no abra/cierre el panel
  const pendientes = m.counts.draft + m.counts.returned
  const verReporte = modo === 'estudiante' || permisos.reportes

  return (
    <div className="bitacora-mes-acciones" onClick={parar} role="presentation">
      {m.can_submit && (
        <Popconfirm
          title={`¿Enviar ${pendientes === 1 ? 'el registro' : `los ${pendientes} registros`} de ${m.label}?`}
          description="Ya no podrás cambiarlos mientras la empresa los revisa."
          okText="Enviar"
          cancelText="No"
          onConfirm={() => acciones.onEnviarMes(m)}
        >
          <Button size="small" type="primary" loading={ocupado === `mes:${m.month}`}>Enviar mes a validar</Button>
        </Popconfirm>
      )}
      {m.can_validate && permisos.validar && (
        <Popconfirm
          title={`¿Validar ${m.counts.submitted === 1 ? 'el registro' : `los ${m.counts.submitted} registros`} por validar de ${m.label}?`}
          okText="Validar"
          cancelText="No"
          onConfirm={() => acciones.onValidarMes(m)}
        >
          <Button size="small" type="primary" loading={ocupado === `mes:${m.month}`}>Validar todo el mes</Button>
        </Popconfirm>
      )}
      {verReporte && (
        <Tooltip title={m.report_ready ? '' : 'Se genera cuando todos los registros del mes estén validados.'}>
          <Button size="small" disabled={!m.report_ready} loading={ocupado === `pdf:${m.month}`} onClick={() => acciones.onReporte(m)}>
            Reporte PDF
          </Button>
        </Tooltip>
      )}
    </div>
  )
}

function Bitacora({ libro, modo, acciones = {}, permisos = {}, ocupado = '' }) {
  const r = libro.summary
  const finalizado = libro.state === 'finished'
  const props = { modo, acciones, permisos, ocupado }

  return (
    <div className="bitacora">
      <ResumenHoras resumen={r} modo={modo} />

      {finalizado && (
        <Alert type="success" showIcon title={modo === 'estudiante' ? 'Completaste este servicio social.' : 'Servicio social finalizado.'} description="La bitácora queda como consulta: ya no se registran horas." />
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
            <Popconfirm
              title="¿Finalizar el servicio social?"
              description="El estudiante ya no podrá registrar horas. No se puede deshacer."
              okText="Finalizar"
              cancelText="No"
              onConfirm={acciones.onFinalizar}
            >
              <Button type="primary" loading={ocupado === 'finalizar'}>Finalizar</Button>
            </Popconfirm>
          )}
        />
      )}

      {modo === 'estudiante' && libro.can_log && (
        <div className="bitacora-barra">
          <p>Un registro por día. Puedes editarlo mientras sea borrador; envíalo solo o con todo el mes.</p>
          <Button type="primary" onClick={acciones.onNuevo}>+ Registrar actividad</Button>
        </div>
      )}

      {libro.months.length === 0 ? (
        <EstadoVacio
          Icono={IconSeguimiento}
          titulo={modo === 'estudiante' ? 'Todavía no has registrado actividades' : 'Sin registros por revisar'}
          texto={modo === 'estudiante'
            ? 'Cada actividad que registres aparecerá aquí, agrupada por mes.'
            : 'Aquí aparecerán los registros que el estudiante envíe a validar.'}
        />
      ) : (
        // En el modal, solo esta lista tiene scroll: el resumen y los botones quedan fijos (dashboard.css).
        <div className="bitacora-lista">
          <Collapse
            className="bitacora-meses"
            defaultActiveKey={[libro.months[0].month]}
            items={libro.months.map((m) => ({
              key: m.month,
              label: <CabeceraMes mes={m} />,
              extra: <AccionesMes mes={m} {...props} />,
              children: (
                <div className="bitacora-registros">
                  {m.logs.map((l) => <FilaRegistro key={l.id} registro={l} {...props} />)}
                </div>
              ),
            }))}
          />
        </div>
      )}
    </div>
  )
}

export default Bitacora
