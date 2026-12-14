import api from './client'

// Perfil propio del usuario con sesión (cualquier rol). Cada llamada devuelve el usuario actualizado.
export const profileApi = {
  // { first_name, second_name, first_surname, second_surname, phone? (empresa), about?, interests? (estudiante) }
  update: (data) => api.put('/me/profile', data).then((r) => r.data.data),
  // { email, current_password }. Cierra las sesiones abiertas en otros dispositivos.
  updateEmail: (data) => api.put('/me/email', data).then((r) => r.data.data),
  // { current_password, password, password_confirmation }. También cierra las otras sesiones.
  updatePassword: (data) => api.put('/me/password', data).then((r) => r.data.data),
}

// Datos de la empresa (permiso "Editar datos y logo"; si no, 403).
export const companyProfileApi = {
  // { company_name, sector_id, web_site, contact_number, description, department, municipality }
  update: (data) => api.put('/company/profile', data).then((r) => r.data.data),
}
