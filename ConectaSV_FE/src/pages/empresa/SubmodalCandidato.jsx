import { useState } from 'react'
import { Alert, App, Button, Descriptions, Form, Input } from 'antd'
import ModalApp from '../../components/dashboard/ModalApp'
import FormApunte from '../../components/empresa/FormApunte'
import FormEntrevista from '../../components/empresa/FormEntrevista'
import { IconApunte, IconCalendario, IconPerfil, IconVideo } from '../../assets/icons/dashboard/Iconos'
import { companyInterviewsApi } from '../../api/interviews'
import { parseApiError } from '../../api/errors'
import useAhora from '../../hooks/useAhora'
import { enCurso } from '../../utils/entrevistas'
import { MODALIDAD_ENTREVISTA, SITUACION_ENTREVISTA, fechaHora } from '../../utils/postulaciones'

// Submodal del detalle del candidato: se abre encima para una sola cosa y al terminar regresa a él.
//   modo: null (cerrado)
//     | { tipo: 'entrevista' | 'reprogramar' | 'cancelar', entrevista, desdeDetalle? }
//     | { tipo: 'otra' } | { tipo: 'rechazo' } | { tipo: 'apunte', apunte: el que se edita o null }

const FORM = 'form-submodal-candidato'

function FormMotivo({ etiqueta, placeholder, aviso, onEnviar }) {
  return (
    <Form id={FORM} layout="vertical" requiredMark="optional" onFinish={(v) => onEnviar(v.motivo)}>
      <Form.Item name="motivo" label={etiqueta}>
        <Input.TextArea autoFocus rows={3} maxLength={1000} showCount placeholder={placeholder} />
      </Form.Item>
      <Alert type="warning" showIcon title={aviso} />
    </Form>
  )
}

function DatosDeEntrevista({ entrevista: e, unible }) {
  const lugar = e.modality === 'virtual' ? e.meeting_url : e.location
  return (
    <Descriptions column={1} size="small" bordered>
      <Descriptions.Item label="Fecha y hora">{fechaHora(e.at)}{e.rescheduled && ' (reprogramada)'}</Descriptions.Item>
      <Descriptions.Item label="Situación">{SITUACION_ENTREVISTA[e.status].texto}</Descriptions.Item>
      {e.status === 'cancelled' && <Descriptions.Item label="Motivo">{e.cancel_reason || 'Sin motivo'}</Descriptions.Item>}
      {lugar && (
        <Descriptions.Item label={e.modality === 'virtual' ? 'Enlace' : 'Ubicación'}>
          <span className="candidato-lugar">
            {unible ? <a href={lugar} target="_blank" rel="noopener noreferrer">{lugar}</a> : lugar}
          </span>
        </Descriptions.Item>
      )}
      <Descriptions.Item label="Nota para el estudiante"><span className="candidato-mensaje">{e.notes || 'Sin nota'}</span></Descriptions.Item>
    </Descriptions>
  )
}

/**
 * @param gestiona      puede agendar, reprogramar, cancelar y decidir en este momento
 * @param onActualizada (postulación) tras un cambio en entrevistas o estado
 */
function SubmodalCandidato({ modo, postulacion: p, notas, gestiona, onModo, onActualizada }) {
  const { message } = App.useApp()
  const ahora = useAhora()
  const [enviando, setEnviando] = useState(false)
  const e = modo?.entrevista
  // De un formulario abierto desde el detalle de la entrevista se vuelve a ese detalle.
  const volver = () => onModo(modo?.desdeDetalle ? { tipo: 'entrevista', entrevista: e } : null)

  async function ejecutar(accion, exito, form = null) {
    setEnviando(true)
    try {
      await accion()
      // Si mientras se enviaba lo cerró y abrió otro, ese se queda abierto.
      onModo((actual) => (actual === modo ? null : actual))
      message.success(exito)
    } catch (err) {
      const { message: texto, fieldErrors } = parseApiError(err)
      const campos = Object.entries(fieldErrors).map(([name, msg]) => ({ name, errors: [msg] }))
      if (form && campos.length) form.setFields(campos)
      else message.error(texto)
    } finally {
      setEnviando(false)
    }
  }
  const cambiar = (peticion, exito, form) => ejecutar(() => peticion().then(onActualizada), exito, form)

  const enviar = (texto, peligro = false) => (
    <Button type="primary" danger={peligro} htmlType="submit" form={FORM} loading={enviando}>{texto}</Button>
  )
  const unible = Boolean(e?.modality === 'virtual' && e.meeting_url && (e.status === 'upcoming' || enCurso(e, ahora)))
  const cambiable = gestiona && e?.status === 'upcoming'

  const vistas = {
    entrevista: () => ({
      icono: e.modality === 'virtual' ? IconVideo : IconCalendario,
      titulo: `Entrevista ${MODALIDAD_ENTREVISTA[e.modality].toLowerCase()}`,
      descripcion: p.student.name,
      cancelar: 'Cerrar',
      acciones: (cambiable || unible) && (
        <>
          {cambiable && <Button danger onClick={() => onModo({ tipo: 'cancelar', entrevista: e, desdeDetalle: true })}>Cancelar entrevista</Button>}
          {cambiable && <Button onClick={() => onModo({ tipo: 'reprogramar', entrevista: e, desdeDetalle: true })}>Reprogramar</Button>}
          {unible && <Button type="primary" className="candidato-unirse" href={e.meeting_url} target="_blank" rel="noopener noreferrer">Unirse</Button>}
        </>
      ),
      contenido: <DatosDeEntrevista entrevista={e} unible={unible} />,
    }),
    otra: () => ({
      icono: IconCalendario,
      titulo: 'Agendar otra entrevista',
      descripcion: `${p.student.name} · le avisaremos por correo y en Mensajes`,
      acciones: enviar('Agendar entrevista'),
      contenido: (
        <FormEntrevista
          id={FORM}
          sinBotones
          onEnviar={(form, datos) => cambiar(() => companyInterviewsApi.scheduleAnother(p.id, datos), 'Entrevista agendada. Le avisamos al estudiante por correo y en Mensajes.', form)}
        />
      ),
    }),
    reprogramar: () => ({
      icono: IconCalendario,
      titulo: 'Reprogramar entrevista',
      descripcion: `${p.student.name} · ahora es el ${fechaHora(e.at)}`,
      cancelar: 'Volver',
      acciones: enviar('Reprogramar'),
      contenido: (
        <FormEntrevista
          id={FORM}
          sinBotones
          inicial={e}
          onEnviar={(form, datos) => cambiar(() => companyInterviewsApi.reschedule(e.id, datos), 'Entrevista reprogramada. Le avisamos al estudiante por correo y en Mensajes.', form)}
        />
      ),
    }),
    cancelar: () => ({
      icono: IconCalendario,
      titulo: 'Cancelar entrevista',
      descripcion: `${p.student.name} · ${fechaHora(e.at)}`,
      cancelar: 'Volver',
      acciones: enviar('Cancelar entrevista', true),
      contenido: (
        <FormMotivo
          etiqueta="Motivo de la cancelación (lo verá el estudiante)"
          placeholder="Ej. El entrevistador no estará disponible esa semana."
          aviso={p.interviews.some((x) => x.id !== e.id && x.status !== 'cancelled')
            ? 'La postulación sigue en proceso: después puedes agendar otra entrevista o decidir.'
            : 'Es su única entrevista: el candidato volverá a En revisión y se le invita de nuevo desde Candidatos.'}
          onEnviar={(motivo) => cambiar(() => companyInterviewsApi.cancel(e.id, motivo), 'Entrevista cancelada. Le avisamos al estudiante por correo y en Mensajes.')}
        />
      ),
    }),
    rechazo: () => ({
      icono: IconPerfil,
      titulo: 'Rechazar candidato',
      descripcion: `${p.student.name} · ${p.offer.title}`,
      acciones: enviar('Rechazar candidato', true),
      contenido: (
        <FormMotivo
          etiqueta="Motivo (lo verá el estudiante)"
          placeholder="Ej. Buscamos a alguien con más experiencia en React."
          aviso="Rechazar es definitivo: no se puede deshacer."
          onEnviar={(motivo) => cambiar(() => companyInterviewsApi.decide(p.id, { state: 'rejected', rejection_reason: motivo }), 'Candidato rechazado. Le avisamos por correo.')}
        />
      ),
    }),
    apunte: () => ({
      icono: IconApunte,
      titulo: modo.apunte ? 'Editar apunte' : 'Nuevo apunte',
      descripcion: `${p.student.name} · solo lo ve tu equipo`,
      acciones: enviar(modo.apunte ? 'Guardar cambios' : 'Guardar apunte'),
      contenido: (
        <FormApunte
          id={FORM}
          inicial={modo.apunte}
          onEnviar={(form, datos) => (modo.apunte
            ? ejecutar(() => notas.guardar(modo.apunte.id, datos), 'Apunte actualizado.', form)
            : ejecutar(() => notas.crear(datos), 'Apunte guardado.', form))}
        />
      ),
    }),
  }
  const { contenido, ...vista } = (p && modo && vistas[modo.tipo]?.()) || {}

  // Al cerrarse, Ant Design conserva lo último que mostró mientras dura la animación.
  return (
    <ModalApp abierto={Boolean(contenido)} onCerrar={volver} ancho={560} className="submodal-candidato" {...vista}>
      {contenido}
    </ModalApp>
  )
}

export default SubmodalCandidato
