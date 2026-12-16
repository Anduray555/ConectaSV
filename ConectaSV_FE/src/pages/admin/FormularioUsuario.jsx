import { useEffect, useState } from 'react'
import { App, Button, Checkbox, Col, Form, Input, Row, Segmented, Select, Skeleton } from 'antd'
import ModalApp, { SeccionModal } from '../../components/dashboard/ModalApp'
import { IconPerfil } from '../../assets/icons/dashboard/Iconos'
import { adminApi } from '../../api/admin'
import { catalogApi } from '../../api/catalogs'
import { parseApiError } from '../../api/errors'
import { etiquetaInteres } from '../../utils/intereses'
import { conMascara, REGLA_TELEFONO, valorConMascara } from '../../utils/telefono'

// Crear o editar un usuario (Drawer de Ant Design).
//   usuarioId = null  -> crear (se elige estudiante o empresa)
//   usuarioId = 5     -> editar (el tipo no cambia; se cargan sus datos con GET /admin/users/5)
// Al crear no se pide contraseña: el usuario recibe un correo para crearla.

const ROLES = [
  { label: 'Estudiante', value: 'student' },
  { label: 'Empresa', value: 'company' },
]

const requerido = (mensaje) => ({ required: true, whitespace: true, message: mensaje })

// Detalle del backend -> valores del formulario.
function valoresDesdeDetalle(u) {
  return {
    role: u.role,
    first_name: u.first_name,
    second_name: u.second_name ?? '',
    first_surname: u.first_surname,
    second_surname: u.second_surname ?? '',
    email: u.email,
    ...(u.student ?? {}),
    ...(u.company ? {
      phone: conMascara(u.company.phone ?? ''),
      company_name: u.company.name,
      sector_id: u.company.sector_id,
      web_site: u.company.web_site ?? '',
      contact_number: conMascara(u.company.contact_number ?? ''),
    } : {}),
  }
}

function FormularioUsuario({ abierto, usuarioId, onCerrar, onGuardado }) {
  const { message } = App.useApp()
  const [form] = Form.useForm()
  const editando = usuarioId != null

  const [catalogos, setCatalogos] = useState({ universidades: [], sectores: [], intereses: [] })
  const [carreras, setCarreras] = useState({ universidadId: null, lista: [] })
  const [detalle, setDetalle] = useState(null) // usuario que se edita (null al crear o mientras carga)
  const [guardando, setGuardando] = useState(false)

  const rol = Form.useWatch('role', form)
  const universidadId = Form.useWatch('university_id', form)

  // Catálogos (una sola vez, al abrir por primera vez).
  const catalogosCargados = catalogos.universidades.length > 0
  useEffect(() => {
    if (!abierto || catalogosCargados) return
    Promise.all([catalogApi.universities(), catalogApi.sectors(), catalogApi.offerTypes()])
      .then(([universidades, sectores, intereses]) => setCatalogos({ universidades, sectores, intereses }))
      .catch((err) => message.error(parseApiError(err).message))
  }, [abierto, catalogosCargados, message])

  // Al editar: trae los datos del usuario y llena el formulario.
  useEffect(() => {
    if (!abierto || !editando) return
    const control = new AbortController()
    adminApi.user(usuarioId, { signal: control.signal })
      .then((u) => {
        setDetalle(u)
        form.setFieldsValue(valoresDesdeDetalle(u))
      })
      .catch((err) => {
        if (control.signal.aborted) return
        message.error(parseApiError(err).message)
        onCerrar()
      })
    return () => {
      control.abort()
      setDetalle(null)
    }
  }, [abierto, editando, usuarioId, form, message, onCerrar])

  // Cascada universidad -> carrera.
  useEffect(() => {
    if (!universidadId || carreras.universidadId === universidadId) return
    let vigente = true
    catalogApi.careers(universidadId)
      .then((lista) => vigente && setCarreras({ universidadId, lista }))
      .catch((err) => vigente && message.error(parseApiError(err).message))
    return () => { vigente = false }
  }, [universidadId, carreras.universidadId, message])

  // Al cambiar de universidad a mano, la carrera elegida ya no aplica.
  function cambiarUniversidad() {
    form.setFieldValue('career_id', undefined)
  }

  async function guardar(valores) {
    setGuardando(true)
    try {
      if (editando) {
        await adminApi.updateUser(usuarioId, valores)
        message.success('Los cambios se guardaron.')
      } else {
        const { data, email_sent: correoEnviado } = await adminApi.createUser(valores)
        message.success(correoEnviado
          ? `Se creó la cuenta y se envió a ${data.email} un enlace para crear su contraseña.`
          : 'Se creó la cuenta, pero no se pudo enviar el correo. El usuario puede usar "¿Olvidaste tu contraseña?".')
      }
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

  const cargandoDetalle = editando && !detalle
  // Datos de la empresa: al crear una empresa, o al editar al owner (un reclutador no los tiene).
  const conEmpresa = rol === 'company' && (!editando || detalle?.company?.is_owner)
  const carrerasDeLaUniversidad = carreras.universidadId === universidadId ? carreras.lista : []

  return (
    <ModalApp
      abierto={abierto}
      onCerrar={onCerrar}
      icono={IconPerfil}
      titulo={editando ? 'Editar usuario' : 'Nuevo usuario'}
      descripcion={editando
        ? 'Revisa y corrige los datos de la cuenta.'
        : 'El usuario recibirá un enlace por correo para crear su contraseña.'}
      acciones={(
        <Button type="primary" loading={guardando} disabled={cargandoDetalle} onClick={() => form.submit()}>
          {editando ? 'Guardar cambios' : 'Crear usuario'}
        </Button>
      )}
    >
      {cargandoDetalle && <Skeleton active paragraph={{ rows: 8 }} />}

      <Form
        form={form}
        preserve={false}
        layout="vertical"
        onFinish={guardar}
        initialValues={{ role: 'student', interests: [] }}
        hidden={cargandoDetalle}
        requiredMark="optional"
      >
        <Form.Item name="role" label="Tipo de usuario" rules={[{ required: true }]} extra={editando ? 'El tipo de usuario no se puede cambiar.' : null}>
          <Segmented options={ROLES} disabled={editando} />
        </Form.Item>

        <SeccionModal titulo={rol === 'company' ? 'Responsable' : 'Datos personales'}>
          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item name="first_name" label="Primer nombre" rules={[requerido('Escribe el nombre.')]}>
                <Input maxLength={100} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="second_name" label="Segundo nombre">
                <Input maxLength={100} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="first_surname" label="Primer apellido" rules={[requerido('Escribe el apellido.')]}>
                <Input maxLength={100} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="second_surname" label="Segundo apellido">
                <Input maxLength={100} />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item
            name="email"
            label="Correo electrónico"
            rules={[requerido('Escribe el correo.'), { type: 'email', message: 'Escribe un correo válido.' }]}
            extra={editando ? null : 'Aquí le llegará el enlace para crear su contraseña.'}
          >
            <Input type="email" />
          </Form.Item>

          {rol === 'company' && (
            <Form.Item name="phone" label="Teléfono del responsable" getValueFromEvent={valorConMascara} rules={[REGLA_TELEFONO]}>
              <Input inputMode="numeric" placeholder="7777-8888" />
            </Form.Item>
          )}
        </SeccionModal>

        {rol === 'student' && (
          <SeccionModal titulo="Perfil de estudiante">
            <Form.Item name="university_id" label="Universidad" rules={[{ required: true, message: 'Selecciona la universidad.' }]}>
              <Select
                showSearch={{ optionFilterProp: 'label' }}
                placeholder="Selecciona la universidad"
                loading={!catalogosCargados}
                onChange={cambiarUniversidad}
                options={catalogos.universidades.map((u) => ({ value: u.id, label: u.short_name ? `${u.short_name} · ${u.name}` : u.name }))}
              />
            </Form.Item>
            <Form.Item name="career_id" label="Carrera" rules={[{ required: true, message: 'Selecciona la carrera.' }]}>
              <Select
                showSearch={{ optionFilterProp: 'label' }}
                placeholder={universidadId ? 'Selecciona la carrera' : 'Primero elige la universidad'}
                disabled={!universidadId}
                loading={Boolean(universidadId) && !carrerasDeLaUniversidad.length}
                options={carrerasDeLaUniversidad.map((c) => ({ value: c.id, label: c.name }))}
              />
            </Form.Item>
            <Form.Item
              name="student_code"
              label="Carné"
              rules={[requerido('Escribe el carné.'), { max: 10, message: 'Máximo 10 caracteres.' }]}
              normalize={(v) => v?.toUpperCase()}
            >
              <Input maxLength={10} />
            </Form.Item>
            <Form.Item name="interests" label="Le interesa">
              <Checkbox.Group options={catalogos.intereses.map((i) => ({ value: i.id, label: etiquetaInteres(i.name) }))} />
            </Form.Item>
          </SeccionModal>
        )}

        {conEmpresa && (
          <SeccionModal titulo="Empresa">
            <Form.Item name="company_name" label="Nombre de la empresa" rules={[requerido('Escribe el nombre de la empresa.')]}>
              <Input maxLength={255} />
            </Form.Item>
            <Form.Item name="sector_id" label="Sector" rules={[{ required: true, message: 'Selecciona el sector.' }]}>
              <Select
                placeholder="Selecciona el sector"
                loading={!catalogosCargados}
                options={catalogos.sectores.map((s) => ({ value: s.id, label: s.name }))}
              />
            </Form.Item>
            <Row gutter={12}>
              <Col xs={24} sm={14}>
                <Form.Item name="web_site" label="Sitio web">
                  <Input placeholder="www.empresa.com.sv" />
                </Form.Item>
              </Col>
              <Col xs={24} sm={10}>
                <Form.Item
                  name="contact_number"
                  label="Teléfono de contacto"
                  getValueFromEvent={valorConMascara}
                  rules={[{ required: true, message: 'Escribe el teléfono.' }, REGLA_TELEFONO]}
                >
                  <Input inputMode="numeric" placeholder="2290-1234" />
                </Form.Item>
              </Col>
            </Row>
            {!editando && <p className="admin-nota">Una empresa creada por un administrador queda aprobada de inmediato.</p>}
          </SeccionModal>
        )}

        {editando && rol === 'company' && !detalle?.company?.is_owner && detalle && (
          <p className="admin-nota">
            Es reclutador de <strong>{detalle.company?.name}</strong>. Los datos de la empresa se editan desde su responsable.
          </p>
        )}
      </Form>
    </ModalApp>
  )
}

export default FormularioUsuario
