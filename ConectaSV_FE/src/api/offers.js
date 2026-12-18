import api from './client'

// Ofertas. Cada oferta llega así:
//   { id, title, description, type: { id, name }, status: 'draft'|'published'|'closed'|'suspended',
//     modality: 'presencial'|'remoto'|'hibrido', department, municipality, salary,
//     hours_per_week, total_hours, tracking_type ('time_log'|'deliverables', solo servicio social), start_date, end_date, application_deadline, slots,
//     tags: [{ id, name }], published_at, closed_at, created_at, created_by?, company? }
// La empresa recibe además applications_count (sin retiradas), remaining_slots (cupos libres) y
// tracking_locked (hay seleccionados: el tipo de seguimiento ya no se cambia).

// Empresa: owner y reclutadores manejan todas las ofertas de su empresa.
export const companyOffersApi = {
  // status opcional: 'draft' | 'published' | 'closed' | 'suspended'
  list: (status) => api.get('/company/offers', { params: status ? { status } : {} }).then((r) => r.data.data),

  // data: campos de la oferta + tags: [ids] + publish (true = publicar al guardar; solo empresas aprobadas)
  create: (data) => api.post('/company/offers', data).then((r) => r.data.data),
  update: (id, data) => api.put(`/company/offers/${id}`, data).then((r) => r.data.data),

  // action: 'publish' | 'close' | 'reopen'
  changeStatus: (id, action) => api.patch(`/company/offers/${id}/status`, { action }).then((r) => r.data.data),

  // Solo borradores; una oferta publicada o cerrada responde 409.
  remove: (id) => api.delete(`/company/offers/${id}`),
}

// Estudiante: ofertas publicadas, ya ordenadas (tipos que le interesan, compatibilidad, recientes).
// Cada una trae además: match (0-100), matched_tag_ids e interested. No incluye las ofertas a
// las que ya postuló: esas se ven en Mis postulaciones.
export const studentOffersApi = {
  list: () => api.get('/student/offers').then((r) => r.data.data),
}
