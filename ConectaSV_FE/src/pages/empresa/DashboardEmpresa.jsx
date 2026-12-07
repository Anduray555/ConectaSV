import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { companyOffersApi } from '../../api/offers'
import { companyApi } from '../../api/company'
import GraficaBarras from '../../components/dashboard/GraficaBarras'
import { fechaCorta } from '../../utils/ofertas'
import { IconCalendario, IconEquipo, IconPerfil, IconProyecto } from '../../assets/icons/dashboard/Iconos'
import EstadoVacio from '../../components/dashboard/EstadoVacio'
import useAuth from '../../hooks/useAuth'
import PrimerosPasos from './PrimerosPasos'

function DashboardEmpresa() {
  const { empresa, candidatos } = useOutletContext()
  const { user } = useAuth()
  const miembro = user?.company_member

  // Ofertas reales de la empresa (todas; aquí se cuentan y se muestran las publicadas).
  const [ofertas, setOfertas] = useState([])
  const [kpis, setKpis] = useState(null) // null = cargando
  useEffect(() => {
    companyOffersApi.list().then(setOfertas).catch(() => {})
    companyApi.summary().then(setKpis).catch(() => {})
  }, [])
  const ofertasActivas = ofertas.filter((o) => o.status === 'published')

  // KPIs reales (GET /company/summary). Aplicantes, entrevistas y mensajes se agregarán
  // cuando existan las postulaciones.
  const metricas = [
    {
      titulo: 'Ofertas activas', numero: kpis?.offers.published, ruta: 'ofertas', Icono: IconProyecto,
      detalle: kpis ? `${kpis.offers.draft} ${kpis.offers.draft === 1 ? 'borrador' : 'borradores'} · ${kpis.offers.closed} ${kpis.offers.closed === 1 ? 'cerrada' : 'cerradas'}` : 'Publicaciones disponibles',
    },
    { titulo: 'Vacantes abiertas', numero: kpis?.open_slots, detalle: 'Plazas en tus ofertas publicadas', ruta: 'ofertas', Icono: IconEquipo },
    {
      titulo: 'Estudiantes compatibles', numero: kpis?.compatible_students, ruta: 'ofertas', Icono: IconPerfil,
      detalle: `Con ${kpis?.min_match ?? 50}% o más de las habilidades que pides`,
    },
    { titulo: 'Cierran esta semana', numero: kpis?.closing_soon, detalle: 'Fecha límite en 7 días o menos', ruta: 'ofertas', Icono: IconCalendario },
  ]

  // TODO BACKEND: pedir aplicantes recientes ordenados por fecha de postulación y ofertas
  // activas con su total real de aplicantes; slice() limita las filas visibles del resumen.
  const recientes = candidatos.slice(0, 4)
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

      {kpis && kpis.top_offers.length > 0 && (
        <section className="tarjeta">
          <GraficaBarras
            titulo="Estudiantes compatibles por oferta"
            descripcion={`Estudiantes activos que tienen al menos el ${kpis.min_match}% de las habilidades que pide cada oferta publicada.`}
            filas={kpis.top_offers.map((o) => ({ etiqueta: o.title, valor: o.compatible_students }))}
          />
        </section>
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
                  <Link to={`/empresa/candidatos?oferta=${o.id}`}>{o.title}</Link>
                  <small>{aplicantesDe(o.id)} aplicantes · hasta el {fechaCorta(o.application_deadline)}</small>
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
                : 'Puedes preparar borradores; podrás publicarlos cuando tu empresa sea aprobada.'}
              accion={{ texto: miembro?.company?.status === 'approved' ? 'Crear oferta' : 'Preparar un borrador', ruta: '/empresa/ofertas' }}
            />
          )}
        </section>
      </div>
    </section>
  )
}

export default DashboardEmpresa
