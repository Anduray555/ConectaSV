import { Button, Checkbox, Input, Popover, Radio, Tag } from 'antd'

// Barra de filtros de los tres dashboards (inspirada en la "opción 2" que eligió el usuario el
// 2026-12-15; primero en empresa, luego en estudiante y admin): buscador + un botón por faceta que abre su lista, y debajo una fila "Filtros activos"
// con cada criterio aplicado para quitarlo con ✕, más "Limpiar todo".
//
// Faceta: { clave, etiqueta, multiple, valor, onChange, opciones: [{ value, label, conteo? }],
//           ancho? (mínimo del popover) }
//   - multiple: valor es un arreglo ([] = sin filtro); se marcan varias opciones.
//   - de una:   valor es un string ('' = sin filtro).

function etiquetaBoton(f) {
  if (f.multiple) return f.valor.length ? `${f.etiqueta} (${f.valor.length})` : f.etiqueta
  const elegida = f.opciones.find((o) => o.value === f.valor)
  return elegida ? `${f.etiqueta}: ${elegida.corto ?? elegida.label}` : f.etiqueta
}

// Texto de la faceta en la fila de filtros activos: "UCA / UES".
function etiquetaActiva(f) {
  const nombres = f.opciones
    .filter((o) => (f.multiple ? f.valor.includes(o.value) : o.value === f.valor))
    .map((o) => o.corto ?? o.label)
  return `${f.etiqueta}: ${nombres.join(' / ')}`
}

const conConteo = (o) => (
  <span className="filtro-opcion">
    <span>{o.label}</span>
    {o.conteo !== undefined && <small>{o.conteo}</small>}
  </span>
)

function ListaFaceta({ faceta: f }) {
  if (f.multiple) {
    return (
      <div className="filtro-popover" style={{ minWidth: f.ancho ?? 220 }}>
        <Checkbox.Group value={f.valor} onChange={f.onChange}>
          {f.opciones.map((o) => <Checkbox key={o.value} value={o.value}>{conConteo(o)}</Checkbox>)}
        </Checkbox.Group>
        {f.opciones.length === 0 && <p className="filtro-vacio">Sin opciones por ahora.</p>}
        {f.valor.length > 0 && (
          <Button type="link" size="small" onClick={() => f.onChange([])}>Quitar selección</Button>
        )}
      </div>
    )
  }
  return (
    <div className="filtro-popover" style={{ minWidth: f.ancho ?? 220 }}>
      <Radio.Group value={f.valor} onChange={(e) => f.onChange(e.target.value)}>
        <Radio value="">{f.todas ?? 'Todas'}</Radio>
        {f.opciones.map((o) => <Radio key={o.value} value={o.value}>{conConteo(o)}</Radio>)}
      </Radio.Group>
    </div>
  )
}

// onLimpiar (opcional): limpia todo de una vez. Conviene darlo cuando las facetas viven en la URL,
// porque varios cambios seguidos de la URL en el mismo clic se pisarían entre sí.
function BarraFiltros({ busqueda, facetas, onLimpiar, children }) {
  const activas = facetas.filter((f) => (f.multiple ? f.valor.length > 0 : f.valor !== ''))
  const hayBusqueda = Boolean(busqueda?.valor?.trim())

  function limpiarTodo() {
    if (onLimpiar) return onLimpiar()
    activas.forEach((f) => f.onChange(f.multiple ? [] : ''))
    if (hayBusqueda) busqueda.onChange('')
  }

  return (
    <div className="filtros-barra">
      <div className="filtros-fila">
        {busqueda && (
          <Input.Search
            allowClear
            className="filtros-buscador"
            placeholder={busqueda.placeholder}
            value={busqueda.valor}
            onChange={(e) => busqueda.onChange(e.target.value)}
            aria-label={busqueda.placeholder}
          />
        )}
        {facetas.map((f) => {
          const activa = activas.includes(f)
          return (
            <Popover key={f.clave} trigger="click" placement="bottomLeft" arrow={false} content={<ListaFaceta faceta={f} />}>
              <Button className={`filtro-faceta${activa ? ' activa' : ''}`}>
                {etiquetaBoton(f)} <span aria-hidden="true" className="filtro-flecha">▾</span>
              </Button>
            </Popover>
          )
        })}
        {children}
      </div>

      {(activas.length > 0 || hayBusqueda) && (
        <div className="filtros-activos">
          <span>Filtros activos:</span>
          {hayBusqueda && (
            <Tag closable onClose={(e) => { e.preventDefault(); busqueda.onChange('') }}>“{busqueda.valor.trim()}”</Tag>
          )}
          {activas.map((f) => (
            <Tag key={f.clave} closable onClose={(e) => { e.preventDefault(); f.onChange(f.multiple ? [] : '') }}>
              {etiquetaActiva(f)}
            </Tag>
          ))}
          <Button type="link" size="small" onClick={limpiarTodo}>Limpiar todo</Button>
        </div>
      )}
    </div>
  )
}

export default BarraFiltros
