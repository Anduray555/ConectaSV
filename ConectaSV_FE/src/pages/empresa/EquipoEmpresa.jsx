import { useCallback, useEffect, useState } from 'react'
import { Alert, App, Avatar, Button, Card, Popconfirm, Select, Space, Tabs, Tag, Typography } from 'antd'
import useAuth from '../../hooks/useAuth'
import InvitarReclutadores from '../../components/empresa/InvitarReclutadores'
import GestorRoles from '../../components/empresa/GestorRoles'
import TablaPaginada from '../../components/dashboard/TablaPaginada'
import { companyMembersApi, companyRolesApi } from '../../api/members'
import { companyInvitationsApi } from '../../api/invitations'
import { parseApiError } from '../../api/errors'
import { iniciales } from '../../utils/postulaciones'
import { PERMISO, tienePermiso } from '../../utils/permisos'

// "Equipo": miembros, roles internos e invitaciones de la empresa (Ant Design).
// Cada parte depende del rol de quien entra (utils/permisos.js):
//   - Invitar y desactivar miembros -> pestaña Invitaciones y botón Desactivar.
//   - Asignar roles -> selector de rol en cada miembro.
//   - Crear, editar y borrar roles -> botones de la pestaña Roles.
// Nadie gestiona al owner, a sí mismo, ni a quien tenga permisos que él no tiene (el backend
// lo marca en cada miembro con `manageable` y en cada rol con `editable`).

const fecha = (iso) => (iso ? new Date(iso).toLocaleDateString('es-SV', { dateStyle: 'medium' }) : '—')
const SIN_ROL = 'sin-rol' // valor del Select para "Miembro" (Select no admite null como opción)

function EquipoEmpresa() {
  const { message } = App.useApp()
  const { user, refreshUser } = useAuth()
  const puedeInvitar = tienePermiso(user, PERMISO.INVITAR)
  const puedeAsignar = tienePermiso(user, PERMISO.ASIGNAR_ROLES)
  const puedeGestionarRoles = tienePermiso(user, PERMISO.GESTIONAR_ROLES)

  const [miembros, setMiembros] = useState(null) // null = cargando
  const [roles, setRoles] = useState([])
  const [catalogo, setCatalogo] = useState([])
  const [invitaciones, setInvitaciones] = useState(null)
  const [error, setError] = useState(null)
  const [ocupadoId, setOcupadoId] = useState(null)

  const mostrarError = useCallback((err) => setError(parseApiError(err).message), [])

  const cargarMiembros = useCallback(() => companyMembersApi.list().then(setMiembros).catch(mostrarError), [mostrarError])
  const cargarRoles = useCallback(
    () => companyRolesApi.list().then(({ roles: r, catalogo: c }) => { setRoles(r); setCatalogo(c) }).catch(mostrarError),
    [mostrarError],
  )
  const cargarInvitaciones = useCallback(
    () => companyInvitationsApi.list().then(setInvitaciones).catch(mostrarError),
    [mostrarError],
  )

  useEffect(() => {
    cargarMiembros()
    cargarRoles()
    if (puedeInvitar) cargarInvitaciones()
  }, [cargarMiembros, cargarRoles, cargarInvitaciones, puedeInvitar])

  // Permisos que puede dar quien edita: los suyos (el owner, todos).
  const propios = user?.company_member?.permissions ?? []
  const asignables = roles.filter((r) => r.editable)

  const reemplazarMiembro = (actualizado) =>
    setMiembros((lista) => lista.map((m) => (m.id === actualizado.id ? actualizado : m)))

  async function cambiarRol(miembro, valor) {
    setOcupadoId(miembro.id)
    try {
      reemplazarMiembro(await companyMembersApi.updateRole(miembro.id, valor === SIN_ROL ? null : valor))
      message.success('Rol actualizado.')
      cargarRoles() // cambia cuántos miembros tiene cada rol
      refreshUser() // el aviso "hay miembros sin rol" se recalcula
    } catch (err) {
      message.error(parseApiError(err).message)
    } finally {
      setOcupadoId(null)
    }
  }

  async function cambiarEstado(miembro, activo) {
    setOcupadoId(miembro.id)
    try {
      const actualizado = await companyMembersApi.updateStatus(miembro.id, activo)
      reemplazarMiembro(actualizado)
      message.success(activo ? `${actualizado.full_name} puede volver a iniciar sesión.` : `${actualizado.full_name} fue desactivado y se cerraron sus sesiones.`)
      refreshUser()
    } catch (err) {
      message.error(parseApiError(err).message)
    } finally {
      setOcupadoId(null)
    }
  }

  // Después de crear, editar o borrar un rol: el nombre aparece en miembros e invitaciones.
  const recargarTrasRol = () =>
    Promise.all([cargarRoles(), cargarMiembros(), puedeInvitar ? cargarInvitaciones() : null])

  async function revocar(invitacion) {
    setOcupadoId(`inv-${invitacion.id}`)
    try {
      await companyInvitationsApi.revoke(invitacion.id)
      setInvitaciones((lista) => lista.filter((i) => i.id !== invitacion.id))
    } catch (err) {
      message.error(parseApiError(err).message)
    } finally {
      setOcupadoId(null)
    }
  }

  // Quién tiene cada rol, para la pestaña Roles.
  const miembrosPorRol = (miembros ?? []).reduce((grupos, m) => {
    const clave = m.is_owner ? 'owner' : m.team_role?.id ?? 'none'
    return { ...grupos, [clave]: [...(grupos[clave] ?? []), m.full_name] }
  }, { owner: [], none: [] })

  const columnasMiembros = [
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
      width: 230,
      render: (_, m) => {
        if (m.is_owner) return <Tag color="purple">Propietario</Tag>
        if (!puedeAsignar || !m.manageable) {
          return m.team_role ? <Tag color="blue">{m.team_role.name}</Tag> : <Tag color="gold">Miembro (sin rol)</Tag>
        }
        return (
          <Select
            size="small"
            aria-label={`Rol de ${m.full_name}`}
            value={m.team_role?.id ?? SIN_ROL}
            disabled={ocupadoId === m.id}
            onChange={(valor) => cambiarRol(m, valor)}
            style={{ width: '100%' }}
            status={m.team_role ? undefined : 'warning'}
            options={[
              { value: SIN_ROL, label: 'Miembro (sin rol)' },
              ...roles.map((r) => ({ value: r.id, label: r.name, disabled: !r.editable })),
            ]}
          />
        )
      },
    },
    {
      title: 'Estado',
      key: 'estado',
      render: (_, m) => (m.is_active ? <Tag color="green">Activo</Tag> : <Tag color="red">Desactivado</Tag>),
    },
    { title: 'Se unió', key: 'fecha', render: (_, m) => fecha(m.joined_at) },
    {
      title: 'Acciones',
      key: 'acciones',
      render: (_, m) => {
        if (m.user_id === user.id) return <Typography.Text type="secondary">Tú</Typography.Text>
        if (!puedeInvitar || !m.manageable) return null
        return m.is_active ? (
          <Popconfirm
            title={`¿Desactivar a ${m.full_name}?`}
            description="Se cerrarán sus sesiones y no podrá entrar. Lo que hizo se conserva."
            okText="Desactivar"
            okButtonProps={{ danger: true }}
            cancelText="Cancelar"
            onConfirm={() => cambiarEstado(m, false)}
          >
            <Button size="small" danger loading={ocupadoId === m.id}>Desactivar</Button>
          </Popconfirm>
        ) : (
          <Button size="small" loading={ocupadoId === m.id} onClick={() => cambiarEstado(m, true)}>Reactivar</Button>
        )
      },
    },
  ]

  const columnasInvitaciones = [
    { title: 'Para', key: 'para', render: (_, i) => <strong>{i.email ?? 'Link sin correo'}</strong> },
    { title: 'Rol al entrar', key: 'rol', render: (_, i) => i.team_role?.name ?? 'Miembro' },
    {
      title: 'Estado',
      key: 'estado',
      render: (_, i) => (i.status === 'expired' ? <Tag color="red">Vencida</Tag> : <Tag color="gold">Pendiente</Tag>),
    },
    { title: 'Vence', key: 'vence', render: (_, i) => fecha(i.expires_at) },
    { title: 'Invitó', key: 'invito', render: (_, i) => i.invited_by?.first_name ?? '—' },
    {
      title: 'Acciones',
      key: 'acciones',
      render: (_, i) => (
        <Button size="small" danger loading={ocupadoId === `inv-${i.id}`} onClick={() => revocar(i)}>
          {i.status === 'expired' ? 'Eliminar' : 'Revocar'}
        </Button>
      ),
    },
  ]

  const sinRol = (miembros ?? []).filter((m) => !m.is_owner && !m.team_role && m.is_active).length

  const pestanas = [
    {
      key: 'miembros',
      label: `Miembros${miembros ? ` (${miembros.length})` : ''}`,
      children: (
        <Card>
          {puedeAsignar && sinRol > 0 && (
            <Alert
              type="warning"
              showIcon
              style={{ marginBottom: 16 }}
              title={sinRol === 1 ? '1 miembro espera un rol' : `${sinRol} miembros esperan un rol`}
              description="Elígelo en la columna Rol. Si todavía no existe el rol que necesitas, créalo en la pestaña Roles."
            />
          )}
          <TablaPaginada rowKey="id" columns={columnasMiembros} dataSource={miembros ?? []} loading={miembros === null} scroll={{ x: 760 }} unidad={['miembro', 'miembros']} />
        </Card>
      ),
    },
    {
      key: 'roles',
      label: `Roles (${roles.length + 2})`,
      children: (
        <GestorRoles
          roles={roles}
          catalogo={catalogo}
          miembrosPorRol={miembrosPorRol}
          puedeGestionar={puedeGestionarRoles}
          permitidos={user.company_member.is_owner ? undefined : propios}
          api={{ crear: companyRolesApi.create, actualizar: companyRolesApi.update, eliminar: companyRolesApi.remove }}
          onCambio={recargarTrasRol}
        />
      ),
    },
    puedeInvitar && {
      key: 'invitaciones',
      label: `Invitaciones${invitaciones ? ` (${invitaciones.length})` : ''}`,
      children: (
        <div className="equipo-columnas">
          <Card title="Invitaciones sin aceptar">
            <p className="equipo-nota">Por seguridad, el link de una invitación solo se muestra al crearla. Si se perdió, revócala y genera otra.</p>
            <TablaPaginada
              rowKey="id"
              columns={columnasInvitaciones}
              dataSource={invitaciones ?? []}
              loading={invitaciones === null}
              unidad={['invitación', 'invitaciones']}
              scroll={{ x: 620 }}
              locale={{ emptyText: 'No hay invitaciones pendientes.' }}
            />
          </Card>
          <Card title="Invitar al equipo">
            <InvitarReclutadores onCreada={cargarInvitaciones} roles={asignables} />
          </Card>
        </div>
      ),
    },
  ].filter(Boolean)

  return (
    <section className="equipo">
      <header className="admin-titulo">
        <h2>Tu equipo</h2>
        <p>Gestiona quién forma parte de {user.company_member.company.name} y qué puede hacer cada persona.</p>
      </header>

      {error && <Alert type="error" showIcon closable title={error} onClose={() => setError(null)} />}

      <Space orientation="vertical" style={{ width: '100%' }}>
        <Tabs items={pestanas} />
      </Space>
    </section>
  )
}

export default EquipoEmpresa
