import Mensajes from '../estudiante/Mensajes'
import useAuth from '../../hooks/useAuth'
import { PERMISO, tienePermiso } from '../../utils/permisos'

// Mensajes de la empresa: la misma pantalla del estudiante, pero enviar depende del permiso
// "Enviar mensajes" del rol (con solo "Ver conversaciones" se leen sin responder).
function MensajesEmpresa() {
  const { user } = useAuth()
  return <Mensajes className="empresa-mensajes" puedeEnviar={tienePermiso(user, PERMISO.ENVIAR_MENSAJES)} />
}

export default MensajesEmpresa
