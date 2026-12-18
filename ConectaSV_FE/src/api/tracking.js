import api from './client'

// Seguimiento del servicio social (DECISIONES.md › Seguimiento).
// tracking_type: 'time_log' (bitácora de horas) | 'deliverables' (entregables).

// Empresa (permiso tracking.view). Cada proyecto es una oferta de servicio social:
//   { id, title, status, tracking_type, modality, total_hours, hours_per_week, start_date, end_date,
//     slots, students_count, finished_count }
// El detalle agrega students: [{ application_id, state: 'selected'|'finished', selected_at, name,
//   avatar_url, email, university: { id, name, short_name }, career: { id, name } }]
export const companyTrackingApi = {
  list: () => api.get('/company/tracking').then((r) => r.data.data),
  show: (offerId) => api.get(`/company/tracking/${offerId}`).then((r) => r.data.data),
}

// Estudiante: sus servicios sociales (donde lo seleccionaron o ya finalizó).
//   [{ application_id, state, selected_at, offer: { ...oferta como en Explorar, con company } }]
export const studentTrackingApi = {
  list: () => api.get('/student/tracking').then((r) => r.data.data),
}
