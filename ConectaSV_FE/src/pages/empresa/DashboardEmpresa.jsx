import { Link, useOutletContext } from 'react-router-dom'
import { IconCalendario, IconMensajes, IconPerfil, IconProyecto } from '../../assets/icons/dashboard/Iconos'
import EstadoVacio from '../../components/dashboard/EstadoVacio'
import useAuth from '../../hooks/useAuth'
import PrimerosPasos from './PrimerosPasos'

function DashboardEmpresa() {
  const { empresa, ofertas, candidatos, resumen } = useOutletContext()
  const { user } = useAuth()
  const miembro = user?.company_member

  // TODO BACKEND: solicitar totales del dashboard; no contarlos desde páginas parciales
  // de ofertas/candidatos. Entrevistas pendientes debe usar entrevistas y sus fechas reales,
  // no solo el estado de la postulación; compatibilidad debe venir del cálculo del servidor.
  const metricas = [
    { titulo: 'Ofertas activas', numero: resumen.ofertasActivas, detalle: 'Publicaciones disponibles', ruta: 'ofertas', Icono: IconProyecto },
    { titulo: 'Aplicantes totales', numero: resumen.aplicantes, detalle: 'En tus procesos de selección', ruta: 'candidatos', Icono: IconPerfil },
    { titulo: 'Entrevistas pendientes', numero: resumen.entrevistas, detalle: 'Por coordinar con candidatos', ruta: 'candidatos?estado=Entrevista', Icono: IconCalendario },
    { titulo: 'Mensajes sin leer', numero: resumen.sinLeer, detalle: 'De candidatos', ruta: 'mensajes', Icono: IconMensajes },
  ]

  // TODO BACKEND: pedir aplicantes recientes ordenados por fecha de postulación y ofertas
  // activas con su total real de aplicantes; slice() limita las filas visibles del resumen.
  const recientes = candidatos.slice(0, 4)
  const ofertasActivas = ofertas.filter((o) => o.activa)
  const aplicantesDe = (ofertaId) => candidatos.filter((c) => c.ofertaId === ofertaId).length

  return (
    <section className="empresa-vista">
      <header className="empresa-encabezado">
        <div>
          <h2>{empresa.nombre ? `Bienvenido, ${empresa.nombre}` : 'Bienvenido'}</h2>
          <p>Resumen de actividad de tus procesos de selección activos.</p>
        </div>
      </header>

      <div className="empresa-metricas">
        {metricas.map(({ titulo, numero, detalle, ruta, Icono }) => (
          <Link className="tarjeta empresa-metrica" to={`/empresa/${ruta}`} key={titulo}>
            <span className="empresa-metrica-icono" aria-hidden="true"><Icono /></span>
            <span>{titulo}</span>
            <strong>{numero ?? '—'}</strong>
            <small>{detalle}</small>
          </Link>
        ))}
      </div>

      {miembro?.is_owner && miembro.company && (
        <PrimerosPasos empresa={miembro.company} totalOfertas={ofertas.length} />
      )}

      <div className="empresa-resumen">
        <section className="tarjeta">
          <header className="empresa-seccion-titulo">
            <h3>Aplicantes recientes</h3>
            <Link to="/empresa/candidatos">Ver todos →</Link>
          </header>
          <ul className="empresa-filas">
            {recientes.map((c) => (
              <li key={c.id}>
                <b className="siglas">{c.siglas}</b>
                <div>
                  <strong>{c.nombre}</strong>
                  <small>{c.carrera} · {c.universidad}</small>
                </div>
                <span className="empresa-match">{c.match}%<small>compatibilidad</small></span>
                <span className={`empresa-estado estado-${c.estado.toLowerCase()}`}>{c.estado}</span>
              </li>
            ))}
          </ul>
          {candidatos.length === 0 && (
            <EstadoVacio
              Icono={IconPerfil}
              titulo="Aún no tienes aplicantes"
              texto="Cuando los estudiantes se postulen a tus ofertas, aparecerán aquí con su compatibilidad."
            />
          )}
        </section>

        <section className="tarjeta">
          <header className="empresa-seccion-titulo">
            <h3>Mis ofertas</h3>
            <Link to="/empresa/ofertas">Gestionar →</Link>
          </header>
          <ul className="empresa-filas">
            {ofertasActivas.slice(0, 3).map((o) => (
              <li key={o.id}>
                <div>
                  <Link to={`/empresa/candidatos?oferta=${o.id}`}>{o.titulo}</Link>
                  <small>{aplicantesDe(o.id)} aplicantes · {o.publicado}</small>
                </div>
                <span className="empresa-estado estado-aceptado">Activa</span>
              </li>
            ))}
          </ul>
          {ofertasActivas.length === 0 && (
            <EstadoVacio
              Icono={IconProyecto}
              titulo="Sin ofertas activas"
              texto={miembro?.company?.status === 'approved'
                ? 'Publica tu primera oferta de empleo, práctica o servicio social.'
                : 'Podrás publicar ofertas cuando tu empresa sea aprobada.'}
              accion={miembro?.company?.status === 'approved' ? { texto: 'Crear oferta', ruta: '/empresa/ofertas' } : null}
            />
          )}
        </section>
      </div>
    </section>
  )
}

export default DashboardEmpresa
