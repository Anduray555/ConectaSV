import { useState } from 'react'
import { App, Button, Form, Input, Space, Typography } from 'antd'
import { profileApi } from '../../api/profile'
import { parseApiError } from '../../api/errors'
import useAuth from '../../hooks/useAuth'

// Tarjeta "Correo y contraseña" del perfil (los tres roles). Cada cambio pide la contraseña
// actual y cierra las sesiones abiertas en otros dispositivos (la de este navegador sigue).
// Los formularios se abren en la misma tarjeta, sin modales.

function useGuardar(form, peticion, alTerminar) {
  const [guardando, setGuardando] = useState(false)
  async function guardar(valores) {
    setGuardando(true)
    try {
      await peticion(valores)
      await alTerminar()
    } catch (err) {
      const { message: texto, fieldErrors } = parseApiError(err)
      const campos = Object.entries(fieldErrors).map(([name, errores]) => ({ name, errors: [errores] }))
      form.setFields(campos.length ? campos : [{ name: 'current_password', errors: [texto] }])
    } finally {
      setGuardando(false)
    }
  }
  return [guardando, guardar]
}

function CambiarCorreo({ onCerrar }) {
  const { user, refreshUser } = useAuth()
  const { message } = App.useApp()
  const [form] = Form.useForm()
  const [guardando, guardar] = useGuardar(form, profileApi.updateEmail, async () => {
    await refreshUser()
    message.success('Correo actualizado. Úsalo la próxima vez que inicies sesión.')
    onCerrar()
  })

  return (
    <Form form={form} layout="vertical" onFinish={guardar} initialValues={{ email: user.email }} className="perfil-seguridad-form">
      <Form.Item name="email" label="Nuevo correo" rules={[{ required: true, type: 'email', message: 'Escribe un correo válido.' }]}>
        <Input autoFocus type="email" autoComplete="email" maxLength={255} />
      </Form.Item>
      <Form.Item name="current_password" label="Contraseña actual" rules={[{ required: true, message: 'Escribe tu contraseña actual.' }]}>
        <Input.Password autoComplete="current-password" />
      </Form.Item>
      <Space>
        <Button type="primary" htmlType="submit" loading={guardando}>Cambiar correo</Button>
        <Button onClick={onCerrar} disabled={guardando}>Cancelar</Button>
      </Space>
    </Form>
  )
}

function CambiarContrasena({ onCerrar }) {
  const { message } = App.useApp()
  const [form] = Form.useForm()
  const [guardando, guardar] = useGuardar(form, profileApi.updatePassword, async () => {
    message.success('Contraseña actualizada. Se cerraron tus sesiones en otros dispositivos.')
    onCerrar()
  })

  return (
    <Form form={form} layout="vertical" onFinish={guardar} className="perfil-seguridad-form">
      <Form.Item name="current_password" label="Contraseña actual" rules={[{ required: true, message: 'Escribe tu contraseña actual.' }]}>
        <Input.Password autoFocus autoComplete="current-password" />
      </Form.Item>
      <Form.Item name="password" label="Nueva contraseña" rules={[{ required: true, min: 8, message: 'Usa al menos 8 caracteres.' }]}>
        <Input.Password autoComplete="new-password" />
      </Form.Item>
      <Form.Item
        name="password_confirmation"
        label="Repite la nueva contraseña"
        dependencies={['password']}
        rules={[
          { required: true, message: 'Repite la nueva contraseña.' },
          ({ getFieldValue }) => ({
            validator: (_, valor) => (!valor || valor === getFieldValue('password') ? Promise.resolve() : Promise.reject(new Error('Las contraseñas no coinciden.'))),
          }),
        ]}
      >
        <Input.Password autoComplete="new-password" />
      </Form.Item>
      <Space>
        <Button type="primary" htmlType="submit" loading={guardando}>Cambiar contraseña</Button>
        <Button onClick={onCerrar} disabled={guardando}>Cancelar</Button>
      </Space>
    </Form>
  )
}

export default function SeguridadCuenta() {
  const { user } = useAuth()
  const [abierto, setAbierto] = useState(null) // null | 'correo' | 'contrasena'

  return (
    <section className="tarjeta">
      <h3>Correo y contraseña</h3>
      <dl className="perfil-datos">
        <div>
          <dt>Correo de inicio de sesión</dt>
          <dd>{user?.email}</dd>
        </div>
      </dl>

      {abierto === 'correo' && <CambiarCorreo onCerrar={() => setAbierto(null)} />}
      {abierto === 'contrasena' && <CambiarContrasena onCerrar={() => setAbierto(null)} />}

      {abierto === null && (
        <>
          <Space wrap style={{ marginTop: 12 }}>
            <Button onClick={() => setAbierto('correo')}>Cambiar correo</Button>
            <Button onClick={() => setAbierto('contrasena')}>Cambiar contraseña</Button>
          </Space>
          <Typography.Paragraph type="secondary" style={{ margin: '8px 0 0', fontSize: 13 }}>
            Ambos piden tu contraseña actual y cierran tus sesiones en otros dispositivos.
          </Typography.Paragraph>
        </>
      )}
    </section>
  )
}
