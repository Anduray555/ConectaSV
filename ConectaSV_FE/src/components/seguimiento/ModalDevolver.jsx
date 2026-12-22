import { useState } from 'react'
import { Button, Form, Input } from 'antd'
import ModalApp, { SeccionModal } from '../dashboard/ModalApp'
import { IconSeguimiento } from '../../assets/icons/dashboard/Iconos'
import { parseApiError } from '../../api/errors'

// Devolver un registro de la bitácora o una entrega, con el comentario de qué corregir (obligatorio).
//   cita: lo que se devuelve, para que se vea mientras se escribe.
//   onDevolver(comentario): promesa; si falla, el error sale en el campo.
function ModalDevolver({ abierto, titulo, descripcion, cita, ejemplo, onDevolver, onCerrar }) {
  const [form] = Form.useForm()
  const [enviando, setEnviando] = useState(false)

  async function enviar({ comment }) {
    setEnviando(true)
    try {
      await onDevolver(comment)
    } catch (err) {
      const { message, fieldErrors } = parseApiError(err)
      form.setFields([{ name: 'comment', errors: [fieldErrors.comment ?? message] }])
    } finally {
      setEnviando(false)
    }
  }

  return (
    <ModalApp
      abierto={abierto}
      onCerrar={onCerrar}
      icono={IconSeguimiento}
      titulo={titulo}
      descripcion={descripcion}
      acciones={<Button type="primary" danger htmlType="submit" form="form-devolver" loading={enviando}>Devolver</Button>}
    >
      <Form id="form-devolver" form={form} layout="vertical" requiredMark={false} onFinish={enviar}>
        <button type="submit" hidden />
        <SeccionModal titulo="¿Qué debe corregir?">
          {cita && <p className="bitacora-cita">{cita}</p>}
          <Form.Item name="comment" rules={[{ required: true, whitespace: true, message: 'Explica qué debe corregir el estudiante.' }]}>
            <Input.TextArea autoFocus rows={4} maxLength={1000} showCount placeholder={ejemplo} />
          </Form.Item>
        </SeccionModal>
      </Form>
    </ModalApp>
  )
}

export default ModalDevolver
