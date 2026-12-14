import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Alert, App, Button, Form, Input, Select, Space } from 'antd'
import { catalogApi } from '../../api/catalogs'
import { companyProfileApi } from '../../api/profile'
import { parseApiError } from '../../api/errors'
import { DEPARTAMENTOS } from '../../utils/ofertas'
import { conMascara, valorConMascara, REGLA_TELEFONO } from '../../utils/telefono'
import { IconPin } from '../../assets/icons/dashboard/Iconos'
import AvatarEditable from '../../components/perfil/AvatarEditable'
import { logoApi } from '../../api/images'
import useAuth from '../../hooks/useAuth'
import { PERMISO, tienePermiso } from '../../utils/permisos'

// Formulario de los datos de la empresa (PUT /api/company/profile), en línea dentro del perfil.
// Lo ve quien tiene el permiso "Editar datos y logo" (el owner siempre). Una empresa aprobada
// sigue aprobada aunque cambie su nombre o sector (decisión del 2026-12-15).
function FormularioPerfilEmpresa({ empresa, onCerrar }) {
  const { refreshUser } = useAuth()
  const { message } = App.useApp()
  const [form] = Form.useForm()
  const [sectores, setSectores] = useState([])
  const [error, setError] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const departamento = Form.useWatch('department', form)

  useEffect(() => {
    catalogApi.sectors().then(setSectores).catch(() => setSectores([]))
  }, [])

  async function guardar(valores) {
    setError(null)
    setGuardando(true)
    try {
      await companyProfileApi.update({ ...valores, department: valores.department ?? '', municipality: valores.municipality ?? '' })
      await refreshUser()
      message.success('Datos de la empresa actualizados.')
      onCerrar()
    } catch (err) {
      const { message: texto, fieldErrors } = parseApiError(err)
      const campos = Object.entries(fieldErrors).map(([name, errores]) => ({ name, errors: [errores] }))
      if (campos.length) form.setFields(campos)
      else setError(texto)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <section className="tarjeta perfil-edicion">
      <h3>Editar datos de la empresa</h3>
      {error && <Alert type="error" showIcon title={error} style={{ marginBottom: 16 }} />}
      <Form
        form={form}
        layout="vertical"
        onFinish={guardar}
        initialValues={{
          company_name: empresa.name,
          sector_id: empresa.sector_id,
          web_site: empresa.web_site ?? '',
          contact_number: conMascara(empresa.contact_number ?? ''),
          description: empresa.description ?? '',
          department: empresa.department ?? undefined,
          municipality: empresa.municipality ?? '',
        }}
      >
        <div className="perfil-edicion-campos">
          <Form.Item name="company_name" label="Nombre de la empresa" rules={[{ required: true, whitespace: true, message: 'Escribe el nombre de la empresa.' }]}>
            <Input autoFocus maxLength={255} />
          </Form.Item>
          <Form.Item name="sector_id" label="Sector" rules={[{ required: true, message: 'Elige el sector.' }]}>
            <Select showSearch optionFilterProp="label" options={sectores.map((s) => ({ value: s.id, label: s.name }))} />
          </Form.Item>
          <Form.Item name="web_site" label="Sitio web (opcional)">
            <Input maxLength={255} placeholder="www.empresa.com.sv" />
          </Form.Item>
          <Form.Item name="contact_number" label="Teléfono de contacto" getValueFromEvent={valorConMascara} rules={[{ required: true, message: 'Escribe el teléfono.' }, REGLA_TELEFONO]}>
            <Input inputMode="numeric" placeholder="2290-1234" />
          </Form.Item>
          <Form.Item name="department" label="Departamento (opcional)">
            <Select
              allowClear
              showSearch
              placeholder="Elige uno"
              options={DEPARTAMENTOS.map((d) => ({ value: d, label: d }))}
              onChange={(valor) => !valor && form.setFieldValue('municipality', '')}
            />
          </Form.Item>
          <Form.Item
            name="municipality"
            label="Municipio"
            rules={[{ required: Boolean(departamento), whitespace: true, message: 'Escribe el municipio.' }]}
          >
            <Input maxLength={80} disabled={!departamento} placeholder={departamento ? 'Ej. San Salvador Centro' : 'Elige primero el departamento'} />
          </Form.Item>
        </div>
        <Form.Item name="description" label="Sobre la empresa (opcional)" extra="Lo ven los estudiantes en el detalle de tus ofertas.">
          <Input.TextArea rows={4} maxLength={1000} showCount placeholder="A qué se dedica la empresa y qué ofrece a los estudiantes." />
        </Form.Item>
        <Space>
          <Button type="primary" htmlType="submit" loading={guardando}>Guardar cambios</Button>
          <Button onClick={onCerrar} disabled={guardando}>Cancelar</Button>
        </Space>
      </Form>
    </section>
  )
}

function PerfilEmpresa() {
  const contexto = useOutletContext()
  // Los datos de la empresa salen de la sesión (/auth/me): al guardar, refreshUser() los actualiza.
  const { user } = useAuth()
  const empresa = user?.company_member?.company ?? {}
  // Todos ven el perfil; cambiar logo y datos es del permiso "Editar datos y logo".
  const puedeEditar = tienePermiso(user, PERMISO.EDITAR_EMPRESA)
  const [editando, setEditando] = useState(false)

  const resumen = contexto?.resumen ?? {}
  const siglas = (empresa.name ?? '').split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()
  const ubicacion = [empresa.municipality, empresa.department].filter(Boolean).join(', ')
  const telefono = empresa.contact_number ? conMascara(empresa.contact_number) : null

  const estadisticas = [
    [resumen.ofertasPublicadas, 'Ofertas publicadas'],
    [resumen.aplicantes, 'Aplicantes totales'],
    [resumen.aceptados, 'Aceptados'],
  ]
  const contacto = [
    ['Sector', empresa.sector],
    ['Sitio web', empresa.web_site],
    ['Teléfono', telefono],
    ['Ubicación', ubicacion],
  ]

  return (
    <section className="perfil empresa-perfil">
      <article className="tarjeta perfil-principal">
        <header>
          {/* Sin el permiso no se pasa `api`: el logo se ve pero no se cambia. */}
          <AvatarEditable url={empresa.logo_url} siglas={siglas} api={puedeEditar ? logoApi : undefined} etiqueta="logo" />
          <h2>{empresa.name || 'Perfil sin cargar'}</h2>
          <p>{empresa.sector}</p>
          {ubicacion && <p className="ubicacion"><IconPin />{ubicacion}</p>}
          {puedeEditar && !editando && (
            <button type="button" className="btn-contorno" onClick={() => setEditando(true)}>Editar perfil</button>
          )}
        </header>
        <ul className="estadisticas">
          {estadisticas.map(([numero, label]) => (
            <li key={label}><strong>{numero ?? '—'}</strong>{label}</li>
          ))}
        </ul>
      </article>

      {editando && puedeEditar && <FormularioPerfilEmpresa empresa={empresa} onCerrar={() => setEditando(false)} />}

      {!editando && (
        <>
          <section className="tarjeta">
            <h3>Sobre la empresa</h3>
            <p>{empresa.description || 'Sin descripción.'}</p>
          </section>

          <section className="tarjeta">
            <h3>Información de contacto</h3>
            <dl className="perfil-datos">
              {contacto.map(([label, valor]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{valor || '—'}</dd>
                </div>
              ))}
            </dl>
          </section>
        </>
      )}
    </section>
  )
}

export default PerfilEmpresa
