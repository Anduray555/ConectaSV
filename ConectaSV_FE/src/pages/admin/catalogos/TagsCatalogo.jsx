import { useState } from 'react'
import { Button, Card, Form, Input, Select, Space, Typography } from 'antd'
import TablaPaginada from '../../../components/dashboard/TablaPaginada'
import { adminCatalogApi } from '../../../api/adminCatalogs'
import { AccionesFila, ModalCatalogo } from './comunes'
import { estudiantes, requerido, useListaCatalogo } from './useListaCatalogo'

// Tags (habilidades) que eligen los estudiantes, agrupados en las categorías existentes.
// Las categorías no se editan aquí: están enlazadas a las áreas de estudio.

const cargarTags = () => adminCatalogApi.tags()

function TagsCatalogo() {
  const categorias = useListaCatalogo(cargarTags)
  const [categoriaId, setCategoriaId] = useState('todas')
  const [busqueda, setBusqueda] = useState('')
  const [editando, setEditando] = useState(null)

  const nombreCategoria = Object.fromEntries(categorias.lista.map((c) => [c.id, c.name]))
  const termino = busqueda.trim().toLowerCase()
  const tags = categorias.lista
    .filter((c) => categoriaId === 'todas' || c.id === categoriaId)
    .flatMap((c) => c.tags)
    .filter((t) => !termino || t.name.toLowerCase().includes(termino))

  const columnas = [
    { title: 'Tag', dataIndex: 'name', key: 'nombre' },
    {
      title: 'Categoría',
      key: 'categoria',
      render: (_, t) => <Typography.Text type="secondary">{nombreCategoria[t.tag_category_id]}</Typography.Text>,
    },
    { title: 'Estudiantes', dataIndex: 'students_count', key: 'estudiantes', width: 110, align: 'center' },
    {
      title: '',
      key: 'acciones',
      width: 170,
      render: (_, t) => (
        <AccionesFila
          nombre={t.name}
          enUso={t.students_count > 0 ? `Lo ${t.students_count === 1 ? 'tiene' : 'tienen'} ${estudiantes(t.students_count)}: no se podrá eliminar.` : undefined}
          onEditar={() => setEditando(t)}
          eliminar={() => adminCatalogApi.deleteTag(t.id)}
          onEliminado={categorias.recargar}
        />
      ),
    },
  ]

  return (
    <Card
      title="Tags de habilidades"
      extra={<Button type="primary" size="small" onClick={() => setEditando({})}>+ Agregar</Button>}
    >
      <Space wrap style={{ marginBottom: 16 }}>
        <Select
          value={categoriaId}
          onChange={setCategoriaId}
          style={{ width: 260 }}
          options={[
            { value: 'todas', label: 'Todas las categorías' },
            ...categorias.lista.map((c) => ({ value: c.id, label: `${c.name} (${c.tags.length})` })),
          ]}
        />
        <Input.Search allowClear placeholder="Buscar tag" onChange={(e) => setBusqueda(e.target.value)} style={{ width: 240 }} />
      </Space>

      <TablaPaginada
        rowKey="id"
        size="middle"
        unidad={['tag', 'tags']}
        columns={columnas}
        dataSource={tags}
        loading={categorias.cargando}
        locale={{ emptyText: 'No hay tags que coincidan.' }}
        scroll={{ x: 560 }}
      />

      <ModalCatalogo
        titulo="tag"
        registro={editando}
        valoresIniciales={editando?.id
          ? { name: editando.name, tag_category_id: editando.tag_category_id }
          : { tag_category_id: categoriaId === 'todas' ? undefined : categoriaId }}
        guardar={(v, t) => (t?.id ? adminCatalogApi.updateTag(t.id, v) : adminCatalogApi.createTag(v))}
        onCerrar={() => setEditando(null)}
        onGuardado={() => {
          setEditando(null)
          categorias.recargar()
        }}
      >
        <Form.Item name="name" label="Nombre" rules={[requerido('Escribe el nombre del tag.')]}>
          <Input autoFocus maxLength={100} placeholder="Por ejemplo: React" />
        </Form.Item>
        <Form.Item name="tag_category_id" label="Categoría" rules={[{ required: true, message: 'Elige la categoría.' }]}>
          <Select placeholder="Elige la categoría" options={categorias.lista.map((c) => ({ value: c.id, label: c.name }))} />
        </Form.Item>
      </ModalCatalogo>
    </Card>
  )
}

export default TagsCatalogo
