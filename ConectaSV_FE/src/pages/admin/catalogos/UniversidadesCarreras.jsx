import { useCallback, useEffect, useState } from 'react'
import { Button, Col, Empty, Form, Input, Row, Select, Tag } from 'antd'
import ListaUnificada, { FilaLista } from '../../../components/dashboard/ListaUnificada'
import { adminCatalogApi } from '../../../api/adminCatalogs'
import { AccionesFila, ModalCatalogo } from './comunes'
import { estudiantes, requerido, useListaCatalogo } from './useListaCatalogo'

// Cascada universidad -> carrera: a la izquierda las universidades; al elegir una, a la
// derecha aparecen sus carreras. Borrar una universidad borra sus carreras (solo si no
// tiene estudiantes).

const cargarUniversidades = () => adminCatalogApi.universities()

function UniversidadesCarreras() {
  const universidades = useListaCatalogo(cargarUniversidades)
  const [clicId, setElegidaId] = useState(null)
  const [editandoUniversidad, setEditandoUniversidad] = useState(null)
  const [editandoCarrera, setEditandoCarrera] = useState(null)
  const [areas, setAreas] = useState([])

  // Si la universidad elegida se borra, deja de estar en la lista y queda sin elegir.
  const elegida = universidades.lista.find((u) => u.id === clicId) ?? null
  const elegidaId = elegida?.id ?? null

  // Las carreras dependen de la universidad elegida.
  const cargarCarreras = useCallback(() => (elegidaId ? adminCatalogApi.careers(elegidaId) : null), [elegidaId])
  const carreras = useListaCatalogo(cargarCarreras)

  useEffect(() => {
    adminCatalogApi.studyAreas().then(setAreas).catch(() => setAreas([]))
  }, [])

  // Al cambiar carreras cambian los contadores de la universidad.
  const recargarTodo = () => {
    carreras.recargar()
    universidades.recargar()
  }

  return (
    <Row gutter={[16, 16]}>
      {/* Clic en una universidad: se ven sus carreras a la derecha (es su detalle). */}
      <Col xs={24} xl={11}>
        <ListaUnificada
          items={universidades.lista}
          cargando={universidades.cargando}
          unidad={['universidad', 'universidades']}
          filtros={<span className="lista-u-titulo">Universidades</span>}
          acciones={<Button type="primary" onClick={() => setEditandoUniversidad({})}>+ Agregar</Button>}
          fila={(u) => (
            <FilaLista
              className={u.id === elegidaId ? 'fila-lista-elegida' : ''}
              onAbrir={() => setElegidaId(u.id)}
              etiqueta={`Ver carreras de ${u.short_name}`}
              titulo={`${u.short_name} · ${u.name}`}
              meta={`${u.careers_count} ${u.careers_count === 1 ? 'carrera' : 'carreras'} · ${estudiantes(u.students_count)}`}
              lado={(
                <AccionesFila
                  nombre={u.short_name}
                  enUso={u.students_count > 0 ? `Tiene ${estudiantes(u.students_count)}: no se podrá eliminar.` : (u.careers_count ? `También se eliminará${u.careers_count === 1 ? ' su carrera' : `n sus ${u.careers_count} carreras`}.` : undefined)}
                  onEditar={() => setEditandoUniversidad(u)}
                  eliminar={() => adminCatalogApi.deleteUniversity(u.id)}
                  onEliminado={universidades.recargar}
                />
              )}
            />
          )}
        />
      </Col>

      <Col xs={24} xl={13}>
        {elegida ? (
          <ListaUnificada
            key={elegidaId}
            items={carreras.lista}
            cargando={carreras.cargando}
            unidad={['carrera', 'carreras']}
            filtros={<span className="lista-u-titulo">Carreras de {elegida.short_name}</span>}
            acciones={<Button type="primary" onClick={() => setEditandoCarrera({})}>+ Agregar carrera</Button>}
            vacio={<p className="admin-nota">Esta universidad todavía no tiene carreras.</p>}
            fila={(c) => (
              <FilaLista
                onAbrir={() => setEditandoCarrera(c)}
                titulo={c.name}
                meta={estudiantes(c.students_count)}
                lado={(
                  <>
                    {c.study_area ? <Tag>{c.study_area.name}</Tag> : <Tag color="default">Sin área</Tag>}
                    <AccionesFila
                      nombre={c.name}
                      enUso={c.students_count > 0 ? `Tiene ${estudiantes(c.students_count)}: no se podrá eliminar.` : undefined}
                      onEditar={() => setEditandoCarrera(c)}
                      eliminar={() => adminCatalogApi.deleteCareer(c.id)}
                      onEliminado={recargarTodo}
                    />
                  </>
                )}
              />
            )}
          />
        ) : (
          <div className="lista-u lista-u-vacio">
            <Empty description="Elige una universidad para ver y editar sus carreras." />
          </div>
        )}
      </Col>

      <ModalCatalogo
        titulo="universidad"
        registro={editandoUniversidad}
        valoresIniciales={editandoUniversidad}
        guardar={(v, u) => (u?.id ? adminCatalogApi.updateUniversity(u.id, v) : adminCatalogApi.createUniversity(v))}
        onCerrar={() => setEditandoUniversidad(null)}
        onGuardado={() => {
          setEditandoUniversidad(null)
          universidades.recargar()
        }}
      >
        <Form.Item name="name" label="Nombre" rules={[requerido('Escribe el nombre.')]}>
          <Input autoFocus maxLength={255} placeholder="Universidad de El Salvador" />
        </Form.Item>
        <Form.Item name="short_name" label="Siglas" rules={[requerido('Escribe las siglas.')]} normalize={(v) => v?.toUpperCase()}>
          <Input maxLength={10} placeholder="UES" />
        </Form.Item>
      </ModalCatalogo>

      <ModalCatalogo
        titulo={`carrera${elegida ? ` (${elegida.short_name})` : ''}`}
        registro={editandoCarrera}
        valoresIniciales={editandoCarrera?.id ? { name: editandoCarrera.name, study_area_id: editandoCarrera.study_area?.id ?? null } : {}}
        guardar={(v, c) => (c?.id ? adminCatalogApi.updateCareer(c.id, v) : adminCatalogApi.createCareer(elegidaId, v))}
        onCerrar={() => setEditandoCarrera(null)}
        onGuardado={() => {
          setEditandoCarrera(null)
          recargarTodo()
        }}
      >
        <Form.Item name="name" label="Nombre de la carrera" rules={[requerido('Escribe el nombre de la carrera.')]}>
          <Input autoFocus maxLength={255} />
        </Form.Item>
        <Form.Item
          name="study_area_id"
          label="Área de estudio"
          extra="Sirve para sugerirle al estudiante los tags de su área."
        >
          <Select allowClear placeholder="Sin área" options={areas.map((a) => ({ value: a.id, label: a.name }))} />
        </Form.Item>
      </ModalCatalogo>
    </Row>
  )
}

export default UniversidadesCarreras
