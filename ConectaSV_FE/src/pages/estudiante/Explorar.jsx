import { useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import TarjetaOferta from '../../components/dashboard/TarjetaOferta'
import EstadoVacio from '../../components/dashboard/EstadoVacio'
import { IconBuscar, IconExplorar } from '../../assets/icons/dashboard/Iconos'

// TODO API: cargar las oportunidades y adaptar la respuesta al formato de las tarjetas.

// Con menos habilidades que esto, el saludo invita a completar el perfil.
const HABILIDADES_SUGERIDAS = 5

const FILTROS = [
  { valor: 'todas', texto: 'Todas' },
  { valor: 'empleo', texto: 'Empleos' },
  { valor: 'practica', texto: 'Prácticas' },
  { valor: 'servicio', texto: 'Servicio Social' },
]

function Explorar() {
  const { ofertas, perfil } = useOutletContext()
  const nombre = perfil?.nombre?.split(' ')[0]
  const habilidades = perfil?.habilidades ?? []
  const [filtro, setFiltro] = useState('todas')
  const [busqueda, setBusqueda] = useState('')

  // La lista visible se calcula a partir del estado; no se guarda aparte.
  const visibles = ofertas.filter((o) => {
    const coincideTipo = filtro === 'todas' || o.tipo === filtro
    const textoOferta = [o.titulo, o.empresa, ...o.etiquetas].join(' ').toLowerCase()
    return coincideTipo && textoOferta.includes(busqueda.toLowerCase())
  })

  return (
    <section className="explorar">
      {/* Saludo con un resumen del perfil (datos de la sesión). */}
      <header className="explorar-hero">
        <div>
          <h2>{nombre ? `¡Hola, ${nombre}!` : '¡Hola!'}</h2>
          <p>Encuentra empleos, prácticas y servicio social que coincidan con tu perfil.</p>
          <ul>
            {perfil?.carrera && <li>{perfil.carrera}</li>}
            {perfil?.universidad && <li>{perfil.universidad}</li>}
            <li>{habilidades.length} {habilidades.length === 1 ? 'habilidad' : 'habilidades'}</li>
          </ul>
        </div>
        {habilidades.length < HABILIDADES_SUGERIDAS && (
          <Link to="/dashboard/perfil">Agrega tus habilidades →</Link>
        )}
      </header>

      <label className="buscador">
        <IconBuscar />
        <input
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar roles, empresas, habilidades..."
        />
      </label>

      <menu className="filtros">
        {FILTROS.map((f) => (
          <li key={f.valor}>
            <button
              type="button"
              className={filtro === f.valor ? 'activo' : ''}
              onClick={() => setFiltro(f.valor)}
            >
              {f.texto}
            </button>
          </li>
        ))}
      </menu>

      {visibles.map((o) => (
        <TarjetaOferta key={o.id} {...o} />
      ))}

      {visibles.length === 0 && (ofertas.length === 0 ? (
        <EstadoVacio
          Icono={IconExplorar}
          titulo="Todavía no hay ofertas publicadas"
          texto="Las empresas están completando su registro. Mientras tanto, mantén tus habilidades al día: con ellas calcularemos tu compatibilidad con cada oferta."
          accion={{ texto: 'Revisar mi perfil', ruta: '/dashboard/perfil' }}
        />
      ) : (
        <EstadoVacio
          Icono={IconBuscar}
          titulo="Sin resultados"
          texto="No hay ofertas que coincidan con tu búsqueda. Prueba con otras palabras o con otro filtro."
        />
      ))}
    </section>
  )
}

export default Explorar
