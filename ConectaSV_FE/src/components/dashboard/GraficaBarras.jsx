import { Tooltip } from 'antd'

// Barras horizontales simples (un solo color): cada fila lleva su etiqueta y su valor escritos,
// así el dato no depende del color. Al pasar el mouse, un tooltip muestra el valor y el %.
//   filas: [{ etiqueta, valor }]
function GraficaBarras({ titulo, descripcion, filas, cargando }) {
  const total = filas.reduce((suma, f) => suma + f.valor, 0)
  const maximo = Math.max(1, ...filas.map((f) => f.valor))

  return (
    <figure className="grafica-barras">
      <figcaption>
        <h3>{titulo}</h3>
        {descripcion && <p>{descripcion}</p>}
      </figcaption>

      {cargando ? (
        <p className="grafica-vacia">Cargando…</p>
      ) : (
        <ul>
          {filas.map(({ etiqueta, valor }) => {
            const porcentaje = total ? Math.round((valor / total) * 100) : 0
            return (
              <li key={etiqueta}>
                <span className="grafica-etiqueta">{etiqueta}</span>
                <Tooltip title={`${etiqueta}: ${valor} (${porcentaje}%)`}>
                  <span className="grafica-pista" tabIndex={0} aria-label={`${etiqueta}: ${valor}, ${porcentaje}%`}>
                    <span className="grafica-barra" style={{ width: valor ? `max(6px, ${(valor / maximo) * 100}%)` : 0 }} />
                  </span>
                </Tooltip>
                <span className="grafica-valor">{valor}</span>
              </li>
            )
          })}
        </ul>
      )}

      {/* Versión en texto para lectores de pantalla. */}
      <table className="admin-solo-lector">
        <caption>{titulo}</caption>
        <tbody>
          {filas.map(({ etiqueta, valor }) => (
            <tr key={etiqueta}><th scope="row">{etiqueta}</th><td>{valor}</td></tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}

export default GraficaBarras
