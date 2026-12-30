import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert, App, Button, Form, Select } from 'antd'
import ModalApp from '../dashboard/ModalApp'
import EstadoVacio from '../dashboard/EstadoVacio'
import FormEntrevista from './FormEntrevista'
import { IconCalendario } from '../../assets/icons/dashboard/Iconos'
import { companyInterviewsApi } from '../../api/interviews'
import { parseApiError } from '../../api/errors'
import useAuth from '../../hooks/useAuth'
import { PERMISO, tienePermiso } from '../../utils/permisos'
import { ETAPA_ENTREVISTAS, fechaHora } from '../../utils/postulaciones'

// Botón "Agendar entrevista" de la pestaña Entrevistas: otra entrevista para alguien que ya está en
// esa etapa. La primera se sigue dando solo desde Candidatos (confirmado el 2026-12-28).
//   entrevistas: todas las de la empresa; de ahí salen los candidatos.
function AgendarEntrevista({ abierto, entrevistas, onCerrar, onCambio }) {
  const { message } = App.useApp()
  const veCandidatos = tienePermiso(useAuth().user, PERMISO.VER_CANDIDATOS)
  const [enviando, setEnviando] = useState(false)
  const [elegido, setElegido] = useState(null)

  const candidatos = [...new Map(entrevistas
    .filter((e) => ETAPA_ENTREVISTAS.includes(e.application.state))
    .map((e) => [e.application.id, { value: e.application.id, label: `${e.application.student.name} · ${e.application.offer.title}` }])).values()]
    .sort((a, b) => a.label.localeCompare(b.label, 'es'))
  const pendiente = entrevistas.find((e) => e.application.id === elegido && e.status === 'upcoming')

  async function agendar(form, datos, { application_id: id }) {
    setEnviando(true)
    try {
      await companyInterviewsApi.scheduleAnother(id, datos)
      message.success('Entrevista agendada. Le avisamos al estudiante por correo y en Mensajes.')
      onCambio()
      onCerrar()
    } catch (err) {
      const { message: texto, fieldErrors } = parseApiError(err)
      const campos = Object.entries(fieldErrors).map(([name, msg]) => ({ name, errors: [msg] }))
      if (campos.length) form.setFields(campos)
      else message.error(texto)
    } finally {
      setEnviando(false)
    }
  }

  const enlace = veCandidatos ? <Link to="/empresa/candidatos">Candidatos</Link> : 'Candidatos'

  return (
    <ModalApp
      abierto={abierto}
      onCerrar={onCerrar}
      afterClose={() => setElegido(null)}
      icono={IconCalendario}
      titulo="Agendar entrevista"
      descripcion="Otra entrevista para un candidato que ya está en la etapa de entrevistas"
      cancelar={candidatos.length ? 'Cancelar' : 'Cerrar'}
      acciones={candidatos.length > 0 && (
        <Button type="primary" htmlType="submit" form="form-agendar-entrevista" loading={enviando}>Agendar entrevista</Button>
      )}
    >
      {candidatos.length === 0 ? (
        <EstadoVacio
          Icono={IconCalendario}
          titulo="Nadie está en la etapa de entrevistas"
          texto={<>La primera entrevista se da desde {enlace}: abre a la persona e invítala.</>}
        />
      ) : (
        <FormEntrevista
          id="form-agendar-entrevista"
          sinBotones
          onEnviar={agendar}
          antes={(
            <>
              <Form.Item
                name="application_id"
                label="Candidato"
                rules={[{ required: true, message: 'Elige al candidato.' }]}
                extra={<>¿Es su primera entrevista? Invítalo desde {enlace}.</>}
              >
                <Select autoFocus showSearch={{ optionFilterProp: 'label' }} placeholder="Busca por nombre u oferta" options={candidatos} onChange={setElegido} />
              </Form.Item>
              {pendiente && (
                <Alert type="info" showIcon style={{ marginBottom: 16 }} title={`Ya tiene una entrevista por realizar: ${fechaHora(pendiente.at)}. Esta sería otra más.`} />
              )}
            </>
          )}
        />
      )}
    </ModalApp>
  )
}

export default AgendarEntrevista
