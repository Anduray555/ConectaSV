import { Form, Input, Rate } from 'antd'

// Apunte nuevo o en edición (submodal del detalle del candidato). Los botones van en el pie del
// modal, con form={id}.
//   onEnviar: (form, { body, rating }) => void
function FormApunte({ id, inicial = null, onEnviar }) {
  const [form] = Form.useForm()

  return (
    <Form
      form={form}
      id={id}
      layout="vertical"
      requiredMark="optional"
      initialValues={{ body: inicial?.body, rating: inicial?.rating ?? 0 }}
      onFinish={(v) => onEnviar(form, { body: v.body, rating: v.rating || null })}
    >
      <Form.Item name="body" label="Observaciones privadas" rules={[{ required: true, whitespace: true, message: 'Escribe el apunte.' }]}>
        <Input.TextArea autoFocus rows={5} maxLength={3000} showCount placeholder="Fortalezas, dudas, siguientes pasos..." />
      </Form.Item>
      <Form.Item name="rating" label="Puntuación">
        <Rate allowClear />
      </Form.Item>
      <button type="submit" hidden />
    </Form>
  )
}

export default FormApunte
