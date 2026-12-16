import { useEffect, useState } from 'react'
import { Alert, Skeleton } from 'antd'
import { studentOffersApi } from '../../api/offers'
import { parseApiError } from '../../api/errors'
import { claveTipo } from '../../utils/ofertas'
import TarjetaOferta from '../../components/dashboard/TarjetaOferta'
import BarraFiltros from '../../components/dashboard/BarraFiltros'
import Paginacion from '../../components/dashboard/Paginacion'
import usePaginacion from '../../hooks/usePaginacion'
import usePorPagina from '../../hooks/usePorPagina'
import EstadoVacio from '../../components/dashboard/EstadoVacio'
import ModalPostular from '../../components/dashboard/ModalPostular'
import DetalleOferta from '../../components/dashboard/DetalleOferta'
import { IconBuscar, IconExplorar } from '../../assets/icons/dashboard/Iconos'

// Ofertas publicadas (GET /student/offers). El saludo y el resumen del perfil viven en Inicio. Ya vienen ordenadas: primero los tipos que le
// interesan al estudiante, luego por compatibilidad y luego las más recientes.

// Filtros con la barra compartida (BarraFiltros): buscador y tipo de oferta (varios).
const TIPOS = [
  { value: 'empleo', label: 'Empleos' },
  { value: 'practica', label: 'Prácticas' },
  { value: 'servicio', label: 'Servicio Social' },
]

function Explorar() {
  const [ofertas, setOfertas] = useState(null) // null = cargando
  const [error, setError] = useState('')
  const [tipos, setTipos] = useState([])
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
  const texto = busqueda.trim().toLowerCase()
  const porTexto = lista.filter((o) =>
    [o.title, o.company?.name, o.department, o.municipality, ...o.tags.map((t) => t.name)].join(' ').toLowerCase().includes(texto))
  const visibles = porTexto.filter((o) => !tipos.length || tipos.includes(claveTipo(o.type.name)))
  // Paginación del tamaño de la pantalla (regla de todas las listas).
  const [refLista, porPagina] = usePorPagina({ selector: '.oferta' })
  const paginacion = usePaginacion(visibles, porPagina, `${texto}|${tipos}`)

  const facetas = [{
    clave: 'tipo', etiqueta: 'Tipo de oferta', multiple: true, valor: tipos, onChange: setTipos,
    opciones: TIPOS.map((t) => ({ ...t, conteo: porTexto.filter((o) => claveTipo(o.type.name) === t.value).length })),
  }]

  return (
    <section className="explorar">
      <BarraFiltros
        busqueda={{ valor: busqueda, onChange: setBusqueda, placeholder: 'Buscar roles, empresas, habilidades...' }}
        facetas={facetas}
      />

      {error && <Alert type="error" showIcon title={error} />}
      {ofertas === null && <div className="tarjeta"><Skeleton avatar active /></div>}

      <div ref={refLista} className="lista-paginada">
        {paginacion.visibles.map((o) => (
          <TarjetaOferta key={o.id} oferta={o} onAbrir={(x) => setDetalleId(x.id)} onPostular={setPostulando} />
        ))}
      </div>
      <Paginacion paginacion={paginacion} unidad={['oferta', 'ofertas']} />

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
