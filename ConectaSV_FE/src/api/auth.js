import api from './client';

export const authApi = {
  login: (credentials) => api.post('/auth/login', credentials).then((r) => r.data),
  registerStudent: (data) => api.post('/auth/register/student', data).then((r) => r.data),
  registerCompany: (data) => api.post('/auth/register/company', data).then((r) => r.data),
  logout: () => api.post('/auth/logout').then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),

  // Recuperación de contraseña. forgotPassword responde lo mismo exista o no la cuenta.
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }).then((r) => r.data),
  // data: { token, email, password, password_confirmation }
  resetPassword: (data) => api.post('/auth/reset-password', data).then((r) => r.data),
};  