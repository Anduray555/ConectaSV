import { useEffect, useState } from 'react'
import { Alert, Avatar, Button } from 'antd'
import { studentOffersApi } from '../../api/offers'
import { parseApiError } from '../../api/errors'
import { claveTipo, colorMatch, fechaCorta, textoUbicacion } from '../../utils/ofertas'
import { tiposOferta } from '../../data/dashboard'
import BarraFiltros from '../../components/dashboard/BarraFiltros'
import ListaUnificada, { FilaLista } from '../../components/dashboard/ListaUnificada'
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
  const [detalleId, setDetalleId] = useState(null) // oferta abierta en el modal de detalle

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

  const facetas = [{
    clave: 'tipo', etiqueta: 'Tipo de oferta', multiple: true, valor: tipos, onChange: setTipos,
    opciones: TIPOS.map((t) => ({ ...t, conteo: porTexto.filter((o) => claveTipo(o.type.name) === t.value).length })),
  }]

  return (
    <section className="explorar">
      {error && <Alert type="error" showIcon title={error} />}

      <ListaUnificada
        items={visibles}
        clave={`${texto}|${tipos}`}
        cargando={ofertas === null}
        unidad={['oferta', 'ofertas']}
        filtros={(
          <BarraFiltros
            busqueda={{ valor: busqueda, onChange: setBusqueda, placeholder: 'Buscar roles, empresas, habilidades...' }}
            facetas={facetas}
          />
        )}
        fila={(o) => (
          <FilaLista
            onAbrir={() => setDetalleId(o.id)}
            avatar={(
              <Avatar src={o.company?.logo_url} shape="square">{o.company?.name?.slice(0, 2).toUpperCase()}</Avatar>
            )}
            titulo={o.title}
            meta={`${o.company?.name} · ${tiposOferta[claveTipo(o.type.name)]} · ${textoUbicacion(o)} · Postula hasta el ${fechaCorta(o.application_deadline)}`}
            lado={(
              <>
                <span className={`fila-match ${colorMatch(o.match)}`} title={`${o.matched_tag_ids?.length ?? 0} de ${o.tags.length} habilidades`}>
                  {o.match}% compatible
                </span>
                <Button type="primary" size="small" onClick={() => setPostulando(o)}>Postular</Button>
              </>
            )}
          />
        )}
        vacio={lista.length === 0 ? (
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
        )}
      />

      {/* Se busca por id en la lista: al postular desde el detalle, la oferta sale de la lista y el modal se cierra. */}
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

    </section>
  )
}

export default Explorar
