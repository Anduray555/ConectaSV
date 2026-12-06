import api from './client'

// Datos de la propia empresa (solo owner).
export const companyApi = {
  // Empresa rechazada: envía los datos corregidos y vuelve a quedar pendiente de revisión.
  // data: { company_name, sector_id, web_site, contact_number }. Devuelve el usuario actualizado.
  requestReview: (data) => api.post('/company/review-request', data).then((r) => r.data.user),
}
