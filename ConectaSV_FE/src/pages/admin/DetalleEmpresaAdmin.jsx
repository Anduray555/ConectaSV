import { useCallback, useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Alert, App, Avatar, Button, Card, Descriptions, Popconfirm, Select, Skeleton, Space, Tabs, Tag, Typography } from 'antd'
import TablaPaginada from '../../components/dashboard/TablaPaginada'
import { adminApi } from '../../api/admin'
import { parseApiError } from '../../api/errors'
import GestorRoles from '../../components/empresa/GestorRoles'
import { iniciales } from '../../utils/postulaciones'

// Detalle de una empresa en el panel admin (Ant Design), dividido en dos:
//   - izquierda: los datos generales de la empresa;
//   - derecha: sus roles internos y quién tiene cada uno (con el CRUD de roles).
// Abajo, los miembros: el admin cambia su rol, los activa o desactiva y puede transferir la
// propiedad a otro miembro. A diferencia de la empresa, no tiene límites de delegación; solo
// no le asigna rol al owner ni lo desactiva (primero se transfiere).

const ESTADOS = {
  pending: { texto: 'Pendiente', color: 'gold' },
  approved: { texto: 'Aprobada', color: 'green' },
  rejected: { texto: 'Rechazada', color: 'red' },
}
const SIN_ROL = 'sin-rol'
const fecha = (iso) => (iso ? new Date(iso).toLocaleDateString('es-SV', { dateStyle: 'medium' }) : '—')

function DetalleEmpresaAdmin() {
  const { id } = useParams()
  const { message } = App.useApp()
  const [detalle, setDetalle] = useState(null) // { data, roles, members, permissions }
  // Vista "Información" (datos y miembros) o "Roles", para no tener que desplazarse entre las dos.
  // Va en la URL (?vista=roles) para que se mantenga al recargar o volver a la página.
  const [searchParams, setSearchParams] = useSearchParams()
  const vista = searchParams.get('vista') === 'roles' ? 'roles' : 'info'
  const [error, setError] = useState(null)
  const [ocupadoId, setOcupadoId] = useState(null)

  const cargar = useCallback(
    (opciones) => adminApi.company(id, opciones).then(setDetalle).catch((err) => setError(parseApiError(err).message)),
    [id],
  )

  useEffect(() => {
    const control = new AbortController()
    cargar({ signal: control.signal })
    return () => control.abort()
  }, [cargar])

  async function ejecutar(clave, peticion, exito) {
    setOcupadoId(clave)
    try {
      await peticion()
      message.success(exito)
      await cargar()
    } catch (err) {
      message.error(parseApiError(err).message)
    } finally {
      setOcupadoId(null)
    }
  }

  // Funciones que GestorRoles usa para guardar los roles de esta empresa.
  const apiRoles = {
    crear: (datos) => adminApi.createCompanyRole(id, datos),
    actualizar: (rolId, datos) => adminApi.updateCompanyRole(id, rolId, datos),
    eliminar: (rolId) => adminApi.removeCompanyRole(id, rolId),
  }

  if (error && !detalle) {
    return (
      <section className="equipo">
        <Alert type="error" showIcon title={error} action={<Link to="/admin/empresas"><Button size="small">Volver</Button></Link>} />
      </section>
    )
  }

  if (!detalle) return <Card><Skeleton active /></Card>

  const { data: empresa, roles, members: miembros, permissions: catalogo } = detalle
  const estado = ESTADOS[empresa.status]

  const miembrosPorRol = miembros.reduce((grupos, m) => {
    const clave = m.is_owner ? 'owner' : m.team_role?.id ?? 'none'
    return { ...grupos, [clave]: [...(grupos[clave] ?? []), m.full_name] }
  }, { owner: [], none: [] })

  const columnas = [
    {
      title: 'Persona',
      key: 'persona',
      render: (_, m) => (
        <div className="equipo-persona">
          <Avatar src={m.avatar_url} shape="square" style={{ background: '#1a5bfa', flexShrink: 0 }}>{iniciales(m.full_name)}</Avatar>
          <div>
            <strong>{m.full_name}</strong>
            <small>{m.email}</small>
          </div>
        </div>
      ),
    },
    {
      title: 'Rol',
      key: 'rol',
      width: 180,
      render: (_, m) => (m.is_owner ? <Tag color="purple">Propietario</Tag> : (
        <Select
          size="small"
          aria-label={`Rol de ${m.full_name}`}
          value={m.team_role?.id ?? SIN_ROL}
          disabled={ocupadoId === m.id}
          status={m.team_role ? undefined : 'warning'}
          style={{ width: '100%' }}
          onChange={(valor) => ejecutar(m.id, () => adminApi.updateCompanyMemberRole(id, m.id, valor === SIN_ROL ? null : valor), 'Rol actualizado.')}
          options={[{ value: SIN_ROL, label: 'Miembro (sin rol)' }, ...roles.map((r) => ({ value: r.id, label: r.name }))]}
        />
      )),
    },
    {
      title: 'Estado',
      key: 'estado',
      // Estado y fecha de ingreso en una sola columna para que la tabla quepa sin desplazarse.
      render: (_, m) => (
        <Space orientation="vertical" size={2}>
          {m.is_active ? <Tag color="green">Activo</Tag> : <Tag color="red">Desactivado</Tag>}
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>Desde {fecha(m.joined_at)}</Typography.Text>
        </Space>
      ),
    },
    {
      title: 'Acciones',
      key: 'acciones',
      render: (_, m) => {
        if (m.is_owner) return <Typography.Text type="secondary" style={{ fontSize: 12 }}>Transfiere la empresa para desactivarlo.</Typography.Text>
        return (
          <Space orientation="vertical" size={6}>
            {m.is_active ? (
              <Popconfirm
                title={`¿Desactivar a ${m.full_name}?`}
                description="Se cerrarán sus sesiones y no podrá entrar."
                okText="Desactivar"
                okButtonProps={{ danger: true }}
                cancelText="Cancelar"
                onConfirm={() => ejecutar(m.id, () => adminApi.updateCompanyMemberStatus(id, m.id, false), `${m.full_name} fue desactivado.`)}
              >
                <Button size="small" danger loading={ocupadoId === m.id}>Desactivar</Button>
              </Popconfirm>
            ) : (
              <Button size="small" loading={ocupadoId === m.id} onClick={() => ejecutar(m.id, () => adminApi.updateCompanyMemberStatus(id, m.id, true), `${m.full_name} fue reactivado.`)}>
                Reactivar
              </Button>
            )}
            {m.is_active && (
              <Popconfirm
                title={`¿Hacer a ${m.full_name} propietario de ${empresa.name}?`}
                description="Tendrá todos los permisos. El propietario actual quedará como Miembro (sin rol)."
                okText="Transferir"
                cancelText="Cancelar"
                onConfirm={() => ejecutar(`owner-${m.id}`, () => adminApi.transferCompanyOwnership(id, m.id), `${m.full_name} ahora es el propietario.`)}
              >
                <Button size="small" loading={ocupadoId === `owner-${m.id}`}>Hacer propietario</Button>
              </Popconfirm>
            )}
          </Space>
        )
      },
    },
  ]

  return (
    <section className="equipo">
      <header className="admin-titulo admin-titulo-con-accion">
        <div>
          <h2>{empresa.name}</h2>
          <p>Datos de la empresa, sus roles y las personas que tienen cada uno.</p>
        </div>
        <Link to="/admin/empresas"><Button>← Volver a empresas</Button></Link>
      </header>

      {/* Pestañas como las de "Equipo" en la empresa. Solo cambian la vista (el contenido va abajo),
          así cada una cabe en la pantalla sin desplazarse. */}
      <Tabs
        className="equipo-pestanas"
        activeKey={vista}
        onChange={(valor) => setSearchParams(valor === 'roles' ? { vista: 'roles' } : {}, { replace: true })}
        items={[
          { key: 'info', label: `Información y miembros (${miembros.length})` },
          { key: 'roles', label: `Roles (${roles.length + 2})` },
        ]}
      />

      {vista === 'info' && (
        <div className="equipo-columnas equipo-columnas-invertidas">
          <Card title="Información general">
            <Space align="center" style={{ marginBottom: 16 }}>
              <Avatar src={empresa.logo_url} shape="square" size={56} style={{ background: '#edf2ff', color: '#1a5bfa', fontWeight: 700 }}>
                {iniciales(empresa.name)}
              </Avatar>
              <div>
                <Typography.Title level={5} style={{ margin: 0 }}>{empresa.name}</Typography.Title>
                <Tag color={estado.color}>{estado.texto}</Tag>
              </div>
            </Space>
            <Descriptions column={1} size="small" bordered>
              <Descriptions.Item label="Sector">{empresa.sector ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Propietario">
                {empresa.owner ? <>{empresa.owner.name}<br /><Typography.Text type="secondary">{empresa.owner.email}</Typography.Text></> : 'Sin propietario'}
              </Descriptions.Item>
              <Descriptions.Item label="Teléfono">
                {empresa.contact_number ? `${empresa.contact_number.slice(0, 4)}-${empresa.contact_number.slice(4)}` : '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Sitio web">
                {empresa.web_site
                  ? <Typography.Link href={empresa.web_site} target="_blank" rel="noreferrer">{empresa.web_site.replace(/^https?:\/\//, '')}</Typography.Link>
                  : '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Miembros">{empresa.members_count}</Descriptions.Item>
              <Descriptions.Item label="Registro">{fecha(empresa.created_at)}</Descriptions.Item>
              <Descriptions.Item label="Revisión">{empresa.reviewed_at ? fecha(empresa.reviewed_at) : 'Sin revisar'}</Descriptions.Item>
              {empresa.rejection_reason && (
                <Descriptions.Item label="Motivo de rechazo">{empresa.rejection_reason}</Descriptions.Item>
              )}
            </Descriptions>
          </Card>

          <Card title={`Miembros (${miembros.length})`}>
            <TablaPaginada rowKey="id" columns={columnas} dataSource={miembros} scroll={{ x: 600 }} unidad={['miembro', 'miembros']} />
          </Card>
        </div>
      )}

      {/* Roles a todo el ancho: la lista y el detalle necesitan espacio para la matriz de permisos. */}
      {vista === 'roles' && (
        <GestorRoles roles={roles} catalogo={catalogo} miembrosPorRol={miembrosPorRol} puedeGestionar api={apiRoles} onCambio={cargar} />
      )}
    </section>
  )
}

export default DetalleEmpresaAdmin
