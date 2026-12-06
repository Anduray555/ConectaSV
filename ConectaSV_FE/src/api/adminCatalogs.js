import api from './client'

// Catálogos editables desde el panel admin. Todas las listas responden { data: [...] }.
// Borrar algo que está en uso responde 409 con un mensaje que explica por qué.
const datos = (r) => r.data.data

export const adminCatalogApi = {
  // Universidades: { id, name, short_name, careers_count, students_count }
  universities: () => api.get('/admin/catalogs/universities').then(datos),
  createUniversity: (data) => api.post('/admin/catalogs/universities', data).then(datos),
  updateUniversity: (id, data) => api.put(`/admin/catalogs/universities/${id}`, data).then(datos),
  deleteUniversity: (id) => api.delete(`/admin/catalogs/universities/${id}`),

  // Carreras de una universidad: { id, university_id, name, study_area: { id, name } | null, students_count }
  careers: (universityId) => api.get(`/admin/catalogs/universities/${universityId}/careers`).then(datos),
  createCareer: (universityId, data) => api.post(`/admin/catalogs/universities/${universityId}/careers`, data).then(datos),
  updateCareer: (id, data) => api.put(`/admin/catalogs/careers/${id}`, data).then(datos),
  deleteCareer: (id) => api.delete(`/admin/catalogs/careers/${id}`),
  studyAreas: () => api.get('/admin/catalogs/study-areas').then(datos),

  // Sectores: { id, name, companies_count }
  sectors: () => api.get('/admin/catalogs/sectors').then(datos),
  createSector: (data) => api.post('/admin/catalogs/sectors', data).then(datos),
  updateSector: (id, data) => api.put(`/admin/catalogs/sectors/${id}`, data).then(datos),
  deleteSector: (id) => api.delete(`/admin/catalogs/sectors/${id}`),

  // Tags agrupados: [{ id, name, tags: [{ id, name, slug, tag_category_id, students_count }] }]
  tags: () => api.get('/admin/catalogs/tags').then(datos),
  createTag: (data) => api.post('/admin/catalogs/tags', data).then(datos),
  updateTag: (id, data) => api.put(`/admin/catalogs/tags/${id}`, data).then(datos),
  deleteTag: (id) => api.delete(`/admin/catalogs/tags/${id}`),
}
