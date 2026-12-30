// Envoltorio común: cada ícono solo aporta sus <path> como "children"
function Icono({ children }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  )
}

// Casa: pantalla de Inicio del estudiante.
export const IconInicio = () => (
  <Icono>
    <path d="M5 12l-2 0l9 -9l9 9l-2 0" />
    <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-7" />
    <path d="M10 21v-6h4v6" />
  </Icono>
)

export const IconExplorar = () => (
  <Icono>
    <path d="M4 6l16 0" />
    <path d="M4 12l10 0" />
    <path d="M4 18l14 0" />
  </Icono>
)

export const IconMensajes = () => (
  <Icono>
    <path d="M8 9h8" />
    <path d="M8 13h6" />
    <path d="M18 4a3 3 0 0 1 3 3v8a3 3 0 0 1 -3 3h-5l-5 3v-3h-2a3 3 0 0 1 -3 -3v-8a3 3 0 0 1 3 -3h12z" />
  </Icono>
)

export const IconDocumentos = () => (
  <Icono>
    <path d="M14 3v4a1 1 0 0 0 1 1h4" />
    <path d="M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2z" />
    <path d="M9 9l1 0" />
    <path d="M9 13l6 0" />
    <path d="M9 17l6 0" />
  </Icono>
)

export const IconPerfil = () => (
  <Icono>
    <path d="M8 7a4 4 0 1 0 8 0a4 4 0 0 0 -8 0" />
    <path d="M6 21v-2a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4v2" />
  </Icono>
)

export const IconBuscar = () => (
  <Icono>
    <path d="M10 10m-7 0a7 7 0 1 0 14 0a7 7 0 1 0 -14 0" />
    <path d="M21 21l-6 -6" />
  </Icono>
)

export const IconPin = () => (
  <Icono>
    <path d="M9 11a3 3 0 1 0 6 0a3 3 0 0 0 -6 0" />
    <path d="M17.657 16.657l-4.243 4.243a2 2 0 0 1 -2.827 0l-4.244 -4.243a8 8 0 1 1 11.314 0z" />
  </Icono>
)

// Modalidades de una oferta (selector del formulario de oferta, como en la plantilla de modales).
export const IconPresencial = () => (
  <Icono>
    <path d="M3 21l18 0" />
    <path d="M5 21v-14l8 -4v18" />
    <path d="M19 21v-10l-6 -4" />
    <path d="M9 9l0 .01" />
    <path d="M9 12l0 .01" />
    <path d="M9 15l0 .01" />
    <path d="M9 18l0 .01" />
  </Icono>
)

export const IconHibrido = () => (
  <Icono>
    <path d="M4 9h16l-3 -3" />
    <path d="M20 15h-16l3 3" />
  </Icono>
)

export const IconRemoto = () => (
  <Icono>
    <path d="M3 19l18 0" />
    <path d="M5 6a1 1 0 0 1 1 -1h12a1 1 0 0 1 1 1v8a1 1 0 0 1 -1 1h-12a1 1 0 0 1 -1 -1l0 -8" />
  </Icono>
)

export const IconEnviar = () => (
  <Icono>
    <path d="M10 14l11 -11" />
    <path d="M21 3l-6.5 18a.55 .55 0 0 1 -1 0l-3.5 -7l-7 -3.5a.55 .55 0 0 1 0 -1l18 -6.5" />
  </Icono>
)

export const IconCarta = () => (
  <Icono>
    <path d="M3 7a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v10a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-10" />
    <path d="M3 7l9 6l9 -6" />
  </Icono>
)

export const IconProyecto = () => (
  <Icono>
    <path d="M9 5h-2a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-12a2 2 0 0 0 -2 -2h-2" />
    <path d="M9 3m0 2a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v0a2 2 0 0 1 -2 2h-2a2 2 0 0 1 -2 -2z" />
    <path d="M9 12l6 0" />
    <path d="M9 16l6 0" />
  </Icono>
)

// Lista con marcas: pestaña Seguimiento (avance del servicio social).
export const IconSeguimiento = () => (
  <Icono>
    <path d="M3.5 5.5l1.5 1.5l2.5 -2.5" />
    <path d="M3.5 11.5l1.5 1.5l2.5 -2.5" />
    <path d="M3.5 17.5l1.5 1.5l2.5 -2.5" />
    <path d="M11 6l9 0" />
    <path d="M11 12l9 0" />
    <path d="M11 18l9 0" />
  </Icono>
)

export const IconCalendario = () => (
  <Icono>
    <path d="M4 7a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12" />
    <path d="M16 3v4" />
    <path d="M8 3v4" />
    <path d="M4 11h16" />
    <path d="M11 15h1" />
    <path d="M12 15v3" />
  </Icono>
)

// Calendario con la cuadrícula del mes (pantalla Calendario; IconCalendario queda para Entrevistas).
export const IconCalendarioMes = () => (
  <Icono>
    <path d="M4 7a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12" />
    <path d="M16 3v4" />
    <path d="M8 3v4" />
    <path d="M4 11h16" />
    <path d="M8 15h.01" />
    <path d="M12 15h.01" />
    <path d="M16 15h.01" />
    <path d="M8 18h.01" />
    <path d="M12 18h.01" />
  </Icono>
)

// Cámara: unirse a una entrevista virtual.
export const IconVideo = () => (
  <Icono>
    <path d="M15 10l4.553 -2.276a1 1 0 0 1 1.447 .894v6.764a1 1 0 0 1 -1.447 .894l-4.553 -2.276v-4z" />
    <path d="M3 8a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2z" />
  </Icono>
)

// Detalle del candidato (Entrevistas): entrevista realizada, abrir, agregar y apunte.
export const IconRealizada = () => (
  <Icono>
    <path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0" />
    <path d="M9 12l2 2l4 -4" />
  </Icono>
)

export const IconDerecha = () => (
  <Icono>
    <path d="M9 6l6 6l-6 6" />
  </Icono>
)

export const IconMas = () => (
  <Icono>
    <path d="M12 5v14" />
    <path d="M5 12h14" />
  </Icono>
)

export const IconApunte = () => (
  <Icono>
    <path d="M13 20l7 -7" />
    <path d="M13 20v-6a1 1 0 0 1 1 -1h6v-7a2 2 0 0 0 -2 -2h-12a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h7" />
    <path d="M8 9h8" />
  </Icono>
)

// Tres puntos: menú con más acciones de una fila.
export const IconMasOpciones = () => (
  <Icono>
    <path d="M12 5h.01" />
    <path d="M12 12h.01" />
    <path d="M12 19h.01" />
  </Icono>
)

export const IconLogOut = () => (
  <Icono>
    <path stroke="none" d="M0 0h24v24H0z" fill="none" />
    <path d="M14 8v-2a2 2 0 0 0 -2 -2h-7a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h7a2 2 0 0 0 2 -2v-2" />
    <path d="M9 12h12l-3 -3" />
    <path d="M18 15l3 -3" />
  </Icono>
)

// Tabler "building": para "Perfil Empresa" (menú de usuario) y "Empresas" del admin.
export const IconEmpresa = () => (
  <Icono>
    <path d="M3 21l18 0" />
    <path d="M9 8l1 0" />
    <path d="M9 12l1 0" />
    <path d="M9 16l1 0" />
    <path d="M14 8l1 0" />
    <path d="M14 12l1 0" />
    <path d="M14 16l1 0" />
    <path d="M5 21v-16a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v16" />
  </Icono>
)

// Tabler "users-group": para "Reclutadores" (equipo de la empresa).
export const IconEquipo = () => (
  <Icono>
    <path d="M10 13a2 2 0 1 0 4 0a2 2 0 0 0 -4 0" />
    <path d="M8 21v-1a2 2 0 0 1 2 -2h4a2 2 0 0 1 2 2v1" />
    <path d="M15 5a2 2 0 1 0 4 0a2 2 0 0 0 -4 0" />
    <path d="M17 10h2a2 2 0 0 1 2 2v1" />
    <path d="M5 5a2 2 0 1 0 4 0a2 2 0 0 0 -4 0" />
    <path d="M3 13v-1a2 2 0 0 1 2 -2h2" />
  </Icono>
)

// Catálogos (pila de capas)
export const IconCatalogo = () => (
  <Icono>
    <path d="M12 4l-8 4l8 4l8 -4l-8 -4" />
    <path d="M4 12l8 4l8 -4" />
    <path d="M4 16l8 4l8 -4" />
  </Icono>
)

// Asistente de IA (robot con antena)
export const IconAgente = () => (
  <Icono>
    <path d="M6 6a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v4a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2z" />
    <path d="M12 2v2" />
    <path d="M9 12v9" />
    <path d="M15 12v9" />
    <path d="M5 16l4 -2" />
    <path d="M15 14l4 2" />
    <path d="M9 18h6" />
    <path d="M10 8v.01" />
    <path d="M14 8v.01" />
  </Icono>
)
