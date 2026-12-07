import api from './client'

// Postulaciones. Estados (state): 'pending' | 'reviewing' | 'interview' | 'selected' | 'rejected' | 'withdrawn'.

// Estudiante. Cada postulación llega así:
//   { id, state, cover_letter, created_at, decided_at, withdrawn_at, can_withdraw,
//     interview: { url, at, notes } | null (solo en entrevista), rejection_reason, offer: {...oferta con company} }
export const studentApplicationsApi = {
  list: () => api.get('/student/applications').then((r) => r.data.data),

  // 409 si la oferta ya no recibe postulaciones o si ya postuló antes.
  apply: (offerId, coverLetter) =>
    api.post('/student/applications', { offer_id: offerId, cover_letter: coverLetter }).then((r) => r.data.data),

  // Solo mientras siga en proceso (pendiente, en revisión o entrevista).
  withdraw: (id) => api.patch(`/student/applications/${id}/withdraw`).then((r) => r.data.data),
}

// Empresa (owner y reclutadores). Cada postulación llega así:
//   { id, state, cover_letter, created_at, decided_at, decided_by, interview, rejection_reason,
//     match, matched_tag_ids, student: { name, avatar_url, email (null antes de la entrevista),
//     university, career, tags }, offer: { id, title, type, slots, remaining_slots } }
export const companyApplicationsApi = {
  // params: { offer, state }. Sin state no trae las retiradas. Devuelve { lista, conteos }.
  list: (params = {}) => api.get('/company/applications', { params }).then((r) => ({
    lista: r.data.data,
    conteos: r.data.meta.counts,
  })),

  // Abrir una pendiente la pasa sola a "En revisión".
  get: (id) => api.get(`/company/applications/${id}`).then((r) => r.data.data),

  // data: { state: 'interview', interview_url, interview_at, interview_notes }
  //     | { state: 'selected' } | { state: 'rejected', rejection_reason }
  changeState: (id, data) => api.patch(`/company/applications/${id}/status`, data).then((r) => r.data.data),
}
