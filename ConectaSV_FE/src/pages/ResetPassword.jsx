import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Candado, Correo } from '../assets/icons/landing/Svg_Icons.jsx'
import PanelAuth from '../components/login_register/PanelAuth.jsx'
import { Campo, CampoPassword } from '../components/login_register/Campo.jsx'
import useAuth from '../hooks/useAuth'
import { authApi } from '../api/auth'
import { parseApiError } from '../api/errors'
import '../styles/auth.css'

// Paso 2 de la recuperación: la página que abre el enlace del correo.
// El enlace trae ?token=...&email=... ; aquí solo se pide la contraseña nueva.
function ResetPassword() {
  const [params] = useSearchParams()
  const token = params.get('token')
  const email = params.get('email')

  const { user, clearSession } = useAuth()
  const navigate = useNavigate()
  const [errores, setErrores] = useState({})
  const [enlaceInvalido, setEnlaceInvalido] = useState(null) // mensaje si el token no sirve
  const [enviando, setEnviando] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    const form = Object.fromEntries(new FormData(e.currentTarget))

    if (form.password !== form.password_confirmation) {
      setErrores({ password_confirmation: 'Las contraseñas no coinciden.' })
      return
    }

    setErrores({})
    setEnviando(true)
    try {
      const { message } = await authApi.resetPassword({
        token,
        email,
        password: form.password,
        password_confirmation: form.password_confirmation,
      })

      // El backend cerró TODAS las sesiones de esa cuenta. Si este navegador tenía una
      // abierta, se limpia aquí mismo (sin llamar a /auth/logout, que ya daría 401).
      if (user) clearSession()

      // `state` viaja con la navegación: el login lo lee para mostrar el aviso verde.
      navigate('/login', { replace: true, state: { aviso: message } })
    } catch (err) {
      const { message, fieldErrors } = parseApiError(err)
      if (fieldErrors.token) {
        setEnlaceInvalido(fieldErrors.token)
      } else {
        setErrores(Object.keys(fieldErrors).length ? fieldErrors : { password: message })
      }
      setEnviando(false)
    }
  }

  // Sin token o sin correo en la URL (link incompleto o copiado a medias), o token rechazado.
  const mensajeInvalido = !token || !email ? 'El enlace está incompleto. Copia el enlace completo del correo o solicita uno nuevo.' : enlaceInvalido

  return (
    <div className="login recuperacion">
      <PanelAuth
        badge="RECUPERACIÓN SEGURA"
        titulo="Crea una contraseña nueva."
        texto="Al guardarla se cerrarán todas tus sesiones abiertas, por seguridad."
      />

      <section className="login-der">
        <div className="login-caja recuperacion-caja">
          <Link to="/login" className="recuperacion-volver">← Volver al inicio de sesión</Link>
          <div className="recuperacion-icono" aria-hidden="true"><Candado /></div>

          {mensajeInvalido ? (
            <>
              <h1>Enlace no válido</h1>
              <p className="subtitulo">{mensajeInvalido}</p>
              <Link to="/recuperar-password" className="btn-principal recuperacion-enlace">
                Solicitar un enlace nuevo
              </Link>
            </>
          ) : (
            <>
              <h1>Nueva contraseña</h1>
              <p className="subtitulo">Elige una contraseña de al menos 8 caracteres.</p>

              <form onSubmit={handleSubmit}>
                {/* El correo viene en el enlace: se muestra fijo para que sepa qué cuenta cambia. */}
                <Campo id="reset_email" name="email" type="email" label="Cuenta" icono={<Correo />}
                  defaultValue={email} readOnly requerido={false} />

                <CampoPassword id="reset_password" name="password" label="Contraseña nueva"
                  placeholder="Mínimo 8 caracteres" autoComplete="new-password" error={errores.password} />
                <CampoPassword id="reset_confirmar" name="password_confirmation" label="Confirmar contraseña"
                  placeholder="Repite tu contraseña" autoComplete="new-password" error={errores.password_confirmation} />

                <button type="submit" className="btn-principal" disabled={enviando}>
                  {enviando ? 'Guardando…' : 'Guardar contraseña'}
                </button>
              </form>
            </>
          )}
        </div>
      </section>
    </div>
  )
}

export default ResetPassword
