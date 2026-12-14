import api from './client'

// Equipo de la empresa. Ver miembros: cualquier permiso de Equipo; activar/desactivar:
// "Invitar y desactivar miembros"; asignar rol: "Asignar roles". El backend responde 403 si no.
export const companyMembersApi = {
  // [{ id, user_id, full_name, email, phone, avatar_url, role: 'owner'|'member',
  //    team_role: { id, name } | null, is_owner, is_active, joined_at, manageable }]
  // manageable: si quien consulta le puede cambiar el rol o desactivarlo.
  list: () => api.get('/company/members').then((r) => r.data.data),

  // Desactivar (false) cierra todas las sesiones de esa persona. Devuelve el miembro actualizado.
  updateStatus: (id, isActive) =>
    api.patch(`/company/members/${id}/status`, { is_active: isActive }).then((r) => r.data.data),

  // teamRoleId null = vuelve a "Miembro" (sin rol). Devuelve el miembro actualizado.
  updateRole: (id, teamRoleId) =>
    api.patch(`/company/members/${id}/role`, { team_role_id: teamRoleId }).then((r) => r.data.data),
}

// Roles internos de la empresa.
export const companyRolesApi = {
  // { roles: [{ id, name, permissions, members_count, editable }], catalogo: [{ screen, permissions: [{ key, label }] }] }
  list: () => api.get('/company/roles').then((r) => ({ roles: r.data.data, catalogo: r.data.permissions })),
  // data: { name, permissions: [...] }
  create: (data) => api.post('/company/roles', data).then((r) => r.data.data),
  update: (id, data) => api.put(`/company/roles/${id}`, data).then((r) => r.data.data),
  remove: (id) => api.delete(`/company/roles/${id}`),
}
