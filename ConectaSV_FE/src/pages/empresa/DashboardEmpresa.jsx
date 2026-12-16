import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { companyOffersApi } from '../../api/offers'
import { companyApi } from '../../api/company'
import { companyApplicationsApi } from '../../api/applications'
import { Avatar } from 'antd'
import GraficaBarras from '../../components/dashboard/GraficaBarras'
import { fechaCorta } from '../../utils/ofertas'
import { ESTADOS_POSTULACION, iniciales } from '../../utils/postulaciones'
import { IconCalendario, IconEquipo, IconPerfil, IconProyecto } from '../../assets/icons/dashboard/Iconos'
import EstadoVacio from '../../components/dashboard/EstadoVacio'
import useAuth from '../../hooks/useAuth'
import PrimerosPasos from './PrimerosPasos'
import MiniCalendario from '../../components/dashboard/MiniCalendario'
import { PERMISO, tienePermiso } from '../../utils/permisos'

function DashboardEmpresa() {
  const { empresa } = useOutletContext()
  const { user } = useAuth()
  const miembro = user?.company_member
  // El Dashboard es de todos los miembros, pero cada sección depende del rol: un Miembro sin
  // rol solo ve los KPIs (sin enlaces a pantallas que no tiene).
  const verOfertas = tienePermiso(user, PERMISO.VER_OFERTAS)
  const verCandidatos = tienePermiso(user, PERMISO.VER_CANDIDATOS)
  const verCalendario = verOfertas || tienePermiso(user, PERMISO.VER_ENTREVISTAS)
  const puedeCrear = tienePermiso(user, PERMISO.BORRADORES) || tienePermiso(user, PERMISO.PUBLICAR)

  // Ofertas reales de la empresa (todas; aquí se cuentan y se muestran las publicadas).
  const [ofertas, setOfertas] = useState([])
  const [kpis, setKpis] = useState(null) // null = cargando
  const [recientes, setRecientes] = useState([])
  useEffect(() => {
    if (verOfertas) companyOffersApi.list().then(setOfertas).catch(() => {})
    companyApi.summary().then(setKpis).catch(() => {})
    // Ya vienen ordenadas de la más reciente a la más antigua (sin retiradas).
    if (verCandidatos) companyApplicationsApi.list().then(({ lista }) => setRecientes(lista.slice(0, 4))).catch(() => {})
  }, [verOfertas, verCandidatos])
  const ofertasActivas = ofertas.filter((o) => o.status === 'published')

  // KPIs reales (GET /company/summary). Los estudiantes compatibles se ven en la gráfica.
  const metricas = [
    {
      titulo: 'Ofertas activas', numero: kpis?.offers.published, ruta: 'ofertas', Icono: IconProyecto,
      detalle: kpis ? `${kpis.closing_soon} ${kpis.closing_soon === 1 ? 'cierra' : 'cierran'} esta semana · ${kpis.offers.draft} ${kpis.offers.draft === 1 ? 'borrador' : 'borradores'}` : 'Publicaciones disponibles',
    },
    { titulo: 'Vacantes abiertas', numero: kpis?.open_slots, detalle: 'Cupos libres en tus ofertas publicadas', ruta: 'ofertas', Icono: IconEquipo },
    {
      titulo: 'Aplicantes', numero: kpis?.applications.active, ruta: 'candidatos', Icono: IconPerfil,
      detalle: kpis ? `${kpis.applications.to_review} por revisar · ${kpis.applications.selected} ${kpis.applications.selected === 1 ? 'seleccionado' : 'seleccionados'}` : 'Postulaciones a tus ofertas',
    },
    { titulo: 'Entrevistas próximas', numero: kpis?.applications.upcoming_interviews, detalle: 'Entrevistas por realizar', ruta: 'entrevistas?situacion=upcoming', Icono: IconCalendario },
  ]

  return (
    <section className="empresa-vista">
      <header className="empresa-encabezado">
        <div>
          <h2>{empresa.nombre ? `Bienvenido, ${empresa.nombre}` : 'Bienvenido'}</h2>
          <p>Resumen de actividad de tus procesos de selección activos.</p>
        </div>
      </header>

      <div className="empresa-metricas">
        {metricas.map(({ titulo, numero, detalle, ruta, Icono }) => {
          const contenido = (
            <>
              <span className="empresa-metrica-icono" aria-hidden="true"><Icono /></span>
              <span>{titulo}</span>
              <strong>{numero ?? '—'}</strong>
              <small>{detalle}</small>
            </>
          )
          // Sin permiso para esa pantalla, la tarjeta se muestra pero no es un enlace.
          const conAcceso = ruta.startsWith('ofertas') ? verOfertas
            : ruta.startsWith('entrevistas') ? tienePermiso(user, PERMISO.VER_ENTREVISTAS)
              : verCandidatos
          return conAcceso
            ? <Link className="tarjeta empresa-metrica" to={`/empresa/${ruta}`} key={titulo}>{contenido}</Link>
            : <div className="tarjeta empresa-metrica" key={titulo}>{contenido}</div>
        })}
      </div>

      {miembro?.is_owner && miembro.company && (
        <PrimerosPasos empresa={miembro.company} totalOfertas={ofertas.length} />
      )}

      {/* Calendario pequeño a la derecha (si su rol ve entrevistas u ofertas, que es lo que muestra). */}
      <div className={verCalendario ? 'con-mini-calendario' : undefined}>
      <div className="con-mini-calendario-principal">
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
        {verCandidatos && (
        <section className="tarjeta">
          <header className="empresa-seccion-titulo">
            <h3>Aplicantes recientes</h3>
            <Link to="/empresa/candidatos">Ver todos →</Link>
          </header>
          <ul className="empresa-filas">
            {recientes.map((p) => (
              <li key={p.id}>
                <Avatar className="siglas" src={p.student.avatar_url} size={40} style={{ background: '#edf2ff', color: '#1a5bfa', fontWeight: 700 }}>
                  {iniciales(p.student.name)}
                </Avatar>
                <div>
                  <strong>{p.student.name}</strong>
                  <small>{p.offer.title} · {fechaCorta(p.created_at)}</small>
                </div>
                <span className="empresa-match">{p.match}%<small>compatibilidad</small></span>
                <span className={`empresa-estado ${ESTADOS_POSTULACION[p.state].clase}`}>{ESTADOS_POSTULACION[p.state].texto}</span>
              </li>
            ))}
          </ul>
          {recientes.length === 0 && (
            <EstadoVacio
              Icono={IconPerfil}
              titulo="Aún no tienes aplicantes"
              texto="Cuando los estudiantes se postulen a tus ofertas, aparecerán aquí con su compatibilidad."
            />
          )}
        </section>
        )}

        {verOfertas && (
        <section className="tarjeta">
          <header className="empresa-seccion-titulo">
            <h3>Mis ofertas</h3>
            <Link to="/empresa/ofertas">Gestionar →</Link>
          </header>
          <ul className="empresa-filas">
            {ofertasActivas.slice(0, 3).map((o) => (
              <li key={o.id}>
                <div>
                  {verCandidatos ? <Link to={`/empresa/candidatos?oferta=${o.id}`}>{o.title}</Link> : <strong>{o.title}</strong>}
                  <small>{o.applications_count} {o.applications_count === 1 ? 'aplicante' : 'aplicantes'} · hasta el {fechaCorta(o.application_deadline)}</small>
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
              accion={puedeCrear ? { texto: miembro?.company?.status === 'approved' && tienePermiso(user, PERMISO.PUBLICAR) ? 'Crear oferta' : 'Preparar un borrador', ruta: '/empresa/ofertas' } : undefined}
            />
          )}
        </section>
        )}
      </div>
      </div>
      {verCalendario && <MiniCalendario ruta="/empresa/calendario" />}
      </div>
    </section>
  )
}

export default DashboardEmpresa
