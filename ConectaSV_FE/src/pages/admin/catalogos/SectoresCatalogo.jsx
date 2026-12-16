import { useState } from 'react'
import { Button, Card, Form, Input } from 'antd'
import TablaPaginada from '../../../components/dashboard/TablaPaginada'
import { adminCatalogApi } from '../../../api/adminCatalogs'
import { AccionesFila, ModalCatalogo } from './comunes'
import { requerido, useListaCatalogo } from './useListaCatalogo'

// Sectores de empresa (los que se eligen al registrar una empresa).

const cargarSectores = () => adminCatalogApi.sectors()

function SectoresCatalogo() {
  const sectores = useListaCatalogo(cargarSectores)
  const [editando, setEditando] = useState(null)

  const columnas = [
    { title: 'Sector', dataIndex: 'name', key: 'nombre' },
    { title: 'Empresas', dataIndex: 'companies_count', key: 'empresas', width: 110, align: 'center' },
    {
      title: '',
      key: 'acciones',
      width: 170,
      render: (_, s) => (
        <AccionesFila
          nombre={s.name}
          enUso={s.companies_count > 0 ? `Lo ${s.companies_count === 1 ? 'usa 1 empresa' : `usan ${s.companies_count} empresas`}: no se podrá eliminar.` : undefined}
          onEditar={() => setEditando(s)}
          eliminar={() => adminCatalogApi.deleteSector(s.id)}
          onEliminado={sectores.recargar}
        />
      ),
    },
  ]

  return (
    <Card
      title="Sectores de empresa"
      extra={<Button type="primary" size="small" onClick={() => setEditando({})}>+ Agregar</Button>}
    >
      <TablaPaginada
        rowKey="id"
        size="middle"
        unidad={['sector', 'sectores']}
        columns={columnas}
        dataSource={sectores.lista}
        loading={sectores.cargando}
        scroll={{ x: 480 }}
      />

      <ModalCatalogo
        titulo="sector"
        registro={editando}
        valoresIniciales={editando}
        guardar={(v, s) => (s?.id ? adminCatalogApi.updateSector(s.id, v) : adminCatalogApi.createSector(v))}
        onCerrar={() => setEditando(null)}
        onGuardado={() => {
          setEditando(null)
          sectores.recargar()
        }}
      >
        <Form.Item name="name" label="Nombre" rules={[requerido('Escribe el nombre del sector.')]}>
          <Input autoFocus maxLength={255} />
        </Form.Item>
      </ModalCatalogo>
    </Card>
  )
}

export default SectoresCatalogo
