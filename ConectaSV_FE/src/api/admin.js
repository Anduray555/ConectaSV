import api from './client'

// Endpoints del panel de administración (requieren sesión con rol admin).
// `signal` permite cancelar la petición si la pantalla se desmonta o cambian los filtros.
export const adminApi = {
  // Totales del panel y últimos registros.
  summary: ({ signal } = {}) => api.get('/admin/summary', { signal }).then((r) => r.data),

  // params: { search, role: 'student'|'company', status: 'active'|'suspended', page, per_page }
  users: (params, { signal } = {}) => api.get('/admin/users', { params, signal }).then((r) => r.data),

  // Datos completos para el formulario de edición (AdminUserDetailResource).
  user: (id, { signal } = {}) => api.get(`/admin/users/${id}`, { signal }).then((r) => r.data.data),

  // Crea un estudiante o una empresa (role: 'student' | 'company'). Sin contraseña: el usuario
  // recibe un correo para crearla. Devuelve { data: usuario, email_sent }.
  createUser: (data) => api.post('/admin/users', data).then((r) => r.data),

  // Edita datos personales y los del perfil o la empresa (si es owner). Devuelve el usuario.
  updateUser: (id, data) => api.put(`/admin/users/${id}`, data).then((r) => r.data.data),

  // Activa (true) o suspende (false). Suspender cierra todas las sesiones del usuario.
  updateStatus: (id, isActive) =>
    api.patch(`/admin/users/${id}/status`, { is_active: isActive }).then((r) => r.data.data),

  // Revisión de empresas. params: { status: 'pending'|'approved'|'rejected', search, page, per_page }
  companies: (params, { signal } = {}) => api.get('/admin/companies', { params, signal }).then((r) => r.data),

  // decision: 'approved' | 'rejected'. Al rechazar, `reason` es obligatorio.
  // Devuelve { data: empresa, email_sent }: email_sent indica si salió el correo al owner.
  reviewCompany: (id, decision, reason) =>
    api.patch(`/admin/companies/${id}/review`, { decision, reason }).then((r) => r.data),

  // Detalle de una empresa: { data: empresa, roles, members, permissions: catálogo }.
  company: (id, { signal } = {}) => api.get(`/admin/companies/${id}`, { signal }).then((r) => r.data),

  // Roles internos de una empresa. data: { name, permissions: [...] }
  createCompanyRole: (companyId, data) => api.post(`/admin/companies/${companyId}/roles`, data).then((r) => r.data.data),
  updateCompanyRole: (companyId, roleId, data) => api.put(`/admin/companies/${companyId}/roles/${roleId}`, data).then((r) => r.data.data),
  removeCompanyRole: (companyId, roleId) => api.delete(`/admin/companies/${companyId}/roles/${roleId}`),

  // Miembros de una empresa. teamRoleId null = "Miembro" (sin rol).
  updateCompanyMemberRole: (companyId, memberId, teamRoleId) =>
    api.patch(`/admin/companies/${companyId}/members/${memberId}/role`, { team_role_id: teamRoleId }).then((r) => r.data.data),
  updateCompanyMemberStatus: (companyId, memberId, isActive) =>
    api.patch(`/admin/companies/${companyId}/members/${memberId}/status`, { is_active: isActive }).then((r) => r.data.data),

  // Pasa la propiedad a otro miembro (el anterior queda como Miembro). Devuelve el detalle completo.
  transferCompanyOwnership: (companyId, memberId) =>
    api.post(`/admin/companies/${companyId}/owner`, { member_id: memberId }).then((r) => r.data),
}
