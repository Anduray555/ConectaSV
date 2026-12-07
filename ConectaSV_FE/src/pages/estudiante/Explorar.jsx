import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { Alert, Skeleton } from 'antd'
import { studentOffersApi } from '../../api/offers'
import { parseApiError } from '../../api/errors'
import { claveTipo } from '../../utils/ofertas'
import TarjetaOferta from '../../components/dashboard/TarjetaOferta'
import EstadoVacio from '../../components/dashboard/EstadoVacio'
import ModalPostular from '../../components/dashboard/ModalPostular'
import DetalleOferta from '../../components/dashboard/DetalleOferta'
import { IconBuscar, IconExplorar } from '../../assets/icons/dashboard/Iconos'

// Ofertas publicadas (GET /student/offers). Ya vienen ordenadas: primero los tipos que le
// interesan al estudiante, luego por compatibilidad y luego las más recientes.

// Con menos habilidades que esto, el saludo invita a completar el perfil.
const HABILIDADES_SUGERIDAS = 5

const FILTROS = [
  { valor: 'todas', texto: 'Todas' },
  { valor: 'empleo', texto: 'Empleos' },
  { valor: 'practica', texto: 'Prácticas' },
  { valor: 'servicio', texto: 'Servicio Social' },
]

function Explorar() {
  const { perfil } = useOutletContext()
  const [ofertas, setOfertas] = useState(null) // null = cargando
  const [error, setError] = useState('')
  const nombre = perfil?.nombre?.split(' ')[0]
  const habilidades = perfil?.habilidades ?? []
  const [filtro, setFiltro] = useState('todas')
  const [busqueda, setBusqueda] = useState('')
  const [postulando, setPostulando] = useState(null) // oferta del modal "Postular"
  const [detalleId, setDetalleId] = useState(null) // oferta abierta en el panel lateral

  useEffect(() => {
    studentOffersApi.list()
      .then(setOfertas)
      .catch((err) => {
        setError(parseApiError(err).message)
        setOfertas([])
      })
  }, [])

  // La lista visible se calcula a partir del estado; no se guarda aparte.
  const lista = ofertas ?? []
  const visibles = lista.filter((o) => {
    const coincideTipo = filtro === 'todas' || claveTipo(o.type.name) === filtro
    const textoOferta = [o.title, o.company?.name, o.department, o.municipality, ...o.tags.map((t) => t.name)].join(' ').toLowerCase()
    return coincideTipo && textoOferta.includes(busqueda.trim().toLowerCase())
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

      {error && <Alert type="error" showIcon title={error} />}
      {ofertas === null && <div className="tarjeta"><Skeleton avatar active /></div>}

      {visibles.map((o) => (
        <TarjetaOferta key={o.id} oferta={o} onAbrir={(x) => setDetalleId(x.id)} onPostular={setPostulando} />
      ))}

      {/* Se busca por id en la lista: al postular desde el panel, la oferta sale de la lista y el panel se cierra. */}
      <DetalleOferta
        oferta={lista.find((o) => o.id === detalleId) ?? null}
        onCerrar={() => setDetalleId(null)}
        onPostular={setPostulando}
      />

      <ModalPostular
        oferta={postulando}
        onCerrar={() => setPostulando(null)}
        onPostulado={(p) => {
          // Ya postuló: la oferta sale de Explorar (desde ahora se sigue en Mis postulaciones).
          setOfertas((actuales) => actuales.filter((o) => o.id !== p.offer.id))
          setPostulando(null)
        }}
      />

      {ofertas !== null && visibles.length === 0 && (lista.length === 0 ? (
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
