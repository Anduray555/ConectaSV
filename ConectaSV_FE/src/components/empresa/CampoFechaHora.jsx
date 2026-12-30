import { Input } from 'antd'

// Fecha y hora en dos campos, con un solo valor para el formulario: 'YYYY-MM-DDTHH:mm' en la hora
// del navegador. Va dentro de un Form.Item, que pasa `id`, `value` y `onChange`.
// Con solo una de las dos partes el valor queda incompleto ('2026-12-30T') y la regla de quien lo
// usa lo rechaza como fecha no válida.
function CampoFechaHora({ id, value = '', onChange, min, max, autoFocus }) {
  const [fecha = '', hora = ''] = (value ?? '').split('T')
  const cambiar = (f, h) => onChange?.(f || h ? `${f}T${h}` : '')

  return (
    <div className="campo-fecha-hora">
      <Input id={id} type="date" aria-label="Fecha" autoFocus={autoFocus} min={min} max={max} value={fecha} onChange={(e) => cambiar(e.target.value, hora)} />
      <Input type="time" aria-label="Hora" value={hora} onChange={(e) => cambiar(fecha, e.target.value)} />
    </div>
  )
}

export default CampoFechaHora
