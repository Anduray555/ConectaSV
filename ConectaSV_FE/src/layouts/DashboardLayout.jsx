import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Alert, Button, Tooltip } from 'antd'
import SolicitarRevision from '../components/dashboard/SolicitarRevision'
import AgenteIA from '../components/dashboard/AgenteIA'
import { IconInicio, IconExplorar, IconEnviar, IconMensajes, IconDocumentos, IconPerfil, IconProyecto, IconEmpresa, IconEquipo, IconCatalogo, IconCalendario, IconCalendarioMes, IconSeguimiento } from '../assets/icons/dashboard/Iconos'
import { Logo } from '../components/Logo'
import MenuUsuario from '../components/dashboard/MenuUsuario'
// TODO API: hidratar estos estados iniciales desde el backend.
import {
  crearEstadoEstudiante, crearEstadoEmpresa, crearEstadoAdmin, ejecutarAccionAdmin,
  perfilEstudianteDesdeUsuario, empresaDesdeUsuario, resumenDesdeApi, usuarioDesdeApi,
} from '../data/dashboard'
import { adminApi } from '../api/admin'
import { parseApiError } from '../api/errors'
import useAuth from '../hooks/useAuth'
import { PERMISO, PERMISOS_EQUIPO, tieneAlguno, tienePermiso } from '../utils/permisos'
import '../styles/dashboard.css'

// Layout único para los tres roles. La estructura (sidebar, barra y contenido) es la misma;
// lo que cambia por rol se define en DASHBOARDS: menú, ruta del perfil y datos del <Outlet>.
// Para un cambio estético global basta con editar este archivo y styles/dashboard.css.

const sumarSinLeer = (conversaciones) => conversaciones.reduce((total, c) => total + (c.sinLeer ?? 0), 0)

// Cada rol define un hook useDatos() que devuelve:
//   contexto  -> lo que reciben las páginas con useOutletContext()
//   sinLeer   -> número que se muestra junto al enlace marcado con `insignia` y en el ícono de Mensajes
//   error     -> (opcional) mensaje de error y limpiarError() para cerrarlo
const DASHBOARDS = {
  student: {
    clase: 'dashboard',
    navLabel: 'Navegación de estudiante',
    // "texto" es lo que se ve en la sidebar; "titulo" lo que se ve en la barra superior
    menu: [
      { to: '/dashboard/inicio', texto: 'Inicio', titulo: 'Inicio', icono: <IconInicio /> },
      { to: '/dashboard/explorar', texto: 'Explorar', titulo: 'Explorar Oportunidades', icono: <IconExplorar /> },
      { to: '/dashboard/postulaciones', texto: 'Postulaciones', titulo: 'Mis Postulaciones', icono: <IconEnviar /> },
      { to: '/dashboard/calendario', texto: 'Calendario', titulo: 'Calendario', icono: <IconCalendarioMes /> },
      // Seguimiento y Documentos SS, solo para quien marcó interés en Servicio Social: no todos
      // buscan hacer horas sociales (pedido de los revisores). Se actualiza si cambia sus intereses.
      // Seguimiento también sale si ya lo seleccionaron en un servicio social (has_social_service):
      // ahí lleva su bitácora aunque no haya marcado el interés.
      { to: '/dashboard/seguimiento', texto: 'Seguimiento', titulo: 'Seguimiento', icono: <IconSeguimiento />, mostrar: (user) => user?.student_profile?.has_social_service || user?.student_profile?.interests?.some((i) => i.name === 'Servicio Social') },
      { to: '/dashboard/documentos', texto: 'Documentos SS', titulo: 'Servicio Social', icono: <IconDocumentos />, mostrar: (user) => user?.student_profile?.interests?.some((i) => i.name === 'Servicio Social') },
    ],
    perfilRuta: '/dashboard/perfil',
    // Mensajes va como ícono en la barra superior, junto al menú de usuario (pedido del 2026-12-16).
    mensajes: { to: '/dashboard/mensajes' },
    // Títulos de páginas que no están en la sidebar (se abren desde la barra superior).
    otrosTitulos: { '/dashboard/perfil': 'Mi Perfil', '/dashboard/mensajes': 'Mensajes' },
    useDatos() {
      // El perfil se llena con la sesión (GET /api/auth/me).
      // TODO BACKEND: cargar ofertas, conversaciones y expediente; actualizar con setDatos.
      const { user } = useAuth()
      const [datos, setDatos] = useState(crearEstadoEstudiante)
      // El perfil se calcula en cada render a partir de `user` (no se copia al estado):
      // así, cuando refreshUser() trae tags nuevos, Mi Perfil los muestra sin recargar la página.
      const perfil = { ...datos.perfil, ...perfilEstudianteDesdeUsuario(user) }
      return { contexto: { ...datos, perfil, setDatos }, sinLeer: sumarSinLeer(datos.conversaciones) }
    },
  },

  company: {
    clase: 'dashboard empresa-dashboard',
    navLabel: 'Navegación de empresa',
    tituloPorDefecto: 'Empresa',
    menu: [
      // `mostrar` filtra cada enlace según los permisos del rol interno (utils/permisos.js).
      // Un Miembro sin rol solo ve Dashboard (y Perfil Empresa en el menú de usuario). Ocultarlo es
      // comodidad: la protección real es company.can en el backend.
      { to: '/empresa/dashboard', texto: 'Dashboard', titulo: 'Dashboard', icono: <IconExplorar /> },
      { to: '/empresa/ofertas', texto: 'Mis Ofertas', titulo: 'Mis Ofertas', icono: <IconProyecto />, mostrar: (user) => tienePermiso(user, PERMISO.VER_OFERTAS) },
      { to: '/empresa/candidatos', texto: 'Candidatos', titulo: 'Candidatos', icono: <IconPerfil />, mostrar: (user) => tienePermiso(user, PERMISO.VER_CANDIDATOS) },
      { to: '/empresa/entrevistas', texto: 'Entrevistas', titulo: 'Entrevistas', icono: <IconCalendario />, mostrar: (user) => tienePermiso(user, PERMISO.VER_ENTREVISTAS) },
      { to: '/empresa/seguimiento', texto: 'Seguimiento', titulo: 'Seguimiento', icono: <IconSeguimiento />, mostrar: (user) => tienePermiso(user, PERMISO.VER_SEGUIMIENTO) },
      // Calendario: muestra entrevistas y fechas de ofertas, así que no tiene permiso propio; se ve
      // con cualquiera de los dos permisos de "ver" (el backend filtra cada tipo de evento).
      { to: '/empresa/calendario', texto: 'Calendario', titulo: 'Calendario', icono: <IconCalendarioMes />, mostrar: (user) => tieneAlguno(user, [PERMISO.VER_OFERTAS, PERMISO.VER_ENTREVISTAS]) },
      // Documentos SS y Mensajes aún son de demostración, pero ya dependen de sus permisos.
      // Tendrán sus propios permisos cuando existan de verdad.
      { to: '/empresa/documentos', texto: 'Documentos SS', titulo: 'Documentos SS', icono: <IconDocumentos />, mostrar: (user) => tienePermiso(user, PERMISO.VER_DOCUMENTOS) },
      { to: '/empresa/equipo', texto: 'Equipo', titulo: 'Equipo', icono: <IconEquipo />, mostrar: (user) => tieneAlguno(user, PERMISOS_EQUIPO) },
    ],
    // El perfil de la PERSONA y el de la EMPRESA se abren desde el menú de usuario (pedido del
    // 2026-12-16). Perfil Empresa no lleva permiso: lo ven todos los miembros.
    perfilRuta: '/empresa/mi-perfil',
    enlacesUsuario: [
      { to: '/empresa/perfil', texto: 'Perfil Empresa', icono: <IconEmpresa /> },
    ],
    // Mensajes: ícono en la barra superior, solo con el permiso de verlos.
    mensajes: { to: '/empresa/mensajes', mostrar: (user) => tienePermiso(user, PERMISO.VER_MENSAJES) },
    otrosTitulos: { '/empresa/mi-perfil': 'Mi Perfil', '/empresa/perfil': 'Perfil Empresa', '/empresa/mensajes': 'Mensajes' },
    useDatos() {
      // TODO BACKEND: reemplazar el estado inicial por consultas de la sesión de empresa, con
      // carga, error, reintento y sesión expirada. Mantener aquí los datos compartidos para
      // reflejar los cambios entre las seis vistas.
      // Los datos de la empresa se llenan con la sesión (GET /api/auth/me).
      const { user } = useAuth()
      const [datos, setDatos] = useState(() => {
        const inicial = crearEstadoEmpresa()
        return { ...inicial, empresa: { ...inicial.empresa, ...empresaDesdeUsuario(user) } }
      })
      const actualizar = (campo) => (valor) =>
        setDatos((actual) => ({ ...actual, [campo]: typeof valor === 'function' ? valor(actual[campo]) : valor }))
      const { empresa, ofertas, candidatos, expedientes, conversaciones, resumen } = datos
      return {
        contexto: {
          setDatos, resumen, empresa, ofertas, candidatos, expedientes, conversaciones,
          setEmpresa: actualizar('empresa'),
          setOfertas: actualizar('ofertas'),
          setExpedientes: actualizar('expedientes'),
          setConversaciones: actualizar('conversaciones'),
        },
        // TODO BACKEND: usar el total real de mensajes sin leer, incluso con conversaciones paginadas.
        sinLeer: sumarSinLeer(conversaciones),
      }
    },
  },

  admin: {
    clase: 'dashboard admin-dashboard',
    navLabel: 'Administración',
    tituloPorDefecto: 'Administración',
    menu: [
      { to: '/admin/dashboard', texto: 'Dashboard', titulo: 'Panel Admin', icono: <IconExplorar /> },
      { to: '/admin/calendario', texto: 'Calendario', titulo: 'Calendario', icono: <IconCalendarioMes /> },
      { to: '/admin/soporte', texto: 'Soporte', titulo: 'Mensajes de Soporte', icono: <IconMensajes />, insignia: true },
      { to: '/admin/usuarios', texto: 'Usuarios', titulo: 'Gestión de Usuarios', icono: <IconPerfil /> },
      // insignia como función: cuenta propia del enlace (aquí, empresas por aprobar).
      { to: '/admin/empresas', texto: 'Empresas', titulo: 'Revisión de Empresas', icono: <IconEmpresa />, insignia: (contexto) => contexto.datos.resumen?.empresasPendientes ?? 0 },
      { to: '/admin/catalogos', texto: 'Catálogos', titulo: 'Catálogos', icono: <IconCatalogo /> },
    ],
    perfilRuta: '/admin/perfil',
    otrosTitulos: { '/admin/perfil': 'Mi Perfil' },
    useDatos() {
      // El resumen (tarjetas del panel, perfil y registros recientes) se carga una vez aquí y
      // se comparte con todas las pantallas admin. La lista de usuarios la pide UsuariosAdmin.
      const [datos, setDatos] = useState(crearEstadoAdmin)
      const [error, setError] = useState('')
      const [ocupado, setOcupado] = useState(false)

      // GET /api/admin/summary. Se vuelve a llamar después de activar o suspender a alguien.
      const recargarResumen = useCallback(async (signal) => {
        try {
          const data = await adminApi.summary({ signal })
          setDatos((anterior) => ({
            ...anterior,
            resumen: resumenDesdeApi(data),
            recientes: data.recent.map(usuarioDesdeApi),
            cargado: true,
          }))
        } catch (err) {
          if (signal?.aborted) return
          setError(parseApiError(err).message)
        }
      }, [])

      useEffect(() => {
        const control = new AbortController()
        recargarResumen(control.signal)
        return () => control.abort()
      }, [recargarResumen])

      // Acciones de soporte (tickets). Aún no hay backend: ejecutarAccionAdmin avisa con un error.
      async function accion(operacion, id, payload) {
        setOcupado(true)
        setError('')
        try {
          const actualizacion = await ejecutarAccionAdmin(operacion, id, payload)
          setDatos((anterior) => ({ ...anterior, ...actualizacion }))
          return true
        } catch (err) {
          setError(err.message || 'No se pudo completar la operación.')
          return false
        } finally {
          setOcupado(false)
        }
      }

      return {
        contexto: { datos, accion, ocupado, recargarResumen },
        sinLeer: datos.resumen?.ticketsSinLeer ?? 0,
        error,
        limpiarError: () => setError(''),
      }
    },
  },
}

// `rol` es fijo para cada ruta (student | company | admin), por eso es seguro
// llamar al hook useDatos() del rol en cada render.
// Número junto a un enlace del menú; no se muestra si es 0 o no aplica.
const Insignia = ({ valor }) => (valor > 0 ? <small>{valor}</small> : null)

// Aviso para la empresa mientras un administrador no la aprueba (o si la rechazó).
// Si fue rechazada, el owner puede corregir los datos y pedir otra revisión.
function AvisoRevisionEmpresa({ empresa, esOwner }) {
  const [corrigiendo, setCorrigiendo] = useState(false)

  if (!empresa || empresa.status === 'approved') return null

  if (empresa.status === 'rejected') {
    return (
      <>
        <Alert
          className="aviso-revision"
          type="error"
          showIcon
          title="Tu empresa no fue aprobada"
          description={esOwner
            ? `Motivo: ${empresa.rejection_reason ?? 'sin especificar'}. Corrige tus datos y solicita una nueva revisión.`
            : `Motivo: ${empresa.rejection_reason ?? 'sin especificar'}. El responsable de la empresa puede corregir los datos y pedir otra revisión.`}
          action={esOwner && (
            <Button size="small" type="primary" danger onClick={() => setCorrigiendo(true)}>
              Corregir y reenviar
            </Button>
          )}
        />
        {esOwner && (
          <SolicitarRevision empresa={empresa} abierto={corrigiendo} onCerrar={() => setCorrigiendo(false)} />
        )}
      </>
    )
  }

  return (
    <Alert
      className="aviso-revision"
      type="info"
      showIcon
      title="Tu empresa está en revisión"
      description="Un administrador la revisará pronto. Mientras tanto puedes completar tu perfil e invitar a tu equipo, pero aún no podrás publicar ofertas."
    />
  )
}

// Avisos de roles internos. Por ahora viven aquí; pasarán a Notificaciones cuando exista.
//   - Al miembro sin rol: que espere a que se lo asignen.
//   - A quien puede asignar roles: cuántos miembros siguen sin rol.
function AvisoRol({ miembro }) {
  if (!miembro) return null

  if (miembro.waiting_for_role) {
    return (
      <Alert
        className="aviso-revision aviso-rol"
        type="info"
        showIcon
        title="Esperando a que te asignen un rol"
        description="Ya eres parte del equipo, pero todavía no tienes un rol. Mientras tanto solo puedes ver el Dashboard y el perfil de la empresa. Cuando te asignen uno, aparecerán las demás pantallas."
      />
    )
  }

  const pendientes = miembro.members_without_role ?? 0
  if (pendientes === 0) return null

  return (
    <Alert
      className="aviso-revision aviso-rol"
      type="warning"
      showIcon
      title={pendientes === 1 ? 'Hay 1 miembro sin rol' : `Hay ${pendientes} miembros sin rol`}
      description="No pueden hacer nada en la plataforma hasta que les asignes un rol."
      action={<Link to="/empresa/equipo"><Button size="small" type="primary">Asignar roles</Button></Link>}
    />
  )
}

// La barra lateral se puede minimizar a solo iconos (pedido de los revisores). La preferencia se
// guarda en el navegador para que se mantenga al cambiar de página o recargar.
const CLAVE_SIDEBAR = 'sidebarColapsada'

const IconColapsar = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="M9 4v16" />
    <path d="M15 10l-2 2 2 2" />
  </svg>
)

function DashboardLayout({ rol }) {
  const config = DASHBOARDS[rol]
  const { contexto, sinLeer, error, limpiarError } = config.useDatos()
  const { user } = useAuth()
  const { pathname } = useLocation()
  // Enlaces visibles para este usuario (sin `mostrar` = visible para todos).
  const menu = config.menu.filter((item) => !item.mostrar || item.mostrar(user))
  const actual = menu.find((item) => item.to === pathname)
  // Una página del menú que este usuario no tiene (escribió la URL o le quitaron el permiso):
  // vuelve al inicio de su panel.
  // Mensajes (ícono de la barra superior), si el rol lo tiene y el usuario puede verlo.
  const mensajes = config.mensajes && (!config.mensajes.mostrar || config.mensajes.mostrar(user)) ? config.mensajes : null
  const sinAcceso = (!actual && config.menu.some((item) => item.to === pathname))
    || (config.mensajes?.to === pathname && !mensajes)
  // Subpáginas (p. ej. /admin/empresas/5) llevan el título de su sección.
  const seccion = menu.find((item) => pathname.startsWith(`${item.to}/`))
  const [colapsada, setColapsada] = useState(() => localStorage.getItem(CLAVE_SIDEBAR) === '1')

  function alternarSidebar() {
    setColapsada((antes) => {
      localStorage.setItem(CLAVE_SIDEBAR, antes ? '0' : '1')
      return !antes
    })
  }

  return (
    <div className={`${config.clase}${colapsada ? ' sidebar-colapsada' : ''}`}>
      <aside className="sidebar">
        <header className="marca">
          <Logo />
        </header>

        <nav aria-label={config.navLabel}>
          {menu.map((item) => (
            // Con la barra minimizada solo se ven los iconos: el nombre aparece al pasar el cursor.
            <Tooltip key={item.to} title={colapsada ? item.texto : null} placement="right">
              <NavLink
                to={item.to}
                aria-label={colapsada ? item.texto : undefined}
                className={({ isActive }) => (isActive ? 'activo' : '')}
              >
                {item.icono}
                <span className="sidebar-texto">{item.texto}</span>
                <Insignia valor={typeof item.insignia === 'function' ? item.insignia(contexto) : item.insignia && sinLeer} />
              </NavLink>
            </Tooltip>
          ))}
        </nav>

        <Tooltip title={colapsada ? 'Mostrar menú' : null} placement="right">
          <button
            type="button"
            className="sidebar-alternar"
            onClick={alternarSidebar}
            aria-expanded={!colapsada}
            aria-label={colapsada ? 'Mostrar menú' : 'Ocultar menú'}
          >
            <IconColapsar />
            <span className="sidebar-texto">Ocultar menú</span>
          </button>
        </Tooltip>
      </aside>

      <section className="area">
        <header className="barra">
          <h1>{actual?.titulo ?? config.otrosTitulos?.[pathname] ?? seccion?.titulo ?? config.tituloPorDefecto}</h1>
          <div className="barra-acciones">
            {mensajes && (
              <Tooltip title="Mensajes">
                <NavLink
                  to={mensajes.to}
                  aria-label={sinLeer > 0 ? `Mensajes (${sinLeer} sin leer)` : 'Mensajes'}
                  className={({ isActive }) => `barra-mensajes${isActive ? ' activo' : ''}`}
                >
                  <IconMensajes />
                  <Insignia valor={sinLeer} />
                </NavLink>
              </Tooltip>
            )}
            <MenuUsuario perfilRuta={config.perfilRuta} enlaces={config.enlacesUsuario} />
          </div>
        </header>

        <section className="contenido">
          {error && (
            <p className="admin-error" role="alert">
              {error}
              <button type="button" onClick={limpiarError} aria-label="Cerrar error">×</button>
            </p>
          )}
          {rol === 'company' && (
            <>
              <AvisoRevisionEmpresa empresa={user?.company_member?.company} esOwner={user?.company_member?.is_owner} />
              {/* El aviso de rol (esperar uno o asignarlos) solo en el Dashboard, para no repetirlo en cada pantalla. */}
              {pathname === '/empresa/dashboard' && <AvisoRol miembro={user?.company_member} />}
            </>
          )}
          {sinAcceso ? <Navigate to={menu[0].to} replace /> : <Outlet context={contexto} />}
        </section>
      </section>

      {/* Aquí se montan los modales (ModalApp): dentro de .dashboard para que les lleguen sus
          estilos, pero en un contenedor aparte, porque Ant Design le bloquea el scroll (ancho y
          overflow) al contenedor del modal, y hacerlo sobre .dashboard descuadraba la barra lateral.
          Va con position: absolute para quedar fuera de la cuadrícula (con display: contents sus
          hijos contaban como celdas y agregaban una fila); la máscara y el modal son fixed. */}
      <div id="modales-dashboard" style={{ position: 'absolute', top: 0, left: 0, width: 0, height: 0 }} />

      {/* Asistente de IA simulado (demo): botón flotante en los tres roles. */}
      <AgenteIA rol={rol} user={user} contexto={contexto} />
    </div>
  )
}

export default DashboardLayout
