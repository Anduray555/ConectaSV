import { Fragment } from 'react'
import { Pagination, Skeleton } from 'antd'
import usePaginacion from '../../hooks/usePaginacion'
import usePorPagina from '../../hooks/usePorPagina'

// Lista de todas las pantallas (diseño "mis_postulaciones_lista_unificada" del 2026-12-15): filtros,
// filas y paginación en una sola superficie. Cada fila tiene el mismo alto (FilaLista) y se abre con
// un clic para ver su detalle.
//
// La cantidad por página se calcula con el alto de la pantalla (usePorPagina) y es la misma en todas
// las páginas; la última conserva el alto del contenedor aunque tenga menos filas, para que nada
// salte al cambiar de página (pedido del 2026-12-15).
//
//   items:    lista ya filtrada.          clave:  cambia con los filtros (vuelve a la página 1).
//   filtros:  <BarraFiltros/> (opcional). acciones: botones a la derecha de la barra.
//   fila:     (item) => <FilaLista/>.      unidad: [singular, plural] para los totales.
//   cargando: muestra filas de esqueleto. vacio:  lo que se ve si no hay elementos.
//   getKey:   clave de cada elemento (por defecto item.id).
//   grupo:    (item) => título del grupo (opcional). Los items ya vienen ordenados por grupo; cada
//             uno lleva un encabezado con su total, que se repite si el grupo sigue en otra página.
//   servidor: cuando pagina el backend (Usuarios del admin): { ref, porPagina, pagina, total, onCambiar }
//             con ref y porPagina de usePorPagina({ selector: '.fila-lista', reserva: 80 }), e
//             `items` ya es la página actual.
const ALTO_GRUPO = 33 // igual que .lista-u-grupo en dashboard.css

function ListaUnificada({
  items, clave = '', filtros, acciones, fila, unidad = ['resultado', 'resultados'], cargando = false,
  vacio, getKey = (item) => item.id, className = '', servidor, grupo,
}) {
  // Total por grupo: { 'Próximas': 2, ... }. Sus encabezados también ocupan alto.
  const grupos = grupo ? items.reduce((c, item) => ({ ...c, [grupo(item)]: (c[grupo(item)] ?? 0) + 1 }), {}) : {}
  const altoGrupos = Object.keys(grupos).length * ALTO_GRUPO
  const [refPropio, porPaginaPropio] = usePorPagina({ selector: '.fila-lista', reserva: 80 + altoGrupos })
  const local = usePaginacion(items, porPaginaPropio, clave)
  const ref = servidor?.ref ?? refPropio
  const porPagina = servidor?.porPagina ?? porPaginaPropio
  const paginacion = servidor
    ? { pagina: servidor.pagina, total: servidor.total, visibles: items, setPagina: servidor.onCambiar }
    : local
  const varias = paginacion.total > porPagina
  const desde = (paginacion.pagina - 1) * porPagina
  // Al recargar con elementos ya dibujados (cambio de página en el servidor) se dejan a la vista,
  // atenuados, en vez de cambiarlos por el esqueleto: así el contenedor no cambia de alto.
  const esqueleto = cargando && items.length === 0
  const plural = (n) => `${n} ${n === 1 ? unidad[0] : unidad[1]}`

  return (
    <section className={`lista-u${cargando && !esqueleto ? ' lista-u-recargando' : ''} ${className}`} aria-busy={cargando}>
      {(filtros || acciones) && (
        <div className="lista-u-barra">
          <div className="lista-u-filtros">{filtros}</div>
          <div className="lista-u-lado">
            {!esqueleto && paginacion.total > 0 && (
              <span className="lista-u-conteo">
                {varias ? `Mostrando ${desde + 1}–${desde + paginacion.visibles.length} de ${paginacion.total}` : plural(paginacion.total)}
              </span>
            )}
            {acciones}
          </div>
        </div>
      )}

      {/* --filas fija el alto mínimo (filas por página × alto de fila) cuando hay varias páginas. */}
      <div ref={ref} className="lista-u-filas" style={varias ? { '--filas': porPagina, '--alto-grupos': `${altoGrupos}px` } : undefined} role="list">
        {esqueleto
          ? Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="fila-lista fila-lista-cargando"><Skeleton avatar={{ shape: 'square' }} active paragraph={false} /></div>
          ))
          : paginacion.visibles.map((item, i) => {
            const titulo = grupo?.(item)
            const abreGrupo = grupo && (i === 0 || titulo !== grupo(paginacion.visibles[i - 1]))
            return (
              <Fragment key={getKey(item)}>
                {abreGrupo && <div role="listitem" className="lista-u-grupo">{titulo} ({grupos[titulo]})</div>}
                <div role="listitem">{fila(item)}</div>
              </Fragment>
            )
          })}
        {!cargando && items.length === 0 && vacio && <div className="lista-u-vacio">{vacio}</div>}
      </div>

      {!esqueleto && paginacion.total > 0 && (
        <footer className="lista-u-pie">
          <span>{plural(paginacion.total)}</span>
          {varias && (
            <Pagination
              size="small"
              current={paginacion.pagina}
              pageSize={porPagina}
              total={paginacion.total}
              onChange={paginacion.setPagina}
              showSizeChanger={false}
            />
          )}
        </footer>
      )}
    </section>
  )
}

// Una fila de la lista. Toda la fila abre el detalle (onAbrir); los botones de `lado` no, para que
// "Retirarme" o "Editar" no abran también el modal.
//   avatar: <Avatar/> o siglas.  titulo, meta: texto de una línea cada uno (se recortan con …).
//   lado:   insignias de estado y botones.  etiqueta: texto para lectores de pantalla.
export function FilaLista({ avatar, titulo, meta, lado, onAbrir, etiqueta, className = '' }) {
  function teclado(e) {
    if (e.target !== e.currentTarget) return
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onAbrir()
    }
  }

  return (
    <article
      className={`fila-lista${onAbrir ? ' fila-lista-abrible' : ''} ${className}`}
      onClick={onAbrir}
      onKeyDown={onAbrir ? teclado : undefined}
      role={onAbrir ? 'button' : undefined}
      tabIndex={onAbrir ? 0 : undefined}
      aria-label={onAbrir ? etiqueta ?? `Ver detalle: ${typeof titulo === 'string' ? titulo : ''}` : undefined}
    >
      {avatar && <span className="fila-lista-avatar">{avatar}</span>}
      <div className="fila-lista-textos">
        <h3>{titulo}</h3>
        {meta && <p>{meta}</p>}
      </div>
      {lado && (
        // Los clics (y las teclas) en los botones no deben llegar a la fila. Vale también para los
        // Popconfirm, que React propaga por su árbol aunque se dibujen fuera.
        <div className="fila-lista-lado" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
          {lado}
        </div>
      )}
    </article>
  )
}

export default ListaUnificada
