import { Link, useOutletContext } from 'react-router-dom'
import { Alert, Button } from 'antd'
import { IconPerfil, IconMensajes, IconProyecto } from '../../assets/icons/dashboard/Iconos'
import GraficaBarras from '../../components/dashboard/GraficaBarras'
import MiniCalendario from '../../components/dashboard/MiniCalendario'

// Tarjetas de métricas. `detalle` recibe el resumen (o null si aún no carga).
const TARJETAS = [
  {
    clave: 'usuarios',
    titulo: 'Usuarios totales',
    Icono: IconPerfil,
    detalle: (resumen) => resumen
      ? `Estudiantes y empresas · ${resumen.suspendidos} ${resumen.suspendidos === 1 ? 'suspendido' : 'suspendidos'}`
      : 'Estudiantes y empresas',
  },
  {
    clave: 'estudiantes',
    titulo: 'Estudiantes activos',
    Icono: IconPerfil,
    detalle: (resumen) => {
      if (!resumen) return 'Universidades sin cargar'
      return `De ${resumen.universidades} ${resumen.universidades === 1 ? 'universidad' : 'universidades'}`
    },
  },
  {
    clave: 'empresas',
    titulo: 'Empresas registradas',
    Icono: IconProyecto,
    detalle: (resumen) => {
      if (!resumen) return 'Registradas en la plataforma'
      const n = resumen.empresasPendientes
      return n > 0 ? `${n} ${n === 1 ? 'pendiente' : 'pendientes'} de aprobar` : 'Todas revisadas'
    },
  },
  {
    clave: 'tickets',
    titulo: 'Tickets de soporte',
    Icono: IconMensajes,
    // Los tickets aún no existen en el backend: resumen.tickets llega en null.
    detalle: (resumen) => resumen?.tickets != null
      ? `${resumen.ticketsAltaPrioridad ?? '—'} de alta prioridad`
      : 'Soporte aún no disponible',
  },
]

function TicketReciente({ ticket }) {
  return (
    <Link className="admin-fila-ticket" to={`/admin/soporte?ticket=${encodeURIComponent(ticket.id)}`}>
      <div>
        <strong>{ticket.asunto}</strong>
        <p>{ticket.nombre} · {ticket.tipo}</p>
      </div>
      <span className="admin-insignia">{ticket.estado}</span>
    </Link>
  )
}

// Un usuario de los últimos registros (GET /api/admin/summary → recent).
function RegistroReciente({ usuario }) {
  return (
    <article className="admin-pendiente">
      <h4>{usuario.nombre}</h4>
      <p>{usuario.tipo === 'empresa' ? 'Empresa' : 'Estudiante'}{usuario.detalle && ` · ${usuario.detalle}`}</p>
      <p>
        Registrado el {new Date(usuario.registro).toLocaleDateString('es-SV')}
        {usuario.estado === 'suspendido' && ' · Suspendido'}
      </p>
    </article>
  )
}

function PanelAdmin() {
  const { datos } = useOutletContext()
  const { resumen, tickets, recientes, cargado } = datos

  return (
    <div className="admin-panel">
      {resumen?.empresasPendientes > 0 && (
        <Alert
          className="admin-alerta-pendientes"
          type="warning"
          showIcon
          title={`${resumen.empresasPendientes} ${resumen.empresasPendientes === 1 ? 'empresa espera' : 'empresas esperan'} tu aprobación`}
          description="No podrán publicar ofertas hasta que las revises."
          action={<Link to="/admin/empresas?estado=pending"><Button size="small" type="primary">Revisar</Button></Link>}
        />
      )}

      {/* Totales de GET /api/admin/summary, calculados en el servidor. */}
      <div className="admin-metricas">
        {TARJETAS.map(({ clave, titulo, detalle, Icono }) => (
          <article className="tarjeta" key={clave}>
            <span className="admin-metrica-icono"><Icono /></span>
            <strong>{resumen?.[clave] ?? '—'}</strong>
            <h3>{titulo}</h3>
            <p>{detalle(resumen)}</p>
          </article>
        ))}
      </div>

      {/* Calendario pequeño a la derecha (provisional: cierres e inicios de ofertas). */}
      <div className="con-mini-calendario">
      <div className="con-mini-calendario-principal">
      {/* Distribución de usuarios y estado de revisión de las empresas (GET /api/admin/summary). */}
      <div className="admin-graficas">
        <section className="tarjeta">
          <GraficaBarras
            titulo="Usuarios por tipo"
            descripcion="Cuentas de estudiantes y de empresas (incluye reclutadores)."
            cargando={!resumen}
            filas={[
              { etiqueta: 'Estudiantes', valor: resumen?.totalEstudiantes ?? 0 },
              { etiqueta: 'Empresas', valor: resumen?.empresas ?? 0 },
            ]}
          />
        </section>
        <section className="tarjeta">
          <GraficaBarras
            titulo="Empresas por estado"
            descripcion="Revisión de las empresas registradas."
            cargando={!resumen?.empresasPorEstado}
            filas={[
              { etiqueta: 'Pendientes', valor: resumen?.empresasPorEstado?.pending ?? 0 },
              { etiqueta: 'Aprobadas', valor: resumen?.empresasPorEstado?.approved ?? 0 },
              { etiqueta: 'Rechazadas', valor: resumen?.empresasPorEstado?.rejected ?? 0 },
            ]}
          />
        </section>
      </div>

      <div className="admin-panel-columnas">
        <section className="tarjeta">
          <header className="admin-seccion">
            <h3>Tickets recientes de soporte</h3>
            <Link to="/admin/soporte">Ver todos →</Link>
          </header>
          {tickets.slice(0, 4).map((ticket) => (
            <TicketReciente key={ticket.id} ticket={ticket} />
          ))}
          {!tickets.length && (
            <p className="admin-vacio">
              Los tickets se mostrarán cuando se conecte el servicio de soporte.
            </p>
          )}
        </section>

        <section className="tarjeta">
          <header className="admin-seccion">
            <h3>Registros recientes</h3>
            <Link to="/admin/usuarios">Gestionar →</Link>
          </header>
          {recientes.map((usuario) => (
            <RegistroReciente key={usuario.id} usuario={usuario} />
          ))}
          {!recientes.length && (
            <p className="admin-vacio">
              {cargado ? 'Todavía no hay estudiantes ni empresas registrados.' : 'Cargando registros…'}
            </p>
          )}
        </section>
      </div>
      </div>
      <MiniCalendario ruta="/admin/calendario" />
      </div>
    </div>
  )
}

export default PanelAdmin
