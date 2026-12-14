import { useCallback, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api/auth';
import { publicInvitationsApi } from '../api/invitations';
import { AuthContext } from './AuthContext';

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // La cookie de sesión es httpOnly: JavaScript no puede saber si existe. La única forma de
  // saber si hay sesión es preguntarle al backend, así que siempre se empieza "cargando".
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    authApi
      .me()
      .then((data) => setUser(data.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  // Login, registro y aceptar invitación: el backend ya dejó la cookie; aquí solo el usuario.
  const startSession = useCallback((data) => {
    setUser(data.user);
    return data.user;
  }, []);

  const login = useCallback(
    async (credentials) => startSession(await authApi.login(credentials)),
    [startSession],
  );

  // tipo: 'estudiante' | 'empresa'. Al registrarse, el backend ya inicia la sesión.
  const register = useCallback(
    async (tipo, data) => {
      const request = tipo === 'empresa' ? authApi.registerCompany : authApi.registerStudent;
      return startSession(await request(data));
    },
    [startSession],
  );

  // Aceptar una invitación crea la cuenta y, como el registro, inicia la sesión.
  const acceptInvitation = useCallback(
    async (token, data) => startSession(await publicInvitationsApi.accept(token, data)),
    [startSession],
  );

  // Olvida al usuario SOLO en la app, sin llamar al backend. Se usa cuando el backend ya
  // cerró la sesión (por ejemplo, tras restablecer la contraseña): llamar a /auth/logout
  // daría 401 y el interceptor recargaría la página en /login.
  const clearSession = useCallback(() => {
    setUser(null);
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // La sesión ya no era válida en el backend: igual se olvida aquí.
    } finally {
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
