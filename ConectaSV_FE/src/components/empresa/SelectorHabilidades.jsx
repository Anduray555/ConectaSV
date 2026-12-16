import { Select, Tag } from 'antd'

// Habilidades de una oferta (pedido del 2026-12-15, como la plantilla de modales): el buscador solo
// sirve para agregar; las elegidas se ven debajo como etiquetas que se quitan con ✕. Se usa dentro
// de un Form.Item, que le pasa value (ids) y onChange.
//   opciones: grupos de Ant Design [{ label: categoría, options: [{ value, label }] }]
//   max:      cuántas se pueden elegir.
function SelectorHabilidades({ value = [], onChange, opciones, max, id, status }) {
  const nombres = new Map(opciones.flatMap((g) => g.options.map((o) => [o.value, o.label])))
  const lleno = value.length >= max
  // Las ya elegidas no se vuelven a ofrecer.
  const disponibles = opciones
    .map((g) => ({ ...g, options: g.options.filter((o) => !value.includes(o.value)) }))
    .filter((g) => g.options.length > 0)

  return (
    <div className="selector-habilidades">
      <Select
        id={id}
        status={status}
        showSearch={{ optionFilterProp: 'label' }}
        value={null}
        disabled={lleno}
        placeholder={lleno ? `Ya elegiste el máximo (${max})` : 'Busca y agrega habilidades'}
        options={disponibles}
        onChange={(nueva) => onChange?.([...value, nueva])}
      />
      {value.length > 0 && (
        <div className="selector-habilidades-lista" aria-label="Habilidades elegidas">
          {value.map((tagId) => (
            <Tag key={tagId} closable onClose={(e) => { e.preventDefault(); onChange?.(value.filter((x) => x !== tagId)) }}>
              {nombres.get(tagId) ?? '…'}
            </Tag>
          ))}
          <small>{value.length} de {max}</small>
        </div>
      )}
    </div>
  )
}

export default SelectorHabilidades
