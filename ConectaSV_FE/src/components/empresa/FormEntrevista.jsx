import { Button, Form, Input, Radio, Space } from 'antd'
import CampoFechaHora from './CampoFechaHora'

// Formulario de una entrevista: la primera (Candidatos), otra más o reprogramar (Entrevistas).
// Virtual pide el enlace de la reunión; presencial, la ubicación. Mismas reglas que el backend.

// CampoFechaHora usa 'YYYY-MM-DDTHH:mm' en la hora del navegador.
function aLocal(fecha) {
  const d = new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60000)
  return d.toISOString().slice(0, 16)
}

// En el futuro y a más tardar en 6 meses.
const MESES_MAX_ENTREVISTA = 6
const enSeisMeses = () => {
  const d = new Date()
  d.setMonth(d.getMonth() + MESES_MAX_ENTREVISTA)
  return d
}
const reglaFecha = {
  validator(_, valor) {
    if (!valor) return Promise.resolve()
    const fecha = new Date(valor)
    if (Number.isNaN(fecha.getTime())) return Promise.reject(new Error('Completa la fecha y la hora.'))
    if (fecha <= new Date()) return Promise.reject(new Error('La entrevista debe ser en el futuro.'))
    if (fecha > enSeisMeses()) return Promise.reject(new Error(`La entrevista no puede ser en más de ${MESES_MAX_ENTREVISTA} meses.`))
    return Promise.resolve()
  },
}

/**
 * @param inicial    entrevista a reprogramar (o null para una nueva)
 * @param textoEnviar texto del botón principal
 * @param onEnviar   (form, datos, valores) => void; datos listos para la API
 * @param antes      campos propios de quien lo usa, arriba de los demás (llegan en `valores`)
 * @param sinBotones los botones van en el pie del modal, con form={id}
 */
function FormEntrevista({ inicial = null, textoEnviar, enviando, onEnviar, onCancelar, id, antes, sinBotones = false }) {
  const [form] = Form.useForm()
  const modalidad = Form.useWatch('modality', form) ?? inicial?.modality ?? 'virtual'

  return (
    <Form
      form={form}
      id={id}
      layout="vertical"
      requiredMark="optional"
      className="candidato-form"
      initialValues={{
        modality: inicial?.modality ?? 'virtual',
        scheduled_at: inicial ? aLocal(new Date(inicial.at)) : undefined,
        meeting_url: inicial?.meeting_url,
        location: inicial?.location,
        notes: inicial?.notes,
      }}
      onFinish={(v) => onEnviar(form, {
        modality: v.modality,
        // Se envía con zona horaria para que el backend guarde la hora correcta.
        scheduled_at: new Date(v.scheduled_at).toISOString(),
        meeting_url: v.modality === 'virtual' ? v.meeting_url : null,
        location: v.modality === 'presencial' ? v.location : null,
        notes: v.notes,
      }, v)}
    >
      {antes}
      <Form.Item name="modality" label="Modalidad" rules={[{ required: true }]}>
        <Radio.Group optionType="button" buttonStyle="solid" options={[
          { value: 'virtual', label: 'Virtual' },
          { value: 'presencial', label: 'Presencial' },
        ]} />
      </Form.Item>
      <Form.Item name="scheduled_at" label="Fecha y hora" rules={[{ required: true, message: 'Indica la fecha y hora.' }, reglaFecha]}>
        <CampoFechaHora autoFocus={!antes} min={aLocal(new Date()).slice(0, 10)} max={aLocal(enSeisMeses()).slice(0, 10)} />
      </Form.Item>
      {modalidad === 'virtual' ? (
        <Form.Item name="meeting_url" label="Enlace de la reunión" rules={[{ required: true, message: 'Pon el enlace de la reunión.' }, { type: 'url', message: 'Debe ser un enlace válido (https://...).' }]}>
          <Input placeholder="https://meet.google.com/..." maxLength={500} />
        </Form.Item>
      ) : (
        <Form.Item name="location" label="Ubicación" rules={[{ required: true, message: 'Indica dónde será la entrevista.' }]}>
          <Input placeholder="Ej. Oficinas centrales, Torre Futura nivel 8, San Salvador" maxLength={300} />
        </Form.Item>
      )}
      <Form.Item name="notes" label="Nota para el estudiante">
        <Input.TextArea rows={3} maxLength={1000} showCount placeholder="Ej. Ten a mano tu portafolio." />
      </Form.Item>
      {sinBotones ? <button type="submit" hidden /> : (
        <Space>
          <Button type="primary" htmlType="submit" loading={enviando}>{textoEnviar}</Button>
          <Button onClick={onCancelar}>Cancelar</Button>
        </Space>
      )}
    </Form>
  )
}

export default FormEntrevista
