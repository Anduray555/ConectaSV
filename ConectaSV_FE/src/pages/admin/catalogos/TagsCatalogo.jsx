import { useState } from 'react'
import { Button, Form, Input, Select } from 'antd'
import ListaUnificada, { FilaLista } from '../../../components/dashboard/ListaUnificada'
import BarraFiltros from '../../../components/dashboard/BarraFiltros'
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

  return (
    <>
      <ListaUnificada
        items={tags}
        clave={`${categoriaId}|${termino}`}
        cargando={categorias.cargando}
        unidad={['tag', 'tags']}
        filtros={(
          <BarraFiltros
            busqueda={{ valor: busqueda, onChange: setBusqueda, placeholder: 'Buscar tag' }}
            facetas={[{
              clave: 'categoria', etiqueta: 'Categoría', valor: categoriaId === 'todas' ? '' : categoriaId, ancho: 280,
              onChange: (v) => setCategoriaId(v === '' ? 'todas' : v),
              opciones: categorias.lista.map((c) => ({ value: c.id, label: c.name, conteo: c.tags.length })),
            }]}
          />
        )}
        acciones={<Button type="primary" onClick={() => setEditando({})}>+ Agregar</Button>}
        vacio={<p className="admin-nota">No hay tags que coincidan.</p>}
        fila={(t) => (
          <FilaLista
            onAbrir={() => setEditando(t)}
            titulo={t.name}
            meta={`${nombreCategoria[t.tag_category_id]} · ${estudiantes(t.students_count)}`}
            lado={(
              <AccionesFila
                nombre={t.name}
                enUso={t.students_count > 0 ? `Lo ${t.students_count === 1 ? 'tiene' : 'tienen'} ${estudiantes(t.students_count)}: no se podrá eliminar.` : undefined}
                onEditar={() => setEditando(t)}
                eliminar={() => adminCatalogApi.deleteTag(t.id)}
                onEliminado={categorias.recargar}
              />
            )}
          />
        )}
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
    </>
  )
}

export default TagsCatalogo
