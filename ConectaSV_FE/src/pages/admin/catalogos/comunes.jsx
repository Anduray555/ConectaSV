import { useState } from 'react'
import { App, Button, Form, Popconfirm, Space } from 'antd'
import ModalApp from '../../../components/dashboard/ModalApp'
import { IconCatalogo } from '../../../assets/icons/dashboard/Iconos'
import { parseApiError } from '../../../api/errors'

// Piezas compartidas por las pestañas de Catálogos.

// Modal con un formulario para crear o editar un registro.
//   registro: null = cerrado, {} = crear, { id, ... } = editar (llena el formulario)
//   guardar(valores, registro): promesa que llama a la API
// Los errores 422 se muestran en sus campos.
export function ModalCatalogo({ titulo, registro, valoresIniciales, guardar, onCerrar, onGuardado, children }) {
  const { message } = App.useApp()
  const [form] = Form.useForm()
  const [guardando, setGuardando] = useState(false)
  const editando = Boolean(registro?.id)

  async function enviar(valores) {
    setGuardando(true)
    try {
      await guardar(valores, registro)
      message.success(editando ? 'Los cambios se guardaron.' : 'Se agregó correctamente.')
      onGuardado()
    } catch (err) {
      const { message: texto, fieldErrors } = parseApiError(err)
      const campos = Object.entries(fieldErrors).map(([name, error]) => ({ name, errors: [error] }))
      if (campos.length) form.setFields(campos)
      else message.error(texto)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <ModalApp
      abierto={registro !== null}
      onCerrar={onCerrar}
      icono={IconCatalogo}
      titulo={`${editando ? 'Editar' : 'Agregar'} ${titulo}`}
      descripcion="Se usa en los registros y perfiles de la plataforma."
      ancho={520}
      acciones={<Button type="primary" loading={guardando} onClick={() => form.submit()}>{editando ? 'Guardar cambios' : 'Agregar'}</Button>}
    >
      <Form form={form} preserve={false} layout="vertical" onFinish={enviar} initialValues={valoresIniciales}>
        {children}
        {/* Permite guardar con Enter: el botón del pie está fuera del <form>. */}
        <button type="submit" hidden aria-hidden="true" />
      </Form>
    </ModalApp>
  )
}

// Botones Editar / Eliminar de una fila. `eliminar` es una promesa; si el registro está
// en uso, el backend responde 409 y se muestra su mensaje.
export function AccionesFila({ nombre, enUso, onEditar, eliminar, onEliminado }) {
  const { message } = App.useApp()
  const [eliminando, setEliminando] = useState(false)

  async function confirmar() {
    setEliminando(true)
    try {
      await eliminar()
      message.success(`Se eliminó "${nombre}".`)
      onEliminado()
    } catch (err) {
      message.error(parseApiError(err).message)
    } finally {
      setEliminando(false)
    }
  }

  return (
    <Space onClick={(e) => e.stopPropagation()}>
      <Button size="small" onClick={onEditar}>Editar</Button>
      <Popconfirm
        title={`¿Eliminar "${nombre}"?`}
        description={enUso ?? 'Esta acción no se puede deshacer.'}
        okText="Sí, eliminar"
        okButtonProps={{ danger: true }}
        cancelText="Cancelar"
        onConfirm={confirmar}
      >
        <Button size="small" danger loading={eliminando}>Eliminar</Button>
      </Popconfirm>
    </Space>
  )
}
