import { useState } from 'react'
import { App, Button, Form, Input } from 'antd'
import ModalApp from './ModalApp'
import { IconEnviar } from '../../assets/icons/dashboard/Iconos'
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
    <ModalApp
      abierto={Boolean(oferta)}
      onCerrar={onCerrar}
      icono={IconEnviar}
      titulo={oferta ? `Postular a ${oferta.title}` : ''}
      descripcion={`${oferta?.company?.name ?? 'La empresa'} verá tu perfil: carrera, universidad y habilidades. Tu correo solo se comparte si te invitan a una entrevista.`}
      ancho={560}
      acciones={<Button type="primary" htmlType="submit" form="form-postular" loading={enviando}>Enviar postulación</Button>}
    >
      <Form id="form-postular" form={form} layout="vertical" requiredMark="optional" onFinish={enviar}>
        <Form.Item name="cover_letter" label="Mensaje para la empresa">
          <Input.TextArea
            autoFocus
            rows={5}
            maxLength={1000}
            showCount
            placeholder="Cuéntales por qué te interesa y qué puedes aportar."
          />
        </Form.Item>
      </Form>
    </ModalApp>
  )
}

export default ModalPostular
