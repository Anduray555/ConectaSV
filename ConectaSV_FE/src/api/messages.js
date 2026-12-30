import api from './client'
import { socketId } from './tiempoReal'

// Mensajes entre empresa y estudiante (DECISIONES.md › Mensajes). Las rutas son iguales para los dos.
// conversación: { id (null si la empresa aún no escribe), application_id, name, avatar_url,
//   offer: { id, title }, state, closed (solo lectura), last_message: mensaje | null, unread,
//   seen_message_id (hasta dónde leyó el otro lado) }
// mensaje: { id, body, ours (de nuestro lado del chat), mine, sender, created_at }

// Con X-Socket-ID el servidor no le manda el aviso a la misma pestaña que hizo el cambio.
const conSocket = () => ({ headers: socketId() ? { 'X-Socket-ID': socketId() } : {} })

const crear = (rol) => ({
  // { total, channel }: sin leer en toda la bandeja y el canal donde llegan sus avisos.
  unread: () => api.get(`${rol}/conversations/unread`).then((r) => r.data.data),
  // params: { search, page }. Devuelve { lista, hayMas }.
  list: (params) => api.get(`${rol}/conversations`, { params }).then((r) => ({ lista: r.data.data, hayMas: r.data.meta.has_more })),
  // { conversation, messages (del más antiguo al más reciente), has_more }. before: id, para los anteriores.
  show: (id, before) => api.get(`${rol}/conversations/${id}`, { params: { before } }).then((r) => r.data.data),
  // 409 si el proceso ya terminó.
  send: (id, body) => api.post(`${rol}/conversations/${id}/messages`, { body }, conSocket()).then((r) => r.data.data),
  markRead: (id, messageId) => api.post(`${rol}/conversations/${id}/read`, { message_id: messageId }, conSocket()),
})

export const studentMessagesApi = crear('/student')

export const companyMessagesApi = {
  ...crear('/company'),
  // La conversación de una postulación, exista o no (id null).
  forApplication: (applicationId) => api.get(`/company/applications/${applicationId}/conversation`).then((r) => r.data.data),
  // Primer mensaje: crea la conversación. La respuesta trae conversation_id.
  start: (applicationId, body) => api.post(`/company/applications/${applicationId}/messages`, { body }, conSocket()).then((r) => r.data.data),
}
