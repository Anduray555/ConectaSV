import api from './client'

// Calendario (los tres roles): eventos automáticos entre dos fechas 'YYYY-MM-DD'.
// Cada evento: { id, type: 'interview' | 'deadline' | 'start' | 'end', date, at (ISO, solo
// entrevistas), title, meta, link: { kind: 'application' | 'offer', id } | null }.
export const calendarApi = {
  events: (from, to, opciones = {}) => api.get('/calendar', { params: { from, to }, ...opciones }).then((r) => r.data.data),
}
