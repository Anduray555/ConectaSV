import { useState } from 'react'
import { Alert, App, Badge, Button, Card, Checkbox, Empty, Form, Input, Popconfirm, Select, Space, Table, Tag, Tooltip, Typography } from 'antd'
import { parseApiError } from '../../api/errors'
import { ajustarPermisos } from '../../utils/permisos'
import Paginacion from '../dashboard/Paginacion'
import usePaginacion from '../../hooks/usePaginacion'
import usePorPagina from '../../hooks/usePorPagina'

// Gestión de roles de una empresa en dos columnas (sin modales): a la izquierda la lista de
// roles con buscador; a la derecha el rol elegido, editable en el lugar, con su matriz de
// permisos (una fila por pantalla) y la barra de Guardar / Descartar.
// Lo usan "Equipo" (empresa) y el detalle de empresa del admin.
//
// Props:
//   roles: [{ id, name, description, permissions, members_count, editable }]
//   catalogo: [{ screen, description, permissions: [{ key, label }] }] (viene del backend)
//   miembrosPorRol: { owner: [nombres], none: [nombres], [rolId]: [nombres] }
//   puedeGestionar: si puede crear, editar, duplicar y borrar roles
//   permitidos: permisos que puede dar quien edita (undefined = todos: owner o admin)
//   api: { crear(data), actualizar(id, data), eliminar(id) } -> promesas
//   onCambio(): recarga roles y miembros después de guardar o borrar (devuelve promesa)
//
// Propietario y Miembro son fijos: aparecen en la lista para ver qué pueden hacer, pero no se editan.

const PROPIETARIO = 'owner'
const MIEMBRO = 'none'
const NUEVO = 'nuevo'

const FIJOS = {
  [PROPIETARIO]: {
    name: 'Propietario',
    description: 'Quien registró la empresa. Tiene acceso completo y no se puede quitar.',
    aviso: 'El Propietario es un rol fijo: tiene todos los permisos para que la empresa nunca se quede sin quien la administre.',
  },
  [MIEMBRO]: {
    name: 'Miembro',
    description: 'Quien todavía no tiene un rol asignado.',
    aviso: 'Miembro es un rol fijo para quien aún no tiene rol: solo ve el Dashboard y el perfil de la empresa. Asígnale un rol en la pestaña Miembros.',
  },
}

const todosLosPermisos = (catalogo) => catalogo.flatMap((g) => g.permissions.map((p) => p.key))
const mismosPermisos = (a, b) => a.length === b.length && a.every((p) => b.includes(p))

export default function GestorRoles({ roles, catalogo, miembrosPorRol, puedeGestionar, permitidos, api, onCambio }) {
  const { message, modal } = App.useApp()
  const [seleccion, setSeleccion] = useState(null) // null = el primero disponible
  const [borrador, setBorrador] = useState(null) // datos iniciales de un rol nuevo (o duplicado)
  const [busqueda, setBusqueda] = useState('')
  const [sucio, setSucio] = useState(false)
  const [reinicio, setReinicio] = useState(0) // cambia para volver a cargar el detalle desde lo guardado
  const [refLista, porPagina] = usePorPagina({ selector: '.roles-item', reserva: 90 })

  const puedeDar = (permiso) => !permitidos || permitidos.includes(permiso)

  // Si el rol elegido ya no existe (se borró), se vuelve al primero.
  const existe = (id) => id === PROPIETARIO || id === MIEMBRO || (id === NUEVO && borrador) || roles.some((r) => r.id === id)
  const actual = seleccion !== null && existe(seleccion) ? seleccion : roles[0]?.id ?? PROPIETARIO

  // Cambiar de rol con cambios sin guardar pide confirmación.
  function elegir(id, alElegir) {
    const cambiar = () => {
      setSeleccion(id)
      setSucio(false)
      setReinicio((n) => n + 1)
      alElegir?.()
    }
    if (!sucio || id === actual) return cambiar()
    modal.confirm({
      title: '¿Descartar los cambios?',
      content: 'El rol que estás editando tiene cambios sin guardar.',
      okText: 'Descartar',
      okButtonProps: { danger: true },
      cancelText: 'Seguir editando',
      onOk: cambiar,
    })
  }

  const nuevoRol = (datos) => elegir(NUEVO, () => setBorrador(datos))

  function duplicar(origen) {
    nuevoRol({
      name: `${origen.name} (copia)`.slice(0, 60),
      description: origen.description ?? '',
      permissions: origen.permissions.filter(puedeDar),
    })
  }

  async function guardar(datos) {
    if (actual === NUEVO) {
      const creado = await api.crear(datos)
      await onCambio()
      message.success(`Rol "${creado.name}" creado.`)
      setBorrador(null)
      setSeleccion(creado.id)
    } else {
      await api.actualizar(actual, datos)
      await onCambio()
      message.success('Cambios guardados.')
    }
    setSucio(false)
    setReinicio((n) => n + 1)
  }

  async function eliminar(rol) {
    try {
      await api.eliminar(rol.id)
      await onCambio()
      message.success(`Rol "${rol.name}" eliminado.`)
      setSeleccion(null)
      setSucio(false)
    } catch (err) {
      message.error(parseApiError(err).message)
    }
  }

  // Elementos de la lista: los fijos primero, luego los propios y, si hay, el nuevo sin guardar.
  const elementos = [
    { id: PROPIETARIO, name: FIJOS[PROPIETARIO].name, description: FIJOS[PROPIETARIO].description, fijo: true, miembros: miembrosPorRol?.owner?.length ?? 1 },
    { id: MIEMBRO, name: FIJOS[MIEMBRO].name, description: FIJOS[MIEMBRO].description, fijo: true, miembros: miembrosPorRol?.none?.length ?? 0 },
    ...roles.map((r) => ({ ...r, miembros: r.members_count })),
    ...(actual === NUEVO ? [{ id: NUEVO, name: 'Nuevo rol', description: 'Sin guardar', nuevo: true }] : []),
  ]
  const termino = busqueda.trim().toLowerCase()
  const visibles = termino ? elementos.filter((e) => e.id === actual || e.name.toLowerCase().includes(termino)) : elementos

  // Datos del detalle según lo elegido.
  const rol = roles.find((r) => r.id === actual)
  let detalle
  if (actual === PROPIETARIO || actual === MIEMBRO) {
    detalle = {
      tipo: 'fijo',
      base: { name: FIJOS[actual].name, description: FIJOS[actual].description, permissions: actual === PROPIETARIO ? todosLosPermisos(catalogo) : [] },
      aviso: FIJOS[actual].aviso,
      miembros: miembrosPorRol?.[actual],
    }
  } else if (actual === NUEVO) {
    detalle = { tipo: 'nuevo', base: borrador }
  } else if (rol) {
    detalle = { tipo: 'rol', base: rol, rol, miembros: miembrosPorRol?.[rol.id] }
  }

  // Plantillas para empezar un rol nuevo (solo con permisos que quien edita puede dar).
  const plantillas = [
    { value: 'blanco', label: 'En blanco (sin permisos)', permisos: [] },
    { value: 'ver', label: 'Solo ver (sin hacer cambios)', permisos: todosLosPermisos(catalogo).filter((k) => k.endsWith('.view')) },
    ...roles.map((r) => ({ value: `rol-${r.id}`, label: `Igual que "${r.name}"`, permisos: r.permissions })),
  ].map((p) => ({ ...p, permisos: p.permisos.filter(puedeDar) }))

  // Paginación del tamaño de la pantalla (regla de todas las listas).
  const paginacion = usePaginacion(visibles, porPagina, busqueda)

  return (
    <div className="roles-gestor">
      <Card className="roles-lista" size="small">
        <div className="roles-lista-cabecera">
          <Space size={8}>
            <Typography.Title level={5} style={{ margin: 0 }}>Roles</Typography.Title>
            <Badge count={roles.length + 2} color="#e5eeff" style={{ color: '#434655' }} showZero />
          </Space>
          {puedeGestionar && (
            <Button type="primary" onClick={() => nuevoRol({ name: '', description: '', permissions: [] })}>+ Crear rol</Button>
          )}
        </div>

        <Input.Search allowClear placeholder="Buscar rol por nombre" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />

        <div ref={refLista} className="roles-items" role="listbox" aria-label="Roles de la empresa">
          {paginacion.visibles.map((e) => (
            <button
              key={e.id}
              type="button"
              role="option"
              aria-selected={e.id === actual}
              className={`roles-item${e.id === actual ? ' roles-item-activo' : ''}`}
              onClick={() => elegir(e.id)}
            >
              <span className="roles-item-titulo">
                <strong>{e.name}</strong>
                {e.fijo && <Tag color="purple" variant="filled">Fijo</Tag>}
                {e.nuevo && <Tag color="gold" variant="filled">Sin guardar</Tag>}
                {!e.nuevo && <small>{e.miembros === 1 ? '1 miembro' : `${e.miembros} miembros`}</small>}
              </span>
              <span className="roles-item-descripcion">{e.description || 'Sin descripción'}</span>
            </button>
          ))}
          {visibles.length === 0 && (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No se encontraron roles. Prueba con otro nombre." />
          )}
        </div>
        <Paginacion paginacion={paginacion} unidad={['rol', 'roles']} />
      </Card>

      {detalle && (
        <DetalleRol
          key={`${actual}-${reinicio}`}
          {...detalle}
          catalogo={catalogo}
          puedeDar={puedeDar}
          soloLectura={detalle.tipo === 'fijo' || !puedeGestionar || (detalle.rol && !detalle.rol.editable)}
          puedeGestionar={puedeGestionar}
          plantillas={plantillas}
          onSucio={setSucio}
          onGuardar={guardar}
          onDescartar={() => {
            if (actual === NUEVO) {
              setBorrador(null)
              setSeleccion(null)
            }
            setSucio(false)
            setReinicio((n) => n + 1)
          }}
          onDuplicar={() => duplicar(detalle.base)}
          onEliminar={() => eliminar(detalle.rol)}
        />
      )}
    </div>
  )
}

// Detalle editable de un rol. Se vuelve a montar (key) al cambiar de rol, al guardar y al
// descartar, así siempre arranca con lo guardado.
function DetalleRol({ tipo, base, rol, aviso, miembros, catalogo, puedeDar, soloLectura, puedeGestionar, plantillas, onSucio, onGuardar, onDescartar, onDuplicar, onEliminar }) {
  const { message } = App.useApp()
  const [form] = Form.useForm()
  const [permisos, setPermisos] = useState(base.permissions)
  const [textosCambiados, setTextosCambiados] = useState(false)
  const [errorPermisos, setErrorPermisos] = useState(null)
  const [guardando, setGuardando] = useState(false)

  const esNuevo = tipo === 'nuevo'
  const sucio = esNuevo || textosCambiados || !mismosPermisos(permisos, base.permissions)
  const total = todosLosPermisos(catalogo).length

  function cambiarPermisos(nuevos) {
    const ajustados = ajustarPermisos(permisos, nuevos)
    setPermisos(ajustados)
    setErrorPermisos(null)
    onSucio(true)
  }

  // "Todo" de una pantalla: marca o desmarca los permisos de esa fila que se pueden dar.
  function alternarGrupo(grupo, marcar) {
    const claves = grupo.permissions.map((p) => p.key).filter(puedeDar)
    cambiarPermisos(marcar ? [...new Set([...permisos, ...claves])] : permisos.filter((p) => !claves.includes(p)))
  }

  async function guardar(valores) {
    if (permisos.length === 0) {
      setErrorPermisos('Marca al menos un permiso.')
      return
    }
    setGuardando(true)
    try {
      await onGuardar({ name: valores.name, description: valores.description ?? '', permissions: permisos })
    } catch (err) {
      const { message: texto, fieldErrors } = parseApiError(err)
      const campos = ['name', 'description'].filter((c) => fieldErrors[c]).map((c) => ({ name: c, errors: [fieldErrors[c]] }))
      const dePermisos = Object.entries(fieldErrors).find(([c]) => c.startsWith('permissions'))
      if (campos.length) form.setFields(campos)
      if (dePermisos) setErrorPermisos(dePermisos[1])
      if (!campos.length && !dePermisos) message.error(texto)
    } finally {
      setGuardando(false)
    }
  }

  const columnas = [
    {
      title: 'Pantalla',
      key: 'pantalla',
      width: '24%',
      render: (_, g) => (
        <div className="roles-pantalla">
          <strong>{g.screen}</strong>
          <small>{g.description}</small>
        </div>
      ),
    },
    {
      title: 'Permisos',
      key: 'permisos',
      render: (_, g) => (
        <div className="roles-permisos">
          {g.permissions.map((p) => (
            <Checkbox
              key={p.key}
              checked={permisos.includes(p.key)}
              disabled={soloLectura || !puedeDar(p.key)}
              onChange={(e) => cambiarPermisos(e.target.checked ? [...permisos, p.key] : permisos.filter((x) => x !== p.key))}
            >
              {p.label}
            </Checkbox>
          ))}
        </div>
      ),
    },
    {
      title: 'Todo',
      key: 'todo',
      width: 72,
      align: 'center',
      render: (_, g) => {
        const claves = g.permissions.map((p) => p.key)
        const marcados = claves.filter((k) => permisos.includes(k)).length
        const ninguno = claves.filter(puedeDar).length === 0
        return (
          <Checkbox
            aria-label={`Todos los permisos de ${g.screen}`}
            checked={marcados === claves.length}
            indeterminate={marcados > 0 && marcados < claves.length}
            disabled={soloLectura || ninguno}
            onChange={(e) => alternarGrupo(g, e.target.checked)}
          />
        )
      },
    },
  ]

  let estado = sucio ? 'Cambios sin guardar' : 'Sin cambios pendientes'
  if (tipo === 'fijo') estado = 'Rol fijo: no se puede editar'
  else if (!puedeGestionar) estado = 'Tu rol no puede editar roles'
  else if (soloLectura) estado = 'No puedes editar este rol: tiene permisos que tu rol no tiene'

  const enUso = rol?.members_count > 0

  return (
    <Card className="roles-detalle" styles={{ body: { padding: 0 } }}>
      <Form
        form={form}
        layout="vertical"
        initialValues={{ name: base.name, description: base.description ?? '' }}
        onValuesChange={() => {
          setTextosCambiados(true)
          onSucio(true)
        }}
        onFinish={guardar}
        disabled={soloLectura}
      >
        <div className="roles-detalle-cabecera">
          <div className="roles-detalle-titulo">
            <Space wrap size={8}>
              <Typography.Title level={4} style={{ margin: 0 }}>
                <Form.Item noStyle shouldUpdate={(a, b) => a.name !== b.name}>
                  {() => form.getFieldValue('name') || (esNuevo ? 'Nuevo rol' : 'Sin nombre')}
                </Form.Item>
              </Typography.Title>
              {/* disabled={false}: que las etiquetas no se vean apagadas en modo lectura. */}
              {tipo === 'fijo' && <Tag color="purple" disabled={false}>Rol fijo</Tag>}
              {!esNuevo && (
                <Tag color="green" disabled={false}>{(miembros?.length ?? rol?.members_count ?? 0) === 1 ? '1 miembro asignado' : `${miembros?.length ?? rol?.members_count ?? 0} miembros asignados`}</Tag>
              )}
              {/* En la misma línea que el título para que el detalle quepa sin desplazarse. */}
              <Typography.Text type="secondary">
                {miembros?.length ? `Lo tienen: ${miembros.join(', ')}.` : esNuevo ? 'Ponle un nombre y marca lo que podrá hacer en cada pantalla.' : 'Nadie tiene este rol todavía.'}
              </Typography.Text>
            </Space>
          </div>

          {/* disabled={false}: el Form deshabilita sus botones en modo lectura, pero Duplicar
              sirve también para roles que no se pueden editar (fijos o "superiores"). */}
          {puedeGestionar && !esNuevo && (
            <Space>
              {tipo !== 'fijo' || base.permissions.length > 0 ? (
                <Button disabled={false} onClick={onDuplicar}>Duplicar</Button>
              ) : null}
              {tipo === 'rol' && !soloLectura && (
                enUso ? (
                  <Tooltip title="Asígnales otro rol a sus miembros antes de eliminarlo.">
                    <Button danger disabled>Eliminar</Button>
                  </Tooltip>
                ) : (
                  <Popconfirm
                    title={`¿Eliminar el rol "${base.name}"?`}
                    description="Las invitaciones pendientes con este rol entrarán como Miembro."
                    okText="Eliminar"
                    okButtonProps={{ danger: true }}
                    cancelText="Cancelar"
                    onConfirm={onEliminar}
                  >
                    <Button danger disabled={false}>Eliminar</Button>
                  </Popconfirm>
                )
              )}
            </Space>
          )}
        </div>

        <div className="roles-detalle-cuerpo">
          {aviso && <Alert type="warning" showIcon title={aviso} />}

          <div className="roles-campos">
            <Form.Item name="name" label="Nombre del rol" rules={[{ required: true, whitespace: true, message: 'Escribe el nombre del rol.' }]}>
              <Input autoFocus={esNuevo} maxLength={60} placeholder="Ej. Reclutador Jr." />
            </Form.Item>
            <Form.Item name="description" label="Descripción breve (opcional)">
              <Input maxLength={160} placeholder="Qué responsabilidades cubre este rol" />
            </Form.Item>
          </div>

          {esNuevo && (
            <Form.Item label="Partir de">
              <Select
                placeholder={base.permissions.length ? 'Con los permisos del rol duplicado' : 'Elige una plantilla (opcional)'}
                options={plantillas.map((p) => ({ value: p.value, label: p.label }))}
                onChange={(valor) => {
                  const plantilla = plantillas.find((p) => p.value === valor)
                  setPermisos(ajustarPermisos([], plantilla.permisos))
                  setErrorPermisos(null)
                  onSucio(true)
                }}
              />
            </Form.Item>
          )}

          <div className="roles-matriz-cabecera">
            {/* Que todos ven el Dashboard y el perfil ya lo dice el rol fijo Miembro; aquí va como ayuda al pasar el cursor. */}
            <Tooltip title="Todos los miembros ven el Dashboard y el perfil de la empresa, sin importar su rol.">
              <Typography.Title level={5} style={{ margin: 0 }}>Permisos por pantalla</Typography.Title>
            </Tooltip>
            <Typography.Text strong style={{ color: '#003cba' }}>{permisos.length} de {total} permisos activos</Typography.Text>
          </div>

          {errorPermisos && <Alert type="error" showIcon title={errorPermisos} />}

          {/* El scroll va aquí y no en la página (pedido del 2026-12-27): nombre, encabezado y Guardar
              quedan siempre a la vista. Ver .roles-matriz en dashboard.css. */}
          <div className="roles-matriz">
            <Table rowKey="screen" columns={columnas} dataSource={catalogo} pagination={false} size="small" bordered scroll={{ x: 400 }} />
          </div>

          {!soloLectura && todosLosPermisos(catalogo).some((p) => !puedeDar(p)) && (
            <Typography.Text type="secondary">Las casillas deshabilitadas son permisos que tu propio rol no tiene: no se pueden dar.</Typography.Text>
          )}
        </div>

        <div className="roles-detalle-pie">
          <Space size={8}>
            {sucio && !soloLectura && <Badge status="warning" />}
            <Typography.Text type="secondary">{estado}</Typography.Text>
          </Space>
          {!soloLectura && (
            <Space>
              <Button disabled={!sucio || guardando} onClick={onDescartar}>{esNuevo ? 'Cancelar' : 'Descartar'}</Button>
              <Button type="primary" htmlType="submit" loading={guardando} disabled={!sucio}>{esNuevo ? 'Crear rol' : 'Guardar cambios'}</Button>
            </Space>
          )}
        </div>
      </Form>
    </Card>
  )
}
