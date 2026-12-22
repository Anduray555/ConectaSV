import { useState } from 'react'
import { Button, Form, Input, Upload } from 'antd'
import ModalApp, { SeccionModal } from '../dashboard/ModalApp'
import { IconSeguimiento } from '../../assets/icons/dashboard/Iconos'
import { parseApiError } from '../../api/errors'
import { AYUDA_ARCHIVO, TIPOS_ARCHIVO, hoyIso, reglaTamano } from '../../utils/entregables'
import { fechaCorta } from '../../utils/ofertas'

// Modal del estudiante para entregar una tarea (o su corrección): archivo y/o enlace, al menos uno.
// Se puede entregar en cualquier fecha; pasado el plazo se avisa que quedará como tardía.
function FormEntrega({ tarea: t, onEntregar, onCerrar }) {
  const [form] = Form.useForm()
  const [enviando, setEnviando] = useState(false)
  const correccion = t.status === 'returned'
  const tarde = hoyIso() > t.end_date

  async function enviar({ file, link, comment }) {
    setEnviando(true)
    try {
      await onEntregar(t, { file: file?.[0]?.originFileObj, link: link?.trim(), comment: comment?.trim() })
    } catch (err) {
      const { message, fieldErrors } = parseApiError(err)
      const campos = Object.entries(fieldErrors).map(([name, msg]) => ({ name, errors: [msg] }))
      form.setFields(campos.length ? campos : [{ name: 'file', errors: [message] }])
    } finally {
      setEnviando(false)
    }
  }

  return (
    <ModalApp
      abierto
      onCerrar={onCerrar}
      icono={IconSeguimiento}
      titulo={correccion ? 'Entregar corrección' : 'Entregar tarea'}
      descripcion={`${t.name} · ${tarde ? `venció el ${fechaCorta(t.end_date)}: quedará como tardía` : `hasta el ${fechaCorta(t.end_date)}`}`}
      acciones={<Button type="primary" htmlType="submit" form="form-entrega" loading={enviando}>Entregar</Button>}
    >
      <Form id="form-entrega" form={form} layout="vertical" requiredMark={false} onFinish={enviar}>
        <button type="submit" hidden />
        <SeccionModal titulo="Tu entrega">
          <Form.Item
            name="file"
            label="Archivo"
            valuePropName="fileList"
            getValueFromEvent={(e) => e?.fileList?.slice(-1)}
            extra={AYUDA_ARCHIVO}
            dependencies={['link']}
            rules={[reglaTamano, ({ getFieldValue }) => ({
              validator: (_, lista) => (lista?.length || getFieldValue('link')?.trim()
                ? Promise.resolve()
                : Promise.reject(new Error('Sube un archivo o escribe un enlace.'))),
            })]}
          >
            <Upload accept={TIPOS_ARCHIVO} beforeUpload={() => false} maxCount={1}><Button autoFocus>Elegir archivo</Button></Upload>
          </Form.Item>
          <Form.Item name="link" label="Enlace" rules={[{ type: 'url', message: 'Escribe un enlace completo (https://...).' }]}>
            <Input maxLength={500} placeholder="https://drive.google.com/..." />
          </Form.Item>
          <Form.Item name="comment" label="Comentario (opcional)">
            <Input.TextArea rows={3} maxLength={1000} showCount placeholder={correccion ? 'Ej.: Agregué el resumen que faltaba.' : 'Ej.: Incluye el inventario de los tres estantes.'} />
          </Form.Item>
        </SeccionModal>
      </Form>
    </ModalApp>
  )
}

export default FormEntrega
