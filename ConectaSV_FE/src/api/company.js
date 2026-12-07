import api from './client'

// Datos de la propia empresa (solo owner).
export const companyApi = {
  // Empresa rechazada: envía los datos corregidos y vuelve a quedar pendiente de revisión.
  // data: { company_name, sector_id, web_site, contact_number }. Devuelve el usuario actualizado.
  // KPIs del dashboard (owner y reclutadores):
  // { offers: { draft, published, closed, suspended }, open_slots, closing_soon,
  //   compatible_students, min_match,
  //   applications: { active, to_review, upcoming_interviews, selected },
  //   top_offers: [{ id, title, compatible_students, applications, application_deadline }] }
  summary: () => api.get('/company/summary').then((r) => r.data.data),

  requestReview: (data) => api.post('/company/review-request', data).then((r) => r.data.user),
}
