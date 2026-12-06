import { useEffect, useRef, useState } from 'react'
import { IconAgente, IconEnviar } from '../../assets/icons/dashboard/Iconos'

// Asistente de IA SIMULADO (demo para la presentación): no llama a ningún modelo.
// Responde con textos fijos según el rol y unas palabras clave; algunas respuestas usan
// datos reales de la sesión (tags del estudiante, estado de la empresa, pendientes del admin).
// Cuando exista un agente real, solo hay que reemplazar responder() por una llamada a la API.

const ESPERA_MS = 900 // "escribiendo..." antes de cada respuesta

const SALUDO = {
  student: 'Puedo ayudarte a encontrar oportunidades y a mejorar tu perfil.',
  company: 'Puedo ayudarte con tus ofertas, candidatos y reclutadores.',
  admin: 'Puedo resumirte lo pendiente y guiarte en el panel.',
}

// Cada regla: palabras clave (sin tildes, en minúsculas) y la respuesta (texto o función).
// `sugerencia` es el texto del botón rápido que dispara esa regla.
const REGLAS = {
  student: [
    {
      sugerencia: '¿Qué oportunidades me recomiendas?',
      claves: ['recomien', 'oferta', 'oportunidad', 'empleo', 'trabajo'],
      respuesta: ({ user }) => {
        const tags = (user?.student_profile?.tags ?? []).map((t) => t.name)
        const carrera = user?.student_profile?.career?.name
        if (!tags.length) {
          return 'Aún no tienes habilidades en tu perfil. Agrégalas en Mi Perfil y te recomendaré oportunidades que coincidan con ellas.'
        }
        return `Con tus habilidades (${tags.slice(0, 4).join(', ')}${tags.length > 4 ? '…' : ''})${carrera ? ` y tu carrera en ${carrera}` : ''}, te mostraré primero las ofertas que pidan esas habilidades. En cuanto las empresas publiquen, aparecerán en Explorar ordenadas por compatibilidad.`
      },
    },
    {
      sugerencia: '¿Cómo mejoro mi perfil?',
      claves: ['perfil', 'mejor', 'foto', 'habilidad'],
      respuesta: ({ user }) => {
        const pasos = []
        if (!user?.avatar_url) pasos.push('sube una foto de perfil')
        if ((user?.student_profile?.tags ?? []).length < 5) pasos.push('agrega al menos 5 habilidades')
        if (!(user?.student_profile?.interests ?? []).length) pasos.push('marca qué tipo de oportunidades buscas')
        return pasos.length
          ? `Te sugiero: ${pasos.join(', ')}. Un perfil completo aparece mejor posicionado para las empresas.`
          : '¡Tu perfil se ve completo! Mantén tus habilidades al día cuando aprendas algo nuevo.'
      },
    },
    {
      sugerencia: '¿Cómo funciona el servicio social?',
      claves: ['servicio', 'social', 'horas', 'bitacora'],
      respuesta: 'Cuando una institución te acepta en una plaza de servicio social, en Documentos SS podrás descargar los formatos, subir tus bitácoras y llevar el control de tus horas.',
    },
    {
      sugerencia: '¿Cómo me postulo?',
      claves: ['postul', 'aplicar', 'aplico'],
      respuesta: 'Abre una oferta en Explorar y presiona "Aplicar". La empresa revisa tu perfil y, si te selecciona, te escribe por Mensajes.',
    },
  ],
  company: [
    {
      sugerencia: '¿Cómo publico una oferta?',
      claves: ['public', 'oferta', 'vacante'],
      respuesta: ({ user }) => {
        const estado = user?.company_member?.company?.status
        if (estado === 'pending') return 'Tu empresa todavía está en revisión. Cuando un administrador la apruebe podrás publicar desde Mis Ofertas; mientras tanto, completa tu perfil e invita a tu equipo.'
        if (estado === 'rejected') return 'Tu empresa fue rechazada. Corrige los datos desde el aviso rojo y solicita una nueva revisión; después podrás publicar.'
        return 'Ve a Mis Ofertas → Nueva oferta. Define el tipo (empleo, práctica o servicio social), las horas, las fechas, los cupos y las habilidades que buscas: con ellas calculo la compatibilidad de los candidatos.'
      },
    },
    {
      sugerencia: '¿Cómo invito a reclutadores?',
      claves: ['invit', 'reclutador', 'equipo'],
      respuesta: ({ user }) => (user?.company_member?.is_owner
        ? 'En Reclutadores escribe el correo de cada persona. Les llegará un enlace para crear su cuenta dentro de tu empresa.'
        : 'Solo el responsable de la empresa puede invitar reclutadores. Pídeselo a él.'),
    },
    {
      sugerencia: 'Consejos para una buena oferta',
      claves: ['consejo', 'buena', 'tip', 'atraer'],
      respuesta: 'Un título claro, 3 a 6 habilidades concretas, el horario real y si es remoto o presencial. Las ofertas con habilidades bien definidas reciben candidatos más compatibles.',
    },
  ],
  admin: [
    {
      sugerencia: '¿Qué tengo pendiente?',
      claves: ['pendiente', 'resumen', 'hoy', 'revisar'],
      respuesta: ({ contexto }) => {
        const r = contexto?.datos?.resumen
        if (!r) return 'Todavía estoy cargando el resumen. Inténtalo en unos segundos.'
        const partes = []
        if (r.empresasPendientes) partes.push(`${r.empresasPendientes} ${r.empresasPendientes === 1 ? 'empresa espera' : 'empresas esperan'} aprobación (menú Empresas)`)
        if (r.suspendidos) partes.push(`${r.suspendidos} ${r.suspendidos === 1 ? 'cuenta suspendida' : 'cuentas suspendidas'}`)
        return partes.length ? `Tienes: ${partes.join('; ')}.` : 'No tienes nada pendiente. ¡Todo al día!'
      },
    },
    {
      sugerencia: '¿Cómo creo un usuario?',
      claves: ['crear', 'usuario', 'nuevo'],
      respuesta: 'En Usuarios presiona "+ Nuevo usuario". Elige estudiante o empresa y completa sus datos; le llegará un correo para crear su contraseña.',
    },
    {
      sugerencia: '¿Cómo agrego una carrera?',
      claves: ['carrera', 'universidad', 'catalogo', 'sector', 'tag'],
      respuesta: 'En Catálogos → Universidades y carreras, elige la universidad y presiona "+ Agregar carrera". Aparecerá de inmediato en el registro de estudiantes.',
    },
  ],
}

const NO_ENTIENDO = 'Soy un asistente de demostración y todavía no sé responder eso. Prueba con una de las sugerencias.'

const normalizar = (texto) => texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

function responder(rol, texto, datos) {
  const t = normalizar(texto)
  const regla = (REGLAS[rol] ?? []).find((r) => r.claves.some((c) => t.includes(c)))
  if (!regla) return NO_ENTIENDO
  return typeof regla.respuesta === 'function' ? regla.respuesta(datos) : regla.respuesta
}

function AgenteIA({ rol, user, contexto }) {
  const [abierto, setAbierto] = useState(false)
  const [texto, setTexto] = useState('')
  const [escribiendo, setEscribiendo] = useState(false)
  const [mensajes, setMensajes] = useState(() => [
    { id: 0, deAgente: true, texto: `¡Hola${user?.first_name ? `, ${user.first_name}` : ''}! Soy el asistente de ConectaSV. ${SALUDO[rol] ?? ''}` },
  ])
  const lista = useRef(null)
  const temporizador = useRef(null)

  // Baja al último mensaje.
  useEffect(() => {
    lista.current?.scrollTo({ top: lista.current.scrollHeight, behavior: 'smooth' })
  }, [mensajes, escribiendo, abierto])

  useEffect(() => () => clearTimeout(temporizador.current), [])

  function enviar(pregunta) {
    const limpia = pregunta.trim()
    if (!limpia || escribiendo) return
    setMensajes((m) => [...m, { id: m.length, deAgente: false, texto: limpia }])
    setTexto('')
    setEscribiendo(true)
    temporizador.current = setTimeout(() => {
      setMensajes((m) => [...m, { id: m.length, deAgente: true, texto: responder(rol, limpia, { user, contexto }) }])
      setEscribiendo(false)
    }, ESPERA_MS)
  }

  const sugerencias = (REGLAS[rol] ?? []).map((r) => r.sugerencia)

  return (
    <div className="agente">
      {abierto && (
        <section className="agente-panel" role="dialog" aria-label="Asistente de ConectaSV">
          <header>
            <span className="agente-avatar"><IconAgente /></span>
            <div>
              <strong>Asistente ConectaSV</strong>
              <small><i className="agente-punto" /> En línea · demostración</small>
            </div>
            <button type="button" onClick={() => setAbierto(false)} aria-label="Cerrar asistente">×</button>
          </header>

          <ol className="agente-mensajes" ref={lista} aria-live="polite">
            {mensajes.map((m) => (
              <li key={m.id} className={m.deAgente ? 'de-agente' : 'de-usuario'}>{m.texto}</li>
            ))}
            {escribiendo && (
              <li className="de-agente agente-escribiendo" aria-label="El asistente está escribiendo">
                <span /><span /><span />
              </li>
            )}
          </ol>

          <menu className="agente-sugerencias">
            {sugerencias.map((s) => (
              <li key={s}>
                <button type="button" disabled={escribiendo} onClick={() => enviar(s)}>{s}</button>
              </li>
            ))}
          </menu>

          <form
            className="agente-form"
            onSubmit={(e) => {
              e.preventDefault()
              enviar(texto)
            }}
          >
            <input
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Escribe tu pregunta..."
              aria-label="Pregunta para el asistente"
              maxLength={300}
            />
            <button type="submit" disabled={!texto.trim() || escribiendo} aria-label="Enviar">
              <IconEnviar />
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        className={`agente-boton ${abierto ? 'abierto' : ''}`}
        onClick={() => setAbierto((a) => !a)}
        aria-expanded={abierto}
        aria-label={abierto ? 'Cerrar asistente' : 'Abrir asistente de IA'}
        title="Asistente de IA"
      >
        <IconAgente />
      </button>
    </div>
  )
}

export default AgenteIA
