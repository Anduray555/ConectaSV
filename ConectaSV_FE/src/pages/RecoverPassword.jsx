import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Candado, Correo } from '../assets/icons/landing/Svg_Icons.jsx'
import PanelAuth from '../components/login_register/PanelAuth.jsx'
import { Campo } from '../components/login_register/Campo.jsx'
import { authApi } from '../api/auth'
import { parseApiError } from '../api/errors'
import '../styles/auth.css'

// Paso 1 de la recuperación: pedir el enlace por correo (POST /api/auth/forgot-password).
// El backend responde lo mismo exista o no la cuenta, así que aquí siempre se muestra
// ese mismo mensaje: la página tampoco revela quién está registrado.
function RecoverPassword() {
  const [enviado, setEnviado] = useState(null) // mensaje del backend tras enviar
  const [error, setError] = useState(null)
  const [enviando, setEnviando] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    const { email } = Object.fromEntries(new FormData(event.currentTarget))

    setError(null)
    setEnviando(true)
    try {
      const { message } = await authApi.forgotPassword(email)
      setEnviado(message)
    } catch (err) {
      // 422 (correo con formato inválido) o 429 (demasiados intentos: parseApiError ya lo traduce).
      const { message, fieldErrors } = parseApiError(err)
      setError(fieldErrors.email ?? message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="login recuperacion">
      <PanelAuth
        badge="RECUPERACIÓN SEGURA"
        titulo="Vuelve a conectar con tus oportunidades."
        texto="Recupera el acceso a tu perfil, tus aplicaciones y tus conversaciones de forma rápida y segura."
      />

      <section className="login-der">
        <div className="login-caja recuperacion-caja">
          <Link to="/login" className="recuperacion-volver">← Volver al inicio de sesión</Link>
          <div className="recuperacion-icono" aria-hidden="true"><Candado /></div>

          <h1>Recupera tu contraseña</h1>
          <p className="subtitulo">
            Ingresa el correo asociado a tu cuenta y te enviaremos un enlace para crear una nueva contraseña.
          </p>

          {enviado ? (
            // Ya se envió: se reemplaza el formulario por la confirmación.
            <div className="alerta-ok" role="status">
              <p>{enviado}</p>
              <p>Revisa tu bandeja de entrada (y la carpeta de spam). El enlace vence en 60 minutos.</p>
              <button type="button" className="recuperacion-reintentar" onClick={() => setEnviado(null)}>
                ¿No llegó? Enviar de nuevo
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              {error && <p className="alerta-error" role="alert">{error}</p>}
              <Campo
                id="recuperacion_correo"
                name="email"
                label="Correo electrónico"
                icono={<Correo />}
                type="email"
                placeholder="tu@universidad.edu.sv"
                autoComplete="email"
              />
              <button type="submit" className="btn-principal recuperacion-enviar" disabled={enviando}>
                {enviando ? 'Enviando…' : <>Enviar enlace de recuperación <span aria-hidden="true">→</span></>}
              </button>
            </form>
          )}

          <p className="recuperacion-nota">Por seguridad, nunca te pediremos tu contraseña por correo.</p>
        </div>
      </section>
    </div>
  )
}

export default RecoverPassword
