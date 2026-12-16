import { useEffect, useState } from 'react'
import { Alert, App, Button, Collapse, Empty, Form, Input, Popconfirm, Rate, Skeleton, Space } from 'antd'
import { candidateNotesApi } from '../../api/interviews'
import { parseApiError } from '../../api/errors'
import useAuth from '../../hooks/useAuth'
import { PERMISO, tienePermiso } from '../../utils/permisos'
import { fechaHora } from '../../utils/postulaciones'

// Apuntes de los entrevistadores sobre un candidato (pestaña Entrevistas).
// Son del estudiante dentro de la empresa: se ven desde cualquiera de sus postulaciones a ella.
// Cada quien edita solo los suyos; borra los suyos (o cualquiera, si es el owner). La API lo
// vuelve a revisar: aquí solo se muestran u ocultan los botones.

function FormApunte({ inicial, textoEnviar, onEnviar, onCancelar }) {
  const [form] = Form.useForm()
  const [enviando, setEnviando] = useState(false)

  async function enviar(valores) {
    setEnviando(true)
    try {
      await onEnviar({ body: valores.body, rating: valores.rating || null })
      if (!inicial) form.resetFields()
    } catch (err) {
      const { message: texto, fieldErrors } = parseApiError(err)
      const campos = Object.entries(fieldErrors).map(([name, msg]) => ({ name, errors: [msg] }))
      form.setFields(campos.length ? campos : [{ name: 'body', errors: [texto] }])
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Form form={form} layout="vertical" requiredMark={false} initialValues={inicial ?? { rating: 0 }} onFinish={enviar} className="apunte-form">
      <Form.Item name="body" rules={[{ required: true, whitespace: true, message: 'Escribe el apunte.' }]}>
        <Input.TextArea autoFocus={Boolean(inicial)} rows={3} maxLength={3000} showCount placeholder="¿Cómo te fue con el candidato? Fortalezas, dudas, siguientes pasos..." />
      </Form.Item>
      <div className="apunte-form-pie">
        <Form.Item name="rating" label="Puntuación (opcional)" className="apunte-form-rate">
          <Rate allowClear />
        </Form.Item>
        <Space>
          {onCancelar && <Button onClick={onCancelar}>Cancelar</Button>}
          <Button type="primary" htmlType="submit" loading={enviando}>{textoEnviar}</Button>
        </Space>
      </div>
    </Form>
  )
}

function ApuntesCandidato({ postulacionId }) {
  const { user } = useAuth()
  const { message } = App.useApp()
  const puedeCrear = tienePermiso(user, PERMISO.CREAR_APUNTES)
  const puedeEditar = tienePermiso(user, PERMISO.EDITAR_APUNTES)
  const puedeBorrar = tienePermiso(user, PERMISO.BORRAR_APUNTES)

  const [cargados, setCargados] = useState(null) // { id, apuntes } de la última carga
  const [error, setError] = useState('')
  const [editando, setEditando] = useState(null) // id del apunte en edición

  useEffect(() => {
    let vigente = true
    candidateNotesApi.list(postulacionId)
      .then((apuntes) => vigente && setCargados({ id: postulacionId, apuntes }))
      .catch((err) => vigente && setError(parseApiError(err).message))
    return () => { vigente = false }
  }, [postulacionId])

  const apuntes = cargados?.id === postulacionId ? cargados.apuntes : null
  const actualizar = (fn) => setCargados((c) => ({ ...c, apuntes: fn(c.apuntes) }))

  async function crear(datos) {
    const nuevo = await candidateNotesApi.create(postulacionId, datos)
    actualizar((lista) => [nuevo, ...lista])
    message.success('Apunte guardado.')
  }

  async function guardar(id, datos) {
    const editado = await candidateNotesApi.update(id, datos)
    actualizar((lista) => lista.map((a) => (a.id === id ? editado : a)))
    setEditando(null)
    message.success('Apunte actualizado.')
  }

  async function borrar(id) {
    try {
      await candidateNotesApi.remove(id)
      actualizar((lista) => lista.filter((a) => a.id !== id))
      message.success('Apunte borrado.')
    } catch (err) {
      message.error(parseApiError(err).message)
    }
  }

  const items = (apuntes ?? []).map((a) => ({
    key: a.id,
    label: (
      <div className="apunte-cabecera">
        <strong>{a.author}</strong>
        <span>{fechaHora(a.created_at)}{a.updated_at !== a.created_at ? ' · editado' : ''}</span>
      </div>
    ),
    extra: a.rating ? <Rate disabled value={a.rating} className="apunte-estrellas" /> : null,
    children: editando === a.id ? (
      <FormApunte inicial={{ body: a.body, rating: a.rating ?? 0 }} textoEnviar="Guardar" onEnviar={(d) => guardar(a.id, d)} onCancelar={() => setEditando(null)} />
    ) : (
      <div className="apunte-cuerpo">
        {a.offer && <p className="apunte-oferta">Oferta: {a.offer.title}</p>}
        <p>{a.body}</p>
        {((a.mine && puedeEditar) || (a.can_delete && puedeBorrar)) && (
          <Space>
            {a.mine && puedeEditar && <Button size="small" onClick={() => setEditando(a.id)}>Editar</Button>}
            {a.can_delete && puedeBorrar && (
              <Popconfirm title="¿Borrar este apunte?" description="No se puede deshacer." okText="Borrar" okButtonProps={{ danger: true }} cancelText="Cancelar" onConfirm={() => borrar(a.id)}>
                <Button size="small" danger>Borrar</Button>
              </Popconfirm>
            )}
          </Space>
        )}
      </div>
    ),
  }))

  return (
    <section className="apuntes">
      <header>
        <h4>Apuntes de los entrevistadores</h4>
        <p>Solo los ve tu equipo; el estudiante no.</p>
      </header>

      {puedeCrear && <FormApunte textoEnviar="Agregar apunte" onEnviar={crear} />}

      {error && <Alert type="error" showIcon title={error} />}
      {!apuntes && !error && <Skeleton active paragraph={{ rows: 3 }} />}
      {apuntes && apuntes.length === 0 && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Todavía no hay apuntes de este candidato." />}
      {apuntes && apuntes.length > 0 && <Collapse items={items} defaultActiveKey={[apuntes[0].id]} />}
    </section>
  )
}

export default ApuntesCandidato
