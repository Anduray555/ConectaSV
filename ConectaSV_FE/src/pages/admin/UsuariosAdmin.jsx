import { useCallback, useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { App, Avatar, Button, Popconfirm, Space, Table, Tag, Typography } from 'antd'
import BarraFiltros from '../../components/dashboard/BarraFiltros'
import usePorPagina from '../../hooks/usePorPagina'
import { adminApi } from '../../api/admin'
import { parseApiError } from '../../api/errors'
import { usuarioDesdeApi } from '../../data/dashboard'
import FormularioUsuario from './FormularioUsuario'

// Gestión de usuarios (Ant Design): lista con filtros, crear, editar y activar/suspender.
// Las cuentas admin no aparecen aquí (el backend no las devuelve).

// Filtros con la barra compartida (BarraFiltros): buscador y facetas de rol y estado, que se
// combinan y se mandan como parámetros de GET /api/admin/users (role, status, search).
const ROLES = [
  { value: 'student', label: 'Estudiantes' },
  { value: 'company', label: 'Empresas' },
]
const ESTADOS_CUENTA = [
  { value: 'active', label: 'Activos' },
  { value: 'suspended', label: 'Suspendidos' },
]
// El buscador consulta al servidor: espera a que se deje de escribir.
const ESPERA_BUSQUEDA = 350


const formatearRegistro = (fecha) =>
  fecha ? new Date(fecha).toLocaleDateString('es-SV', { timeZone: 'UTC' }) : '—'

const siglas = (nombre) =>
  nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()

function UsuariosAdmin() {
  const { recargarResumen } = useOutletContext()
  const { message } = App.useApp()

  const [rol, setRol] = useState('')
  const [estadoCuenta, setEstadoCuenta] = useState('')
  const [texto, setTexto] = useState('')       // lo que se escribe
  const [busqueda, setBusqueda] = useState('') // lo que se manda (tras la espera)
  const [pagina, setPagina] = useState(1)
  // Filas por página según el alto de la pantalla (regla de todas las listas); el servidor pagina.
  const [refTabla, porPagina] = usePorPagina({ selector: 'tbody tr.ant-table-row', reserva: 140, maximo: 50 }) // el backend acepta hasta 50
  const [porPaginaPedido, setPorPaginaPedido] = useState(porPagina)
  if (porPaginaPedido !== porPagina) {
    // Cambió el tamaño (p. ej. al medir la pantalla): se vuelve a la página 1 con el nuevo tamaño.
    setPorPaginaPedido(porPagina)
    setPagina(1)
  }
  const [recarga, setRecarga] = useState(0)           // súbelo para volver a pedir la misma página
  const [resultado, setResultado] = useState({ usuarios: [], total: 0, cargando: true })
  const [ocupadoId, setOcupadoId] = useState(null)
  // Formulario: null = cerrado, { id: null } = crear, { id: 5 } = editar al usuario 5.
  const [formulario, setFormulario] = useState(null)

  // GET /api/admin/users con el filtro, la búsqueda y la página actuales.
  useEffect(() => {
    const control = new AbortController()
    const params = {
      ...(rol ? { role: rol } : {}),
      ...(estadoCuenta ? { status: estadoCuenta } : {}),
      ...(busqueda ? { search: busqueda } : {}),
      page: pagina,
      per_page: porPagina,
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
  }, [rol, estadoCuenta, busqueda, pagina, porPagina, recarga, message])

  // Manda la búsqueda cuando se deja de escribir.
  useEffect(() => {
    const limpio = texto.trim()
    if (limpio === busqueda) return undefined
    const espera = setTimeout(() => {
      setBusqueda(limpio)
      setPagina(1)
      setResultado((r) => ({ ...r, cargando: true }))
    }, ESPERA_BUSQUEDA)
    return () => clearTimeout(espera)
  }, [texto, busqueda])

  const recargar = useCallback(() => {
    setResultado((r) => ({ ...r, cargando: true }))
    setRecarga((n) => n + 1)
    recargarResumen()
  }, [recargarResumen])

  // Cambiar un filtro vuelve a la página 1.
  const cambiar = (poner) => (valor) => {
    poner(valor)
    setPagina(1)
    setResultado((r) => ({ ...r, cargando: true }))
  }

  const facetas = [
    { clave: 'rol', etiqueta: 'Rol', valor: rol, onChange: cambiar(setRol), opciones: ROLES, todas: 'Todos' },
    { clave: 'estado', etiqueta: 'Estado', valor: estadoCuenta, onChange: cambiar(setEstadoCuenta), opciones: ESTADOS_CUENTA, todas: 'Todos' },
  ]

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

      <BarraFiltros
        busqueda={{ valor: texto, onChange: setTexto, placeholder: 'Buscar por nombre, correo o empresa' }}
        facetas={facetas}
        onLimpiar={() => {
          setRol('')
          setEstadoCuenta('')
          setTexto('')
          setPagina(1)
        }}
      />

      <div ref={refTabla}>
      <Table
        rowKey="id"
        columns={columnas}
        dataSource={resultado.usuarios}
        loading={resultado.cargando}
        locale={{ emptyText: 'No hay usuarios que coincidan con los filtros.' }}
        pagination={{
          current: pagina,
          pageSize: porPagina,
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
      </div>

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
