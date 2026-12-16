import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { tiposDocumento } from '../../data/dashboard'
import { IconDocumentos } from '../../assets/icons/dashboard/Iconos'
import BarraFiltros from '../../components/dashboard/BarraFiltros'
import Paginacion from '../../components/dashboard/Paginacion'
import usePaginacion from '../../hooks/usePaginacion'
import usePorPagina from '../../hooks/usePorPagina'
import useAuth from '../../hooks/useAuth'
import { PERMISO, tienePermiso } from '../../utils/permisos'

const TAMANO_MAXIMO = 10 * 1024 * 1024 // 10 MB

// Cuántos documentos del expediente ya tienen archivo.
const contarListos = (documentos) => tiposDocumento.filter((tipo) => documentos?.[tipo.id]?.url).length

function ItemEstudiante({ expediente, estudiante, activo, onSeleccionar }) {
  return (
    <li>
      <button className={activo ? 'activo' : ''} onClick={onSeleccionar}>
        <b className="siglas">{estudiante?.siglas || '—'}</b>
        <span>
          <strong>{estudiante?.nombre || 'Sin información del estudiante'}</strong>
          <small>{contarListos(expediente.documentos)} de {tiposDocumento.length} listos</small>
        </span>
      </button>
    </li>
  )
}

// `puedeGestionar` en false (rol con solo "Ver documentos"): se ven los listos, sin generar ni cargar.
function TarjetaDocumento({ tipo, doc, habilitado, puedeGestionar, onVer, onGenerar, onCargar }) {
  const listo = Boolean(doc?.url)

  return (
    <article className="tarjeta empresa-documento">
      <span className="empresa-doc-icono"><IconDocumentos /></span>

      <div>
        <h3>
          {tipo.titulo}{' '}
          <span className={`empresa-estado ${listo ? 'estado-aceptado' : 'estado-pendiente'}`}>
            {listo ? 'Listo' : 'Pendiente'}
          </span>
        </h3>
        <p>{doc ? [doc.fuente, doc.fecha].filter(Boolean).join(' · ') : 'Sin documento disponible.'}</p>
        {doc?.nombre && <small>{doc.nombre}</small>}
      </div>

      <div className="empresa-acciones">
        {listo && <button className="empresa-btn-secundario" onClick={onVer}>Ver</button>}
        {!listo && puedeGestionar && (
          <button disabled={!habilitado} className="empresa-btn-secundario" onClick={onGenerar}>Generar</button>
        )}
        {puedeGestionar && (
          <label className="empresa-btn-secundario empresa-cargar">
            {doc ? 'Reemplazar' : 'Cargar PDF'}
            <input
              type="file"
              disabled={!habilitado}
              accept="application/pdf"
              aria-label={`Cargar ${tipo.titulo}`}
              onChange={onCargar}
            />
          </label>
        )}
      </div>
    </article>
  )
}

function DocumentosEmpresa() {
  const { candidatos, expedientes } = useOutletContext()
  const puedeGestionar = tienePermiso(useAuth().user, PERMISO.GESTIONAR_DOCUMENTOS)
  const [seleccionado, setSeleccionado] = useState(null)
  const [vista, setVista] = useState(null)
  const [aviso, setAviso] = useState('')
  // Filtros (BarraFiltros): buscador por nombre y faceta del avance del expediente. Todavía con
  // datos de ejemplo, como el resto de la pantalla.
  const [busqueda, setBusqueda] = useState('')
  const [avance, setAvance] = useState([]) // 'completo' | 'pendiente'

  const estudianteDe = (exp) => exp?.estudiante ?? candidatos.find((c) => c.id === exp?.estudianteId)
  const avanceDe = (exp) => (contarListos(exp.documentos) === tiposDocumento.length ? 'completo' : 'pendiente')
  const texto = busqueda.trim().toLowerCase()
  const porTexto = expedientes.filter((e) => !texto || (estudianteDe(e)?.nombre ?? '').toLowerCase().includes(texto))
  const visibles = porTexto.filter((e) => !avance.length || avance.includes(avanceDe(e)))
  const facetas = [{
    clave: 'avance', etiqueta: 'Expediente', multiple: true, valor: avance, onChange: setAvance,
    opciones: [
      { value: 'completo', label: 'Completo', conteo: porTexto.filter((e) => avanceDe(e) === 'completo').length },
      { value: 'pendiente', label: 'Con documentos pendientes', conteo: porTexto.filter((e) => avanceDe(e) === 'pendiente').length },
    ],
  }]

  // Paginación del tamaño de la pantalla (regla de todas las listas).
  const [refLista, porPagina] = usePorPagina({ selector: 'li', reserva: 90 })
  const paginacion = usePaginacion(visibles, porPagina, `${texto}|${avance}`)

  const expediente = visibles.find((e) => e.estudianteId === seleccionado) ?? visibles[0]
  const estudiante = estudianteDe(expediente)
  const documentos = expediente?.documentos ?? {}
  const completos = contarListos(documentos)
  const documentoEnVista = vista && documentos[vista]?.url ? documentos[vista] : null

  function seleccionar(estudianteId) {
    setSeleccionado(estudianteId)
    setVista(null)
    setAviso('')
  }

  function cargar(e) {
    const archivo = e.target.files?.[0]
    if (!archivo) return

    if (archivo.type !== 'application/pdf' || archivo.size > TAMANO_MAXIMO) {
      setAviso('Selecciona un PDF de hasta 10 MB.')
    } else {
      // TODO BACKEND: subir archivo para expediente.estudianteId y el tipo seleccionado.
      // Actualizar el expediente solo con la respuesta del servidor.
      setAviso('La carga de documentos aún no está conectada. El archivo no se ha guardado.')
    }
    e.target.value = ''
  }

  return (
    <section className="empresa-vista">
      <header className="empresa-encabezado">
        <div>
          <h2>Documentos de servicio social</h2>
          <p>Administra los documentos de cada estudiante seleccionado.</p>
        </div>
        <span className="empresa-estado">{tiposDocumento.length} tipos de documento obligatorios</span>
      </header>

      <BarraFiltros
        busqueda={{ valor: busqueda, onChange: setBusqueda, placeholder: 'Buscar estudiante...' }}
        facetas={facetas}
      />

      <div className="empresa-expedientes">
        <aside className="tarjeta empresa-estudiantes">
          <header>
            <h3>Estudiantes seleccionados</h3>
            <p>{visibles.length === expedientes.length ? `${expedientes.length} expedientes` : `${visibles.length} de ${expedientes.length} expedientes`}</p>
          </header>
          <ul ref={refLista}>
            {paginacion.visibles.map((e) => (
              <ItemEstudiante
                key={e.estudianteId}
                expediente={e}
                estudiante={estudianteDe(e)}
                activo={expediente?.estudianteId === e.estudianteId}
                onSeleccionar={() => seleccionar(e.estudianteId)}
              />
            ))}
          </ul>
          {expedientes.length === 0 && <p className="vacio">No hay expedientes asignados.</p>}
          {expedientes.length > 0 && visibles.length === 0 && <p className="vacio">Ningún expediente con estos filtros.</p>}
          <Paginacion paginacion={paginacion} unidad={['expediente', 'expedientes']} />
        </aside>

        <div className="empresa-vista">
          <header className="tarjeta empresa-expediente-cabecera">
            <b className="siglas">{estudiante?.siglas || '—'}</b>
            <div>
              <h3>{estudiante?.nombre || 'Sin estudiante seleccionado'}</h3>
              <p>{expediente?.proyecto || 'Sin proyecto asignado'}</p>
            </div>
            <div className="empresa-progreso">
              <small>Progreso</small>
              <strong>{completos} / {tiposDocumento.length}</strong>
            </div>
          </header>

          {tiposDocumento.map((tipo) => (
            <TarjetaDocumento
              key={tipo.id}
              tipo={tipo}
              doc={documentos[tipo.id]}
              habilitado={Boolean(expediente)}
              puedeGestionar={puedeGestionar}
              onVer={() => setVista(tipo.id)}
              onGenerar={() => setAviso('La generación de documentos aún no está conectada.')}
              onCargar={cargar}
            />
          ))}

          <p className="empresa-aviso" role="status">{aviso}</p>

          {documentoEnVista && (
            <section className="tarjeta empresa-preview">
              <header className="empresa-seccion-titulo">
                <h3>{tiposDocumento.find((t) => t.id === vista)?.titulo}</h3>
                <button className="empresa-btn-secundario" onClick={() => setVista(null)}>Cerrar vista previa</button>
              </header>
              <iframe title="PDF de empresa" src={documentoEnVista.url} />
            </section>
          )}
        </div>
      </div>
    </section>
  )
}

export default DocumentosEmpresa
