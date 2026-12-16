import { useState } from 'react'
import { Button, Form, Input } from 'antd'
import ListaUnificada, { FilaLista } from '../../../components/dashboard/ListaUnificada'
import { adminCatalogApi } from '../../../api/adminCatalogs'
import { AccionesFila, ModalCatalogo } from './comunes'
import { requerido, useListaCatalogo } from './useListaCatalogo'

// Sectores de empresa (los que se eligen al registrar una empresa).

const cargarSectores = () => adminCatalogApi.sectors()

function SectoresCatalogo() {
  const sectores = useListaCatalogo(cargarSectores)
  const [editando, setEditando] = useState(null)

  return (
    <>
      <ListaUnificada
        items={sectores.lista}
        cargando={sectores.cargando}
        unidad={['sector', 'sectores']}
        filtros={<span className="lista-u-titulo">Sectores de empresa</span>}
        acciones={<Button type="primary" onClick={() => setEditando({})}>+ Agregar</Button>}
        fila={(s) => (
          <FilaLista
            onAbrir={() => setEditando(s)}
            titulo={s.name}
            meta={s.companies_count === 1 ? '1 empresa' : `${s.companies_count} empresas`}
            lado={(
              <AccionesFila
                nombre={s.name}
                enUso={s.companies_count > 0 ? `Lo ${s.companies_count === 1 ? 'usa 1 empresa' : `usan ${s.companies_count} empresas`}: no se podrá eliminar.` : undefined}
                onEditar={() => setEditando(s)}
                eliminar={() => adminCatalogApi.deleteSector(s.id)}
                onEliminado={sectores.recargar}
              />
            )}
          />
        )}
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
    </>
  )
}

export default SectoresCatalogo
