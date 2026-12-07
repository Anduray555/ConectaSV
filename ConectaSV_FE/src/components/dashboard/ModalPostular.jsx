import { useState } from 'react'
import { App, Form, Input, Modal } from 'antd'
import { studentApplicationsApi } from '../../api/applications'
import { parseApiError } from '../../api/errors'

// Postular a una oferta (Explorar). El estudiante envía su perfil y, si quiere, un mensaje.
// Solo se postula una vez por oferta: si luego se retira, no puede volver a postular.
function ModalPostular({ oferta, onCerrar, onPostulado }) {
  const { message } = App.useApp()
  const [form] = Form.useForm()
  const [enviando, setEnviando] = useState(false)

  async function enviar({ cover_letter }) {
    setEnviando(true)
    try {
      const postulacion = await studentApplicationsApi.apply(oferta.id, cover_letter)
      message.success('¡Listo! Tu postulación fue enviada. Síguela en Mis postulaciones.')
      onPostulado(postulacion)
    } catch (err) {
      const { message: texto, fieldErrors } = parseApiError(err)
      if (fieldErrors.cover_letter) form.setFields([{ name: 'cover_letter', errors: [fieldErrors.cover_letter] }])
      else message.error(texto)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Modal
      title={oferta ? `Postular a ${oferta.title}` : ''}
      open={Boolean(oferta)}
      onCancel={onCerrar}
      onOk={() => form.submit()}
      okText="Enviar postulación"
      cancelText="Cancelar"
      confirmLoading={enviando}
      destroyOnHidden
    >
      <p className="modal-postular-ayuda">
        {oferta?.company?.name} verá tu perfil: carrera, universidad y habilidades. Tu correo solo se
        comparte si te invitan a una entrevista.
      </p>
      <Form form={form} layout="vertical" requiredMark="optional" onFinish={enviar}>
        <Form.Item name="cover_letter" label="Mensaje para la empresa">
          <Input.TextArea
            autoFocus
            rows={5}
            maxLength={1000}
            showCount
            placeholder="Cuéntales por qué te interesa y qué puedes aportar."
          />
        </Form.Item>
        <button type="submit" hidden />
      </Form>
    </Modal>
  )
}

export default ModalPostular
