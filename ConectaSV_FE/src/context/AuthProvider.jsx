import { useCallback, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api/auth';
import { TOKEN_KEY } from '../api/client';
import { publicInvitationsApi } from '../api/invitations';
import { AuthContext } from './AuthContext';

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem(TOKEN_KEY)));

  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return;

    authApi
      .me()
      .then((data) => setUser(data.user))
      .catch(() => localStorage.removeItem(TOKEN_KEY))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key === TOKEN_KEY && !event.newValue) {
        setUser(null);
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const startSession = useCallback((data) => {
    localStorage.setItem(TOKEN_KEY, data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const login = useCallback(
    async (credentials) => startSession(await authApi.login(credentials)),
    [startSession],
  );

  // tipo: 'estudiante' | 'empresa'. Al registrarse, el backend ya devuelve la sesión.
  const register = useCallback(
    async (tipo, data) => {
      const request = tipo === 'empresa' ? authApi.registerCompany : authApi.registerStudent;
      return startSession(await request(data));
    },
    [startSession],
  );

  // Aceptar una invitación crea la cuenta y, como el registro, devuelve la sesión.
  const acceptInvitation = useCallback(
    async (token, data) => startSession(await publicInvitationsApi.accept(token, data)),
    [startSession],
  );

  // Cierra la sesión SOLO en este navegador, sin llamar al backend. Se usa cuando el
  // backend ya invalidó los tokens (por ejemplo, tras restablecer la contraseña):
  // llamar a /auth/logout daría 401 y el interceptor recargaría la página en /login.
  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // El token ya no era válido: igual cerramos la sesión local.
    } finally {
      localStorage.removeItem(TOKEN_KEY);
      setUser(null);
    }
  }, []);

  // Vuelve a pedir el usuario al backend. Se usa después de cambiar datos que vienen en
  // /auth/me (tags, onboarded_at...), para que toda la app vea la versión actualizada.
  const refreshUser = useCallback(async () => {
    const data = await authApi.me();
    setUser(data.user);
    return data.user;
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, register, acceptInvitation, logout, clearSession, refreshUser }),
    [user, loading, login, register, acceptInvitation, logout, clearSession, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}