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
  [PERMISO.GESTIONAR_DOCUMENTOS]: PERMISO.VER_DOCUMENTOS,
  [PERMISO.ENVIAR_MENSAJES]: PERMISO.VER_MENSAJES,
}

/**
 * Ajusta una selección de permisos del formulario de roles: agrega lo que se requiere y, si
 * se desmarca un permiso base (p. ej. "Ver ofertas"), quita los que dependen de él.
 */
export function ajustarPermisos(anteriores, nuevos) {
  const quitados = anteriores.filter((p) => !nuevos.includes(p))
  let resultado = nuevos.filter((p) => !quitados.includes(REQUIERE[p]))
  resultado.forEach((p) => {
    if (REQUIERE[p] && !resultado.includes(REQUIERE[p])) resultado = [...resultado, REQUIERE[p]]
  })
  return resultado
}
