export const HOME_BY_ROLE = {
  student: '/dashboard/inicio',
  company: '/empresa/dashboard',
  admin: '/admin/dashboard',
};

export const homeFor = (role) => HOME_BY_ROLE[role] ?? '/';

// El backend devuelve el rol en inglés ("student"); en la interfaz se muestra en español.
export const ROLE_LABEL = {
  student: 'Estudiante',
  company: 'Empresa',
  admin: 'Administrador',
};

export const roleLabel = (role) => ROLE_LABEL[role] ?? role;

// Rol GLOBAL dentro de la empresa (company_member.role). Lo que puede hacer un miembro lo dice
// su rol interno (company_member.team_role); sin rol interno se muestra "Miembro".
export const COMPANY_ROLE_LABEL = {
  owner: 'Propietario',
  member: 'Miembro',
};

export const companyRoleLabel = (role) => COMPANY_ROLE_LABEL[role] ?? role;

// Lo que se muestra como "rol" de un miembro: Propietario, el nombre de su rol interno o Miembro.
// Sirve para user.company_member y para los miembros de la lista de Equipo.
export const memberRoleLabel = (member) =>
  member?.is_owner ? COMPANY_ROLE_LABEL.owner : member?.team_role?.name ?? COMPANY_ROLE_LABEL.member;
