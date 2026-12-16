import { useCallback, useEffect, useState } from 'react'
import { Alert, App, Avatar, Button, Card, Descriptions, Popconfirm, Select, Tabs, Tag } from 'antd'
import useAuth from '../../hooks/useAuth'
import InvitarReclutadores from '../../components/empresa/InvitarReclutadores'
import GestorRoles from '../../components/empresa/GestorRoles'
import ListaUnificada, { FilaLista } from '../../components/dashboard/ListaUnificada'
import ModalApp from '../../components/dashboard/ModalApp'
import { IconEquipo, IconCarta } from '../../assets/icons/dashboard/Iconos'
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
  const [abiertoId, setAbiertoId] = useState(null) // miembro abierto en el modal de detalle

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

  // Rol de un miembro: insignia, o selector si quien entra puede asignarlo.
  function rolDe(m, conSelector) {
    if (m.is_owner) return <Tag color="purple">Propietario</Tag>
    if (!conSelector || !puedeAsignar || !m.manageable) {
      return m.team_role ? <Tag color="blue">{m.team_role.name}</Tag> : <Tag color="gold">Miembro (sin rol)</Tag>
    }
    return (
      <Select
        aria-label={`Rol de ${m.full_name}`}
        value={m.team_role?.id ?? SIN_ROL}
        disabled={ocupadoId === m.id}
        onChange={(valor) => cambiarRol(m, valor)}
        style={{ width: 240 }}
        status={m.team_role ? undefined : 'warning'}
        options={[
          { value: SIN_ROL, label: 'Miembro (sin rol)' },
          ...roles.map((r) => ({ value: r.id, label: r.name, disabled: !r.editable })),
        ]}
      />
    )
  }

  const estadoDe = (m) => (m.is_active ? <Tag color="green">Activo</Tag> : <Tag color="red">Desactivado</Tag>)

  // Desactivar o reactivar (no a sí mismo, ni a quien no puede gestionar).
  function botonEstado(m, size) {
    if (m.user_id === user.id || !puedeInvitar || !m.manageable) return null
    return m.is_active ? (
      <Popconfirm
        title={`¿Desactivar a ${m.full_name}?`}
        description="Se cerrarán sus sesiones y no podrá entrar. Lo que hizo se conserva."
        okText="Desactivar"
        okButtonProps={{ danger: true }}
        cancelText="Cancelar"
        onConfirm={() => cambiarEstado(m, false)}
      >
        <Button size={size} danger loading={ocupadoId === m.id}>Desactivar</Button>
      </Popconfirm>
    ) : (
      <Button size={size} loading={ocupadoId === m.id} onClick={() => cambiarEstado(m, true)}>Reactivar</Button>
    )
  }

  const abierto = (miembros ?? []).find((m) => m.id === abiertoId) ?? null

  const sinRol = (miembros ?? []).filter((m) => !m.is_owner && !m.team_role && m.is_active).length

  const pestanas = [
    {
      key: 'miembros',
      label: `Miembros${miembros ? ` (${miembros.length})` : ''}`,
      children: (
        <>
          {puedeAsignar && sinRol > 0 && (
            <Alert
              type="warning"
              showIcon
              style={{ marginBottom: 16 }}
              title={sinRol === 1 ? '1 miembro espera un rol' : `${sinRol} miembros esperan un rol`}
              description="Abre al miembro y elige su rol. Si todavía no existe el rol que necesitas, créalo en la pestaña Roles."
            />
          )}
          <ListaUnificada
            items={miembros ?? []}
            cargando={miembros === null}
            unidad={['miembro', 'miembros']}
            fila={(m) => (
              <FilaLista
                onAbrir={() => setAbiertoId(m.id)}
                avatar={<Avatar src={m.avatar_url} shape="square">{iniciales(m.full_name)}</Avatar>}
                titulo={m.user_id === user.id ? `${m.full_name} (tú)` : m.full_name}
                meta={`${m.email} · Se unió el ${fecha(m.joined_at)}`}
                lado={<>{rolDe(m, false)}{estadoDe(m)}</>}
              />
            )}
          />
        </>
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
            <ListaUnificada
              items={invitaciones ?? []}
              cargando={invitaciones === null}
              unidad={['invitación', 'invitaciones']}
              vacio={<p className="equipo-nota">No hay invitaciones pendientes.</p>}
              fila={(i) => (
                <FilaLista
                  avatar={<Avatar shape="square" icon={<IconCarta />} />}
                  titulo={i.email ?? 'Link sin correo'}
                  meta={`Entra como ${i.team_role?.name ?? 'Miembro'} · Vence el ${fecha(i.expires_at)} · Invitó ${i.invited_by?.first_name ?? '—'}`}
                  lado={(
                    <>
                      {i.status === 'expired' ? <Tag color="red">Vencida</Tag> : <Tag color="gold">Pendiente</Tag>}
                      <Button size="small" danger loading={ocupadoId === `inv-${i.id}`} onClick={() => revocar(i)}>
                        {i.status === 'expired' ? 'Eliminar' : 'Revocar'}
                      </Button>
                    </>
                  )}
                />
              )}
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
      {error && <Alert type="error" showIcon closable title={error} onClose={() => setError(null)} />}

      <Tabs items={pestanas} />

      <ModalApp
        abierto={Boolean(abierto)}
        onCerrar={() => setAbiertoId(null)}
        icono={IconEquipo}
        titulo={abierto?.full_name}
        descripcion={abierto?.email}
        cancelar="Cerrar"
        ancho={560}
        acciones={abierto && botonEstado(abierto, 'middle')}
      >
        {abierto && (
          <Descriptions column={1} size="small" bordered styles={{ label: { width: 140 } }}>
            <Descriptions.Item label="Rol">{rolDe(abierto, true)}</Descriptions.Item>
            <Descriptions.Item label="Estado">{estadoDe(abierto)}</Descriptions.Item>
            <Descriptions.Item label="Se unió">{fecha(abierto.joined_at)}</Descriptions.Item>
          </Descriptions>
        )}
      </ModalApp>
    </section>
  )
}

export default EquipoEmpresa
