import { Table } from 'antd'
import usePorPagina from '../../hooks/usePorPagina'

// Table de Ant Design con la paginación del tamaño de la pantalla (regla de todas las listas). La
// paginación va abajo y se oculta si todo cabe en una página. Acepta las mismas props que Table.
//   unidad:  [singular, plural] para el total.
//   reserva: px que se dejan para el encabezado de la tabla y la paginación.
function TablaPaginada({ unidad = ['fila', 'filas'], reserva = 140, pagination, ...props }) {
  const [ref, porPagina] = usePorPagina({ selector: 'tbody tr.ant-table-row', reserva })

  return (
    <div ref={ref}>
      <Table
        {...props}
        pagination={{
          pageSize: porPagina,
          hideOnSinglePage: true,
          showSizeChanger: false,
          showTotal: (total) => `${total} ${total === 1 ? unidad[0] : unidad[1]}`,
          ...pagination,
        }}
      />
    </div>
  )
}

export default TablaPaginada
