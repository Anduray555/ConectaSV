import { useCallback, useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Alert, App, Avatar, Button, Card, Descriptions, Popconfirm, Select, Skeleton, Space, Tabs, Tag, Typography } from 'antd'
import ListaUnificada, { FilaLista } from '../../components/dashboard/ListaUnificada'
import ModalApp from '../../components/dashboard/ModalApp'
import { IconEquipo } from '../../assets/icons/dashboard/Iconos'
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
  const [abiertoId, setAbiertoId] = useState(null) // miembro abierto en el modal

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

  const abierto = miembros.find((m) => m.id === abiertoId) ?? null
  const rolDe = (m) => (m.is_owner ? <Tag color="purple">Propietario</Tag>
    : m.team_role ? <Tag color="blue">{m.team_role.name}</Tag> : <Tag color="gold">Miembro (sin rol)</Tag>)
  const estadoDe = (m) => (m.is_active ? <Tag color="green">Activo</Tag> : <Tag color="red">Desactivado</Tag>)

  return (
    <section className="equipo">
      <header className="admin-titulo admin-titulo-con-accion">
        <h2>{empresa.name}</h2>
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

          <ListaUnificada
            items={miembros}
            unidad={['miembro', 'miembros']}
            filtros={<span className="lista-u-titulo">Miembros</span>}
            fila={(m) => (
              <FilaLista
                onAbrir={() => setAbiertoId(m.id)}
                avatar={<Avatar src={m.avatar_url} shape="square">{iniciales(m.full_name)}</Avatar>}
                titulo={m.full_name}
                meta={`${m.email} · Desde ${fecha(m.joined_at)}`}
                lado={<>{rolDe(m)}{estadoDe(m)}</>}
              />
            )}
          />
        </div>
      )}

      {/* Roles a todo el ancho: la lista y el detalle necesitan espacio para la matriz de permisos. */}
      {vista === 'roles' && (
        <GestorRoles roles={roles} catalogo={catalogo} miembrosPorRol={miembrosPorRol} puedeGestionar api={apiRoles} onCambio={cargar} />
      )}

      {/* Detalle de un miembro: el admin cambia su rol, lo activa o desactiva y puede transferirle la
          propiedad. Al owner no se le asigna rol ni se le desactiva (primero se transfiere). */}
      <ModalApp
        abierto={Boolean(abierto)}
        onCerrar={() => setAbiertoId(null)}
        icono={IconEquipo}
        titulo={abierto?.full_name}
        descripcion={abierto?.email}
        cancelar="Cerrar"
        ancho={600}
        acciones={abierto && !abierto.is_owner && (
          <>
            {abierto.is_active ? (
              <Popconfirm
                title={`¿Desactivar a ${abierto.full_name}?`}
                description="Se cerrarán sus sesiones y no podrá entrar."
                okText="Desactivar"
                okButtonProps={{ danger: true }}
                cancelText="Cancelar"
                onConfirm={() => ejecutar(abierto.id, () => adminApi.updateCompanyMemberStatus(id, abierto.id, false), `${abierto.full_name} fue desactivado.`)}
              >
                <Button danger loading={ocupadoId === abierto.id}>Desactivar</Button>
              </Popconfirm>
            ) : (
              <Button loading={ocupadoId === abierto.id} onClick={() => ejecutar(abierto.id, () => adminApi.updateCompanyMemberStatus(id, abierto.id, true), `${abierto.full_name} fue reactivado.`)}>
                Reactivar
              </Button>
            )}
            {abierto.is_active && (
              <Popconfirm
                title={`¿Hacer a ${abierto.full_name} propietario de ${empresa.name}?`}
                description="Tendrá todos los permisos. El propietario actual quedará como Miembro (sin rol)."
                okText="Transferir"
                cancelText="Cancelar"
                onConfirm={() => ejecutar(`owner-${abierto.id}`, () => adminApi.transferCompanyOwnership(id, abierto.id), `${abierto.full_name} ahora es el propietario.`)}
              >
                <Button loading={ocupadoId === `owner-${abierto.id}`}>Hacer propietario</Button>
              </Popconfirm>
            )}
          </>
        )}
      >
        {abierto && (
          <>
            {abierto.is_owner && <Alert type="info" showIcon title="Es el propietario: transfiere la empresa a otro miembro para poder desactivarlo." />}
            <Descriptions column={1} size="small" bordered styles={{ label: { width: 140 } }}>
              <Descriptions.Item label="Rol">
                {abierto.is_owner ? rolDe(abierto) : (
                  <Select
                    aria-label={`Rol de ${abierto.full_name}`}
                    value={abierto.team_role?.id ?? SIN_ROL}
                    disabled={ocupadoId === abierto.id}
                    status={abierto.team_role ? undefined : 'warning'}
                    style={{ width: 240 }}
                    onChange={(valor) => ejecutar(abierto.id, () => adminApi.updateCompanyMemberRole(id, abierto.id, valor === SIN_ROL ? null : valor), 'Rol actualizado.')}
                    options={[{ value: SIN_ROL, label: 'Miembro (sin rol)' }, ...roles.map((r) => ({ value: r.id, label: r.name }))]}
                  />
                )}
              </Descriptions.Item>
              <Descriptions.Item label="Estado">{estadoDe(abierto)}</Descriptions.Item>
              <Descriptions.Item label="Se unió">{fecha(abierto.joined_at)}</Descriptions.Item>
            </Descriptions>
          </>
        )}
      </ModalApp>
    </section>
  )
}

export default DetalleEmpresaAdmin
