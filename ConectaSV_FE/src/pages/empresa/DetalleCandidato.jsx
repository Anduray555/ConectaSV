import { useEffect, useState } from 'react'
import { Alert, App, Avatar, Button, Descriptions, Drawer, Form, Input, Popconfirm, Skeleton, Space, Tooltip } from 'antd'
import { companyApplicationsApi } from '../../api/applications'
import { parseApiError } from '../../api/errors'
import { fechaCorta } from '../../utils/ofertas'
import { ESTADOS_POSTULACION, fechaHora, iniciales } from '../../utils/postulaciones'
import useAuth from '../../hooks/useAuth'
import { PERMISO, tienePermiso } from '../../utils/permisos'

// Panel lateral de un candidato. Al abrirlo, una postulación pendiente pasa sola a "En revisión".
// Acciones mientras siga en proceso: invitar (o reprogramar) a entrevista, seleccionar o rechazar.
// Seleccionado y Rechazado son definitivos; seleccionar usa un cupo de la oferta.

const EN_PROCESO = ['pending', 'reviewing', 'interview']

// <input type="datetime-local"> usa 'YYYY-MM-DDTHH:mm' en la hora del navegador.
function aLocal(fecha) {
  const d = new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60000)
  return d.toISOString().slice(0, 16)
}

// Igual que el backend: en el futuro y a más tardar en 6 meses.
const MESES_MAX_ENTREVISTA = 6
const enSeisMeses = () => {
  const d = new Date()
  d.setMonth(d.getMonth() + MESES_MAX_ENTREVISTA)
  return d
}
const reglaFechaEntrevista = {
  validator(_, valor) {
    if (!valor) return Promise.resolve()
    const fecha = new Date(valor)
    if (Number.isNaN(fecha.getTime())) return Promise.reject(new Error('Usa una fecha y hora válidas.'))
    if (fecha <= new Date()) return Promise.reject(new Error('La entrevista debe ser en el futuro.'))
    if (fecha > enSeisMeses()) return Promise.reject(new Error(`La entrevista no puede ser en más de ${MESES_MAX_ENTREVISTA} meses.`))
    return Promise.resolve()
  },
}

function FormEntrevista({ postulacion, enviando, onEnviar, onCancelar }) {
  const [form] = Form.useForm()
  const actual = postulacion.interview

  return (
    <Form
      form={form}
      layout="vertical"
      requiredMark="optional"
      className="candidato-form"
      initialValues={{
        interview_url: actual?.url,
        interview_at: actual ? aLocal(new Date(actual.at)) : undefined,
        interview_notes: actual?.notes,
      }}
      onFinish={(v) => onEnviar(form, {
        state: 'interview',
        interview_url: v.interview_url,
        // Se envía con zona horaria para que el backend guarde la hora correcta.
        interview_at: new Date(v.interview_at).toISOString(),
        interview_notes: v.interview_notes,
      })}
    >
      <Form.Item name="interview_url" label="Enlace de la reunión" rules={[{ required: true, message: 'Pon el enlace de la reunión.' }, { type: 'url', message: 'Debe ser un enlace válido (https://...).' }]}>
        <Input autoFocus placeholder="https://meet.google.com/..." maxLength={500} />
      </Form.Item>
      <Form.Item name="interview_at" label="Fecha y hora" rules={[{ required: true, message: 'Indica la fecha y hora.' }, reglaFechaEntrevista]}>
        <Input type="datetime-local" min={aLocal(new Date())} max={aLocal(enSeisMeses())} />
      </Form.Item>
      <Form.Item name="interview_notes" label="Nota para el estudiante">
        <Input.TextArea rows={3} maxLength={1000} showCount placeholder="Ej. Ten a mano tu portafolio." />
      </Form.Item>
      <Space>
        <Button type="primary" htmlType="submit" loading={enviando}>{actual ? 'Guardar cambios' : 'Enviar invitación'}</Button>
        <Button onClick={onCancelar}>Cancelar</Button>
      </Space>
    </Form>
  )
}

function FormRechazo({ enviando, onEnviar, onCancelar }) {
  const [form] = Form.useForm()

  return (
    <Form form={form} layout="vertical" requiredMark="optional" className="candidato-form" onFinish={(v) => onEnviar(form, { state: 'rejected', ...v })}>
      <Form.Item name="rejection_reason" label="Motivo (lo verá el estudiante)">
        <Input.TextArea autoFocus rows={3} maxLength={1000} showCount placeholder="Ej. Buscamos a alguien con más experiencia en React." />
      </Form.Item>
      <Alert type="warning" showIcon title="Rechazar es definitivo: no se puede deshacer." />
      <Space style={{ marginTop: 12 }}>
        <Button danger type="primary" htmlType="submit" loading={enviando}>Rechazar candidato</Button>
        <Button onClick={onCancelar}>Cancelar</Button>
      </Space>
    </Form>
  )
}

function DetalleCandidato({ id, onCerrar, onCambio }) {
  // Entrevistar, seleccionar o rechazar es del permiso "Cambiar estado"; con solo "Ver
  // candidatos" el panel es de lectura.
  const puedeGestionar = tienePermiso(useAuth().user, PERMISO.GESTIONAR_CANDIDATOS)
  const { message } = App.useApp()
  const [cargada, setCargada] = useState(null) // { id, postulacion } de la última carga
  const [error, setError] = useState('')
  const [modo, setModo] = useState(null) // null | 'entrevista' | 'rechazo'
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    if (!id) return
    let vigente = true
    companyApplicationsApi.get(id)
      .then((p) => {
        if (!vigente) return
        setCargada({ id, postulacion: p })
        onCambio(p) // pudo pasar de Pendiente a En revisión
      })
      .catch((err) => vigente && setError(parseApiError(err).message))
    return () => { vigente = false }
  }, [id, onCambio])

  // Si el id cambió, lo cargado es de otro candidato: se muestra el esqueleto.
  const p = cargada?.id === id ? cargada.postulacion : null

  async function cambiar(form, datos) {
    setEnviando(true)
    try {
      const actualizada = await companyApplicationsApi.changeState(p.id, datos)
      setCargada({ id, postulacion: actualizada })
      setModo(null)
      onCambio(actualizada)
      message.success({
        interview: 'Invitación enviada. Le avisamos al estudiante por correo.',
        selected: 'Candidato seleccionado. Le avisamos por correo.',
        rejected: 'Candidato rechazado. Le avisamos por correo.',
      }[datos.state])
    } catch (err) {
      const { message: texto, fieldErrors } = parseApiError(err)
      const campos = Object.entries(fieldErrors).map(([name, msg]) => ({ name, errors: [msg] }))
      if (form && campos.length) form.setFields(campos)
      else message.error(texto)
    } finally {
      setEnviando(false)
    }
  }

  function cerrar() {
    setModo(null)
    setError('')
    onCerrar()
  }

  const estado = p && ESTADOS_POSTULACION[p.state]
  const enProceso = p && EN_PROCESO.includes(p.state)
  const sinCupos = p && p.offer.remaining_slots === 0
  const coinciden = new Set(p?.matched_tag_ids ?? [])

  const botonSeleccionar = (
    <Button type="primary" disabled={sinCupos || enviando}>Seleccionar</Button>
  )

  return (
    <Drawer title="Candidato" open={Boolean(id)} onClose={cerrar} size={560} destroyOnHidden>
      {error && <Alert type="error" showIcon title={error} />}
      {!p && !error && <Skeleton avatar active />}

      {p && (
        <div className="candidato-detalle">
          <header className="candidato-cabecera">
            <Avatar src={p.student.avatar_url} size={56} style={{ background: '#edf2ff', color: '#1a5bfa', fontWeight: 700 }}>
              {iniciales(p.student.name)}
            </Avatar>
            <div>
              <h3>{p.student.name}</h3>
              <p>{p.student.career.name} · {p.student.university.short_name ?? p.student.university.name}</p>
            </div>
            <span className={`empresa-estado ${estado.clase}`}>{estado.texto}</span>
          </header>

          <Descriptions column={1} size="small" bordered>
            <Descriptions.Item label="Oferta">{p.offer.title} · {p.offer.type}</Descriptions.Item>
            <Descriptions.Item label="Postuló">{fechaCorta(p.created_at)}</Descriptions.Item>
            <Descriptions.Item label="Compatibilidad">{p.match}% ({coinciden.size} de las habilidades que pides)</Descriptions.Item>
            <Descriptions.Item label="Correo">
              {p.student.email
                ? <a href={`mailto:${p.student.email}`}>{p.student.email}</a>
                : <span className="candidato-oculto">Se muestra al invitarlo a entrevista</span>}
            </Descriptions.Item>
            <Descriptions.Item label="Cupos libres">{p.offer.remaining_slots} de {p.offer.slots}</Descriptions.Item>
            {p.decided_by && (
              <Descriptions.Item label="Último cambio">{p.decided_by} · {fechaCorta(p.decided_at)}</Descriptions.Item>
            )}
          </Descriptions>

          <section>
            <h4>Habilidades</h4>
            <ul className="etiquetas">
              {p.student.tags.map((t) => (
                <li key={t.id} className={coinciden.has(t.id) ? 'coincide' : undefined}>{t.name}</li>
              ))}
              {p.student.tags.length === 0 && <li>Sin habilidades registradas</li>}
            </ul>
          </section>

          <section>
            <h4>Mensaje del estudiante</h4>
            <p className="candidato-mensaje">{p.cover_letter ?? 'No escribió un mensaje.'}</p>
          </section>

          {p.interview && (
            <section className="postulacion-entrevista">
              <div>
                <strong>Entrevista: {fechaHora(p.interview.at)}</strong>
                <a href={p.interview.url} target="_blank" rel="noopener noreferrer">{p.interview.url}</a>
                {p.interview.notes && <p>{p.interview.notes}</p>}
              </div>
            </section>
          )}

          {p.state === 'rejected' && p.rejection_reason && (
            <Alert type="info" showIcon title="Motivo del rechazo" description={p.rejection_reason} />
          )}
          {p.state === 'withdrawn' && (
            <Alert type="info" showIcon title={`El estudiante retiró su postulación el ${fechaCorta(p.withdrawn_at)}.`} />
          )}

          {enProceso && modo === 'entrevista' && (
            <FormEntrevista postulacion={p} enviando={enviando} onEnviar={cambiar} onCancelar={() => setModo(null)} />
          )}
          {enProceso && modo === 'rechazo' && (
            <FormRechazo enviando={enviando} onEnviar={cambiar} onCancelar={() => setModo(null)} />
          )}

          {enProceso && !modo && puedeGestionar && (
            <Space wrap className="candidato-acciones">
              <Button onClick={() => setModo('entrevista')}>
                {p.state === 'interview' ? 'Reprogramar entrevista' : 'Invitar a entrevista'}
              </Button>
              {sinCupos ? (
                <Tooltip title="Ya no quedan cupos en esta oferta. Edítala para agregar más.">{botonSeleccionar}</Tooltip>
              ) : (
                <Popconfirm
                  title="¿Seleccionar a este candidato?"
                  description={`Usará 1 de los ${p.offer.remaining_slots} cupos libres. No se puede deshacer.`}
                  okText="Seleccionar"
                  cancelText="Cancelar"
                  onConfirm={() => cambiar(null, { state: 'selected' })}
                >
                  {botonSeleccionar}
                </Popconfirm>
              )}
              <Button danger onClick={() => setModo('rechazo')}>Rechazar</Button>
            </Space>
          )}
        </div>
      )}
    </Drawer>
  )
}

export default DetalleCandidato
