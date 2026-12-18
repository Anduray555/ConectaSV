// Permisos de los roles internos de empresa (mismos nombres que App\Support\CompanyPermission).
// El backend manda los del usuario en user.company_member.permissions (el owner los tiene todos).
// Aquí solo se usan para mostrar u ocultar menús y botones: la protección real está en la API.
// REGLA: cada pantalla o función nueva de empresa lleva sus permisos aquí y en CompanyPermission.

export const PERMISO = {
  EDITAR_EMPRESA: 'company.edit',
  VER_OFERTAS: 'offers.view',
  BORRADORES: 'offers.draft',
  PUBLICAR: 'offers.publish',
  ELIMINAR_BORRADORES: 'offers.delete',
  VER_CANDIDATOS: 'applications.view',
  GESTIONAR_CANDIDATOS: 'applications.manage',
  VER_ENTREVISTAS: 'interviews.view',
  GESTIONAR_ENTREVISTAS: 'interviews.manage',
  VER_APUNTES: 'notes.view',
  CREAR_APUNTES: 'notes.create',
  EDITAR_APUNTES: 'notes.update',
  BORRAR_APUNTES: 'notes.delete',
  VER_SEGUIMIENTO: 'tracking.view',
  GESTIONAR_TAREAS: 'tracking.tasks',
  VALIDAR_SEGUIMIENTO: 'tracking.validate',
  REPORTES_SEGUIMIENTO: 'tracking.reports',
  VER_DOCUMENTOS: 'documents.view',
  GESTIONAR_DOCUMENTOS: 'documents.manage',
  VER_MENSAJES: 'messages.view',
  ENVIAR_MENSAJES: 'messages.send',
  INVITAR: 'team.invite',
  ASIGNAR_ROLES: 'team.assign',
  GESTIONAR_ROLES: 'team.roles',
}

export const PERMISOS_EQUIPO = [PERMISO.INVITAR, PERMISO.ASIGNAR_ROLES, PERMISO.GESTIONAR_ROLES]

/** ¿El usuario de empresa tiene el permiso? */
export const tienePermiso = (user, permiso) => Boolean(user?.company_member?.permissions?.includes(permiso))

/** ¿Tiene al menos uno de los permisos? */
export const tieneAlguno = (user, permisos) => permisos.some((p) => tienePermiso(user, p))

/** Miembro sin rol: solo ve Dashboard y Perfil de empresa. */
export const esperaRol = (user) => Boolean(user?.company_member?.waiting_for_role)

// Lo que cada permiso necesita (igual que en el backend): al marcar "Publicar" se marca "Ver ofertas".
const REQUIERE = {
  [PERMISO.BORRADORES]: PERMISO.VER_OFERTAS,
  [PERMISO.PUBLICAR]: PERMISO.VER_OFERTAS,
  [PERMISO.ELIMINAR_BORRADORES]: PERMISO.VER_OFERTAS,
  [PERMISO.GESTIONAR_CANDIDATOS]: PERMISO.VER_CANDIDATOS,
  [PERMISO.GESTIONAR_ENTREVISTAS]: PERMISO.VER_ENTREVISTAS,
  // Los apuntes se ven dentro de la pestaña Entrevistas.
  [PERMISO.VER_APUNTES]: PERMISO.VER_ENTREVISTAS,
  [PERMISO.CREAR_APUNTES]: PERMISO.VER_APUNTES,
  [PERMISO.EDITAR_APUNTES]: PERMISO.VER_APUNTES,
  [PERMISO.BORRAR_APUNTES]: PERMISO.VER_APUNTES,
  [PERMISO.GESTIONAR_TAREAS]: PERMISO.VER_SEGUIMIENTO,
  [PERMISO.VALIDAR_SEGUIMIENTO]: PERMISO.VER_SEGUIMIENTO,
  [PERMISO.REPORTES_SEGUIMIENTO]: PERMISO.VER_SEGUIMIENTO,
  [PERMISO.GESTIONAR_DOCUMENTOS]: PERMISO.VER_DOCUMENTOS,
  [PERMISO.ENVIAR_MENSAJES]: PERMISO.VER_MENSAJES,
}

/**
 * Ajusta una selección de permisos del formulario de roles: agrega lo que se requiere y, si
 * se desmarca un permiso base (p. ej. "Ver ofertas"), quita los que dependen de él.
 * Las dependencias se encadenan: "Crear apuntes" -> "Ver apuntes" -> "Ver entrevistas".
 */
export function ajustarPermisos(anteriores, nuevos) {
  // Quitar: lo desmarcado y, en cadena, todo lo que dependía de ello.
  const quitados = new Set(anteriores.filter((p) => !nuevos.includes(p)))
  let resultado = [...nuevos]
  let cambio = true
  while (cambio) {
    cambio = false
    resultado = resultado.filter((p) => {
      if (!quitados.has(REQUIERE[p])) return true
      quitados.add(p)
      cambio = true
      return false
    })
  }
  // Agregar: lo que requiere cada permiso marcado (el bucle avanza sobre lo que se va agregando).
  for (let i = 0; i < resultado.length; i++) {
    const requerido = REQUIERE[resultado[i]]
    if (requerido && !resultado.includes(requerido)) resultado.push(requerido)
  }
  return resultado
}
