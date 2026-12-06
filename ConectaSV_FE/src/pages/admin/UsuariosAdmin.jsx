import { useCallback, useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { App, Avatar, Button, Input, Popconfirm, Segmented, Space, Table, Tag, Typography } from 'antd'
import { adminApi } from '../../api/admin'
import { parseApiError } from '../../api/errors'
import { usuarioDesdeApi } from '../../data/dashboard'
import FormularioUsuario from './FormularioUsuario'

// Gestión de usuarios (Ant Design): lista con filtros, crear, editar y activar/suspender.
// Las cuentas admin no aparecen aquí (el backend no las devuelve).

// Cada filtro de la interfaz se traduce a los parámetros de GET /api/admin/users.
const FILTROS = [
  { value: 'todos', label: 'Todos', params: {} },
  { value: 'estudiante', label: 'Estudiantes', params: { role: 'student' } },
  { value: 'empresa', label: 'Empresas', params: { role: 'company' } },
  { value: 'activo', label: 'Activos', params: { status: 'active' } },
  { value: 'suspendido', label: 'Suspendidos', params: { status: 'suspended' } },
]

const POR_PAGINA = 15

const formatearRegistro = (fecha) =>
  fecha ? new Date(fecha).toLocaleDateString('es-SV', { timeZone: 'UTC' }) : '—'

const siglas = (nombre) =>
  nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()

function UsuariosAdmin() {
  const { recargarResumen } = useOutletContext()
  const { message } = App.useApp()

  const [filtro, setFiltro] = useState('todos')
  const [busqueda, setBusqueda] = useState('')
  const [pagina, setPagina] = useState(1)
  const [recarga, setRecarga] = useState(0)           // súbelo para volver a pedir la misma página
  const [resultado, setResultado] = useState({ usuarios: [], total: 0, cargando: true })
  const [ocupadoId, setOcupadoId] = useState(null)
  // Formulario: null = cerrado, { id: null } = crear, { id: 5 } = editar al usuario 5.
  const [formulario, setFormulario] = useState(null)

  // GET /api/admin/users con el filtro, la búsqueda y la página actuales.
  useEffect(() => {
    const control = new AbortController()
    const params = {
      ...FILTROS.find((f) => f.value === filtro).params,
      ...(busqueda ? { search: busqueda } : {}),
      page: pagina,
      per_page: POR_PAGINA,
    }

    adminApi
      .users(params, { signal: control.signal })
      .then((r) => setResultado({ usuarios: r.data.map(usuarioDesdeApi), total: r.meta.total, cargando: false }))
      .catch((err) => {
        if (control.signal.aborted) return
        setResultado({ usuarios: [], total: 0, cargando: false })
        message.error(parseApiError(err).message)
      })

    return () => control.abort()
  }, [filtro, busqueda, pagina, recarga, message])

  const recargar = useCallback(() => {
    setResultado((r) => ({ ...r, cargando: true }))
    setRecarga((n) => n + 1)
    recargarResumen()
  }, [recargarResumen])

  function cambiarFiltro(valor) {
    setFiltro(valor)
    setPagina(1)
    setResultado((r) => ({ ...r, cargando: true }))
  }

  function buscar(texto) {
    setBusqueda(texto.trim())
    setPagina(1)
    setResultado((r) => ({ ...r, cargando: true }))
  }

  // PATCH /api/admin/users/{id}/status. Suspender cierra todas sus sesiones.
  async function cambiarEstado(usuario, activo) {
    setOcupadoId(usuario.id)
    try {
      await adminApi.updateStatus(usuario.id, activo)
      message.success(activo ? `${usuario.nombre} fue activado.` : `${usuario.nombre} fue suspendido y se cerraron sus sesiones.`)
      recargar()
    } catch (err) {
      message.error(parseApiError(err).message)
    } finally {
      setOcupadoId(null)
    }
  }

  const cerrarFormulario = useCallback(() => setFormulario(null), [])
  const alGuardar = useCallback(() => {
    setFormulario(null)
    recargar()
  }, [recargar])

  const columnas = [
    {
      title: 'Usuario',
      key: 'usuario',
      render: (_, u) => (
        <Space>
          <Avatar style={{ background: '#edf2ff', color: '#1a5bfa' }}>{siglas(u.nombre)}</Avatar>
          <div>
            <Typography.Text strong>{u.nombre}</Typography.Text>
            <br />
            <Typography.Text type="secondary">{u.correo}</Typography.Text>
          </div>
        </Space>
      ),
    },
    {
      title: 'Tipo',
      key: 'tipo',
      render: (_, u) => <Tag color={u.tipo === 'empresa' ? 'purple' : 'blue'}>{u.tipo === 'empresa' ? 'Empresa' : 'Estudiante'}</Tag>,
    },
    {
      title: 'Detalle',
      dataIndex: 'detalle',
      key: 'detalle',
      render: (detalle) => detalle || <Typography.Text type="secondary">—</Typography.Text>,
    },
    {
      title: 'Estado',
      key: 'estado',
      render: (_, u) => <Tag color={u.estado === 'activo' ? 'green' : 'red'}>{u.estado === 'activo' ? 'Activo' : 'Suspendido'}</Tag>,
    },
    { title: 'Registro', dataIndex: 'registro', key: 'registro', render: formatearRegistro },
    {
      title: 'Acciones',
      key: 'acciones',
      render: (_, u) => (
        <Space>
          <Button size="small" onClick={() => setFormulario({ id: u.id })}>Editar</Button>
          {u.estado === 'suspendido' ? (
            <Button size="small" type="primary" ghost loading={ocupadoId === u.id} onClick={() => cambiarEstado(u, true)}>
              Activar
            </Button>
          ) : (
            <Popconfirm
              title={`¿Suspender a ${u.nombre}?`}
              description="No podrá iniciar sesión y se cerrarán todas sus sesiones."
              okText="Sí, suspender"
              okButtonProps={{ danger: true }}
              cancelText="Cancelar"
              onConfirm={() => cambiarEstado(u, false)}
            >
              <Button size="small" danger loading={ocupadoId === u.id}>Suspender</Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ]

  return (
    <section className="admin-usuarios admin-antd">
      <header className="admin-titulo admin-titulo-con-accion">
        <div>
          <h2>Gestión de Usuarios</h2>
          <p>Estudiantes y empresas registrados en la plataforma.</p>
        </div>
        <Button type="primary" onClick={() => setFormulario({ id: null })}>+ Nuevo usuario</Button>
      </header>

      <Space wrap style={{ justifyContent: 'space-between', width: '100%' }}>
        <Segmented options={FILTROS} value={filtro} onChange={cambiarFiltro} />
        <Input.Search
          allowClear
          placeholder="Buscar por nombre, correo o empresa"
          onSearch={buscar}
          style={{ width: 300 }}
        />
      </Space>

      <Table
        rowKey="id"
        columns={columnas}
        dataSource={resultado.usuarios}
        loading={resultado.cargando}
        locale={{ emptyText: 'No hay usuarios que coincidan con los filtros.' }}
        pagination={{
          current: pagina,
          pageSize: POR_PAGINA,
          total: resultado.total,
          showSizeChanger: false,
          showTotal: (total) => `${total} ${total === 1 ? 'usuario' : 'usuarios'}`,
          onChange: (p) => {
            setPagina(p)
            setResultado((r) => ({ ...r, cargando: true }))
          },
        }}
        scroll={{ x: 900 }}
      />

      <FormularioUsuario
        abierto={formulario !== null}
        usuarioId={formulario?.id ?? null}
        onCerrar={cerrarFormulario}
        onGuardado={alGuardar}
      />
    </section>
  )
}

export default UsuariosAdmin
