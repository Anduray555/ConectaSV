import Bandeja from '../../components/mensajes/Bandeja'
import { companyMessagesApi } from '../../api/messages'
import useAuth from '../../hooks/useAuth'
import { PERMISO, tienePermiso } from '../../utils/permisos'

// Mensajes de la empresa: bandeja compartida por el equipo. Enviar depende del permiso "Enviar
// mensajes" del rol (con solo "Ver conversaciones" se leen sin responder).
function MensajesEmpresa() {
  const { user } = useAuth()
  return (
    <Bandeja
      api={companyMessagesApi}
      puedeEnviar={tienePermiso(user, PERMISO.ENVIAR_MENSAJES)}
      textoVacio="Para escribirle a un estudiante, abre su detalle en Candidatos y usa «Enviar mensaje»."
    />
  )
}

export default MensajesEmpresa
