import { Link } from 'react-router-dom'

// Estado vacío ilustrado: ícono en un círculo, un título, una explicación y (opcional) un enlace.
//   accion: { texto, ruta }
function EstadoVacio({ Icono, titulo, texto, accion }) {
  return (
    <div className="estado-vacio">
      {Icono && <span className="estado-vacio-icono" aria-hidden="true"><Icono /></span>}
      <strong>{titulo}</strong>
      {texto && <p>{texto}</p>}
      {accion && <Link className="estado-vacio-accion" to={accion.ruta}>{accion.texto}</Link>}
    </div>
  )
}

export default EstadoVacio
