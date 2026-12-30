import Bandeja from '../../components/mensajes/Bandeja'
import { studentMessagesApi } from '../../api/messages'

// Mensajes del estudiante: responde las conversaciones que abre cada empresa sobre sus postulaciones.
function Mensajes() {
  return <Bandeja api={studentMessagesApi} textoVacio="Cuando una empresa te escriba sobre una de tus postulaciones, la conversación aparecerá aquí." />
}

export default Mensajes
