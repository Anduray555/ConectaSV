import api from './client'

// Pestaña Entrevistas de la empresa. La primera entrevista se da desde Candidatos
// (companyApplicationsApi.changeState con state 'interview'); aquí se gestionan las demás.
//
// Cada entrevista (también dentro de una postulación, en `interviews`):
//   { id, status: 'upcoming' | 'done' | 'cancelled', modality: 'virtual' | 'presencial', at,
//     meeting_url, location, notes (para el estudiante), rescheduled, cancelled_at, cancel_reason }
// En la lista llega además: created_by y application: { id, state, student, offer }.
//
// Datos para agendar o reprogramar: { modality, scheduled_at (ISO con zona), meeting_url | location, notes }.
// Las acciones devuelven la postulación completa (mismo formato que Candidatos) para el panel.
export const companyInterviewsApi = {
  // params: { filter: 'all' | 'upcoming' | 'done' | 'cancelled', offer }. Devuelve { lista, conteos }.
  list: (params = {}) => api.get('/company/interviews', { params }).then((r) => ({
    lista: r.data.data,
    conteos: r.data.meta.counts,
  })),

  panel: (applicationId) => api.get(`/company/interviews/applications/${applicationId}`).then((r) => r.data.data),

  scheduleAnother: (applicationId, data) =>
    api.post(`/company/interviews/applications/${applicationId}`, data).then((r) => r.data.data),

  reschedule: (interviewId, data) => api.put(`/company/interviews/${interviewId}`, data).then((r) => r.data.data),

  cancel: (interviewId, reason) => api.patch(`/company/interviews/${interviewId}/cancel`, { reason }).then((r) => r.data.data),

  // data: { state: 'selected' } | { state: 'rejected', rejection_reason }
  decide: (applicationId, data) =>
    api.patch(`/company/interviews/applications/${applicationId}/status`, data).then((r) => r.data.data),
}

// Apuntes de los entrevistadores: del estudiante dentro de la empresa (se ven en todas sus
// postulaciones a ella). El estudiante no los ve.
//   { id, body, rating (1-5 o null), author, offer: { id, title } | null, created_at, updated_at, mine, can_delete }
export const candidateNotesApi = {
  list: (applicationId) => api.get(`/company/interviews/applications/${applicationId}/notes`).then((r) => r.data.data),
  create: (applicationId, data) =>
    api.post(`/company/interviews/applications/${applicationId}/notes`, data).then((r) => r.data.data),
  update: (noteId, data) => api.put(`/company/notes/${noteId}`, data).then((r) => r.data.data),
  remove: (noteId) => api.delete(`/company/notes/${noteId}`),
}
