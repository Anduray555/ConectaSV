import { Pagination } from 'antd'

// Paginación de abajo de las listas (la de usePaginacion). Se oculta si todo cabe en una página.
//   unidad: [singular, plural] para el total, p. ej. ['candidato', 'candidatos'].
function Paginacion({ paginacion: p, unidad = ['resultado', 'resultados'] }) {
  return (
    <Pagination
      className="paginacion"
      align="end"
      current={p.pagina}
      pageSize={p.porPagina}
      total={p.total}
      onChange={p.setPagina}
      hideOnSinglePage
      showSizeChanger={false}
      showTotal={(total) => `${total} ${total === 1 ? unidad[0] : unidad[1]}`}
    />
  )
}

export default Paginacion
