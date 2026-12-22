import api from './client'

// Seguimiento del servicio social (DECISIONES.md › Seguimiento).
// tracking_type: 'time_log' (bitácora de horas) | 'deliverables' (entregables).

// Empresa (permiso tracking.view). Cada proyecto es una oferta de servicio social:
//   { id, title, status, tracking_type, modality, total_hours, hours_per_week, start_date, end_date,
//     slots, students_count, finished_count }
// El detalle agrega students: [{ application_id, state: 'selected'|'finished', selected_at, name,
//   avatar_url, email, university, career, validated_hours, submitted_hours }]
export const companyTrackingApi = {
  list: () => api.get('/company/tracking').then((r) => r.data.data),
  show: (offerId) => api.get(`/company/tracking/${offerId}`).then((r) => r.data.data),
}

// Estudiante: sus servicios sociales (donde lo seleccionaron o ya finalizó).
//   [{ application_id, state, selected_at, validated_hours, offer: { ...oferta como en Explorar, con company } }]
export const studentTrackingApi = {
  list: () => api.get('/student/tracking').then((r) => r.data.data),
}

// Bitácora (parte 2). Las dos vistas reciben el mismo "libro":
//   { application_id, state, selected_at, student: { name, email, avatar_url, student_code, university, career },
//     offer: { id, title, company, total_hours, hours_per_week, start_date, end_date },
//     summary: { total_hours, validated_hours, submitted_hours, returned_hours, draft_hours (null para la
//       empresa), remaining_hours, completed },
//     can_log, min_date, max_date,
//     months: [{ month: '2026-12', label, hours, validated_hours, counts: { draft, submitted, validated, returned },
//       can_submit, can_validate, report_ready, logs: [registro] }] }
// registro: { id, work_date, hours, activity, evidence_name, has_file, evidence_link, status, return_comment,
//   submitted_at, reviewed_at, reviewer }
// La empresa no ve los borradores.

// Registro con evidencia: multipart. Al editar va por POST (PHP solo lee archivos de multipart en POST).
function formRegistro(valores) {
  const datos = new FormData()
  datos.append('work_date', valores.work_date)
  datos.append('hours', valores.hours)
  datos.append('activity', valores.activity ?? '')
  datos.append('evidence_link', valores.evidence_link ?? '')
  if (valores.evidence) datos.append('evidence', valores.evidence)
  if (valores.remove_evidence) datos.append('remove_evidence', '1')
  return datos
}

export const studentTimeLogApi = {
  book: (applicationId) => api.get(`/student/tracking/${applicationId}`).then((r) => r.data.data),
  create: (applicationId, valores) => api.post(`/student/tracking/${applicationId}/time-logs`, formRegistro(valores)).then((r) => r.data.data),
  update: (id, valores) => api.post(`/student/time-logs/${id}`, formRegistro(valores)).then((r) => r.data.data),
  remove: (id) => api.delete(`/student/time-logs/${id}`),
  submit: (id) => api.post(`/student/time-logs/${id}/submit`).then((r) => r.data.data), // devuelve el libro
  submitMonth: (applicationId, month) => api.post(`/student/tracking/${applicationId}/months/${month}/submit`).then((r) => r.data.data),
  reportUrl: (applicationId, month) => `/student/tracking/${applicationId}/months/${month}/report`,
  evidenceUrl: (id) => `/student/time-logs/${id}/evidence`,
}

export const companyTimeLogApi = {
  book: (applicationId) => api.get(`/company/tracking/applications/${applicationId}`).then((r) => r.data.data),
  validate: (id) => api.patch(`/company/time-logs/${id}/validate`).then((r) => r.data.data),
  giveBack: (id, comment) => api.patch(`/company/time-logs/${id}/return`, { comment }).then((r) => r.data.data),
  validateMonth: (applicationId, month) => api.post(`/company/tracking/applications/${applicationId}/months/${month}/validate`).then((r) => r.data.data),
  finish: (applicationId) => api.post(`/company/tracking/applications/${applicationId}/finish`).then((r) => r.data.data),
  reportUrl: (applicationId, month) => `/company/tracking/applications/${applicationId}/months/${month}/report`,
  evidenceUrl: (id) => `/company/time-logs/${id}/evidence`,
}

// Entregables (parte 3). El detalle del proyecto (companyTrackingApi.show) trae además:
//   tasks: [{ id, name, description, start_date, end_date, hours, locked (ya tiene entregas),
//     progress: [{ application_id, status, overdue }] }]
// Las dos vistas de un estudiante reciben la misma "carpeta":
//   { application_id, state, selected_at, student, offer (como en la bitácora),
//     summary: { total_hours, assigned_hours, validated_hours, submitted_hours, returned_hours, remaining_hours, completed },
//     tasks: [{ id, name, description, start_date, end_date, hours, status, overdue, can_submit, report_ready,
//       report: { name, uploaded_at } | null, submissions: [entrega] (la más reciente primero) }] }
// status: 'pending' | 'submitted' | 'returned' | 'accepted'
// entrega: { id, version, status, late, comment, has_file, file_name, link, return_comment, created_at, reviewed_at, reviewer }
function formArchivo(valores) {
  const datos = new FormData()
  Object.entries(valores).forEach(([k, v]) => { if (v) datos.append(k, v) })
  return datos
}

export const studentDeliveryApi = {
  book: (applicationId) => api.get(`/student/tracking/${applicationId}/deliveries`).then((r) => r.data.data),
  submit: (applicationId, taskId, valores) => api.post(`/student/tracking/${applicationId}/tasks/${taskId}/submissions`, formArchivo(valores)).then((r) => r.data.data),
  fileUrl: (submissionId) => `/student/submissions/${submissionId}/file`,
  reportUrl: (applicationId, taskId) => `/student/tracking/${applicationId}/tasks/${taskId}/report`,
}

export const companyTaskApi = {
  create: (offerId, valores) => api.post(`/company/tracking/${offerId}/tasks`, valores),
  update: (id, valores) => api.put(`/company/tasks/${id}`, valores),
  remove: (id) => api.delete(`/company/tasks/${id}`),
}

export const companyDeliveryApi = {
  book: (applicationId) => api.get(`/company/tracking/applications/${applicationId}/deliveries`).then((r) => r.data.data),
  accept: (id) => api.patch(`/company/submissions/${id}/accept`).then((r) => r.data.data),
  giveBack: (id, comment) => api.patch(`/company/submissions/${id}/return`, { comment }).then((r) => r.data.data),
  finish: (applicationId) => api.post(`/company/tracking/applications/${applicationId}/deliveries/finish`).then((r) => r.data.data),
  uploadReport: (applicationId, taskId, file) => api.post(`/company/tracking/applications/${applicationId}/tasks/${taskId}/report`, formArchivo({ file })).then((r) => r.data.data),
  removeReport: (applicationId, taskId) => api.delete(`/company/tracking/applications/${applicationId}/tasks/${taskId}/report`).then((r) => r.data.data),
  fileUrl: (submissionId) => `/company/submissions/${submissionId}/file`,
  reportUrl: (applicationId, taskId) => `/company/tracking/applications/${applicationId}/tasks/${taskId}/report`,
}
