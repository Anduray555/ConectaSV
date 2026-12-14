import axios from 'axios';

// La sesión vive en una cookie httpOnly que pone Laravel: JavaScript no la ve ni la guarda,
// el navegador la manda solo en cada petición. Por eso aquí ya no hay token.
//
// '/api' es relativo: Vite (y en producción el servidor web) lo reenvía al backend, así que
// frontend y API comparten origen y la cookie viaja sin CORS.
const api = axios.create({
  baseURL: '/api',
  headers: { Accept: 'application/json' },
  // Protección CSRF de Laravel: axios copia la cookie XSRF-TOKEN en la cabecera X-XSRF-TOKEN.
  // Un sitio ajeno no puede leer esa cookie, así que no puede falsificar peticiones nuestras.
  xsrfCookieName: 'XSRF-TOKEN',
  xsrfHeaderName: 'X-XSRF-TOKEN',
});

const METODOS_QUE_CAMBIAN = ['post', 'put', 'patch', 'delete'];
const tieneCookieCsrf = () => document.cookie.split('; ').some((c) => c.startsWith('XSRF-TOKEN='));

// Pide a Laravel la cookie XSRF-TOKEN (y abre la sesión). Va fuera de /api.
export const pedirCookieCsrf = () => axios.get('/sanctum/csrf-cookie');

// Antes de la primera petición que cambia algo (login, registro...), asegura la cookie CSRF.
api.interceptors.request.use(async (config) => {
  if (METODOS_QUE_CAMBIAN.includes(config.method) && !tieneCookieCsrf()) {
    await pedirCookieCsrf();
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const { config, response } = error;

    // 419: el token CSRF ya no coincide (p. ej. la sesión se renovó en otra pestaña).
    // Se pide uno nuevo y se repite la petición UNA vez.
    if (response?.status === 419 && config && !config._reintentoCsrf) {
      config._reintentoCsrf = true;
      await pedirCookieCsrf();
      return api(config);
    }

    // 401: no hay sesión (nunca se inició, se cerró en otra pestaña o la suspendieron).
    // En /auth/me es normal (así se pregunta si hay sesión) y en el login es "datos incorrectos".
    const silencioso = ['/auth/login', '/auth/me'].includes(config?.url);
    if (response?.status === 401 && !silencioso && window.location.pathname !== '/login') {
      window.location.assign('/login');
    }
    return Promise.reject(error);
  },
);

export default api;
