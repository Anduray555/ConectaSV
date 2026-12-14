import { useEffect, useState } from 'react'
import { Alert, App, Button, Checkbox, Form, Input, Space } from 'antd'
import { profileApi } from '../../api/profile'
import { catalogApi } from '../../api/catalogs'
import { parseApiError } from '../../api/errors'
import useAuth from '../../hooks/useAuth'
import { conMascara, valorConMascara, REGLA_TELEFONO } from '../../utils/telefono'
import { etiquetaInteres } from '../../utils/intereses'

// Formulario "Editar perfil" de los tres roles (PUT /api/me/profile), en línea dentro del perfil.
// Todos editan nombres y apellidos; el miembro de empresa, su teléfono; el estudiante, "Sobre mí"
// y sus intereses (al menos uno). Al guardar recarga la sesión para que todo el panel se actualice.
export default function FormularioDatosPersonales({ onCerrar }) {
  const { user, refreshUser } = useAuth()
  const { message } = App.useApp()
  const [form] = Form.useForm()
  const [error, setError] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const [tiposOferta, setTiposOferta] = useState([])

  const esEstudiante = user.role === 'student'
  const esEmpresa = user.role === 'company'

  useEffect(() => {
    if (esEstudiante) catalogApi.offerTypes().then(setTiposOferta).catch(() => setTiposOferta([]))
  }, [esEstudiante])

  async function guardar(valores) {
    setError(null)
    setGuardando(true)
    try {
      await profileApi.update(valores)
      await refreshUser()
      message.success('Perfil actualizado.')
      onCerrar()
    } catch (err) {
      const { message: texto, fieldErrors } = parseApiError(err)
      const campos = Object.entries(fieldErrors).map(([campo, errores]) => ({ name: campo.split('.')[0], errors: [errores] }))
      if (campos.length) form.setFields(campos)
      else setError(texto)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <section className="tarjeta perfil-edicion">
      <h3>Editar perfil</h3>
      {error && <Alert type="error" showIcon title={error} style={{ marginBottom: 16 }} />}

      <Form
        form={form}
        layout="vertical"
        onFinish={guardar}
        initialValues={{
          first_name: user.first_name,
          second_name: user.second_name ?? '',
          first_surname: user.first_surname,
          second_surname: user.second_surname ?? '',
          phone: conMascara(user.company_member?.phone ?? ''),
          about: user.student_profile?.about ?? '',
          interests: user.student_profile?.interests?.map((i) => i.id) ?? [],
        }}
      >
        <div className="perfil-edicion-campos">
          <Form.Item name="first_name" label="Primer nombre" rules={[{ required: true, whitespace: true, message: 'Escribe tu nombre.' }]}>
            <Input autoFocus maxLength={100} />
          </Form.Item>
          <Form.Item name="second_name" label="Segundo nombre (opcional)">
            <Input maxLength={100} />
          </Form.Item>
          <Form.Item name="first_surname" label="Primer apellido" rules={[{ required: true, whitespace: true, message: 'Escribe tu apellido.' }]}>
            <Input maxLength={100} />
          </Form.Item>
          <Form.Item name="second_surname" label="Segundo apellido (opcional)">
            <Input maxLength={100} />
          </Form.Item>
          {esEmpresa && (
            <Form.Item name="phone" label="Teléfono (opcional)" getValueFromEvent={valorConMascara} rules={[REGLA_TELEFONO]}>
              <Input inputMode="numeric" placeholder="7012-3456" />
            </Form.Item>
          )}
        </div>

        {esEstudiante && (
          <>
            <Form.Item name="about" label="Sobre mí (opcional)">
              <Input.TextArea rows={4} maxLength={500} showCount placeholder="Cuéntales a las empresas quién eres y qué buscas." />
            </Form.Item>
            <Form.Item
              name="interests"
              label="¿Qué oportunidades te interesan?"
              rules={[{ required: true, type: 'array', min: 1, message: 'Selecciona al menos un tipo de oportunidad.' }]}
            >
              <Checkbox.Group options={tiposOferta.map((t) => ({ value: t.id, label: etiquetaInteres(t.name) }))} />
            </Form.Item>
          </>
        )}

        <Space>
          <Button type="primary" htmlType="submit" loading={guardando}>Guardar cambios</Button>
          <Button onClick={onCerrar} disabled={guardando}>Cancelar</Button>
        </Space>
      </Form>
    </section>
  )
}
