import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert, App, Avatar, Button, Descriptions, Form, Input, Popconfirm, Skeleton, Space, Tooltip } from 'antd'
import ModalApp from '../../components/dashboard/ModalApp'
import { IconPerfil } from '../../assets/icons/dashboard/Iconos'
import { companyApplicationsApi } from '../../api/applications'
import { parseApiError } from '../../api/errors'
import AcordeonEntrevistas from '../../components/dashboard/AcordeonEntrevistas'
import FormEntrevista from '../../components/empresa/FormEntrevista'
import { fechaCorta } from '../../utils/ofertas'
import { ESTADOS_POSTULACION, EN_PROCESO, ETAPA_ENTREVISTAS, iniciales } from '../../utils/postulaciones'
import useAuth from '../../hooks/useAuth'
import { PERMISO, tienePermiso } from '../../utils/permisos'

// Detalle de un candidato (modal). Al abrirlo, una postulación pendiente pasa sola a "En revisión".
// Acciones mientras siga en proceso: invitar a la PRIMERA entrevista, seleccionar o rechazar.
// Las entrevistas siguientes, reprogramar y cancelar se hacen en la pestaña Entrevistas.
// Seleccionado y Rechazado son definitivos; seleccionar usa un cupo de la oferta.

function FormRechazo({ enviando, onEnviar, onCancelar }) {
  const [form] = Form.useForm()

  return (
    <Form form={form} layout="vertical" requiredMark="optional" className="candidato-form" onFinish={(v) => onEnviar(form, { state: 'rejected', ...v })}>
      <Form.Item name="rejection_reason" label="Motivo (lo verá el estudiante)">
        <Input.TextArea autoFocus rows={3} maxLength={1000} showCount placeholder="Ej. Buscamos a alguien con más experiencia en React." />
      </Form.Item>
      <Alert type="warning" showIcon title="Rechazar es definitivo: no se puede deshacer." />
      <Space style={{ marginTop: 12 }}>
        <Button danger type="primary" htmlType="submit" loading={enviando}>Rechazar candidato</Button>
        <Button onClick={onCancelar}>Cancelar</Button>
      </Space>
    </Form>
  )
}

function DetalleCandidato({ id, onCerrar, onCambio }) {
  // Entrevistar, seleccionar o rechazar es del permiso "Cambiar estado"; con solo "Ver
  // candidatos" el panel es de lectura.
  const { user } = useAuth()
  const puedeGestionar = tienePermiso(user, PERMISO.GESTIONAR_CANDIDATOS)
  const veEntrevistas = tienePermiso(user, PERMISO.VER_ENTREVISTAS)
  const { message } = App.useApp()
  const [cargada, setCargada] = useState(null) // { id, postulacion } de la última carga
  const [error, setError] = useState('')
  const [modo, setModo] = useState(null) // null | 'entrevista' | 'rechazo'
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    if (!id) return
    let vigente = true
    companyApplicationsApi.get(id)
      .then((p) => {
        if (!vigente) return
        setCargada({ id, postulacion: p })
        onCambio(p) // pudo pasar de Pendiente a En revisión
      })
      .catch((err) => vigente && setError(parseApiError(err).message))
    return () => { vigente = false }
  }, [id, onCambio])

  // Si el id cambió, lo cargado es de otro candidato: se muestra el esqueleto.
  const p = cargada?.id === id ? cargada.postulacion : null

  async function cambiar(form, datos) {
    setEnviando(true)
    try {
      const actualizada = await companyApplicationsApi.changeState(p.id, datos)
      setCargada({ id, postulacion: actualizada })
      setModo(null)
      onCambio(actualizada)
      message.success({
        interview: 'Invitación enviada. Le avisamos al estudiante por correo.',
        selected: 'Candidato seleccionado. Le avisamos por correo.',
        rejected: 'Candidato rechazado. Le avisamos por correo.',
      }[datos.state])
    } catch (err) {
      const { message: texto, fieldErrors } = parseApiError(err)
      const campos = Object.entries(fieldErrors).map(([name, msg]) => ({ name, errors: [msg] }))
      if (form && campos.length) form.setFields(campos)
      else message.error(texto)
    } finally {
      setEnviando(false)
    }
  }

  function cerrar() {
    setModo(null)
    setError('')
    onCerrar()
  }

  const estado = p && ESTADOS_POSTULACION[p.state]
  const formulario = p && EN_PROCESO.includes(p.state) && modo
  const enProceso = p && EN_PROCESO.includes(p.state)
  const sinCupos = p && p.offer.remaining_slots === 0
  const coinciden = new Set(p?.matched_tag_ids ?? [])

  const botonSeleccionar = (
    <Button type="primary" disabled={sinCupos || enviando}>Seleccionar</Button>
  )

  return (
    <ModalApp
      abierto={Boolean(id)}
      onCerrar={cerrar}
      icono={IconPerfil}
      titulo="Detalle del candidato"
      descripcion={p && `Postuló a ${p.offer.title} el ${fechaCorta(p.created_at)}`}
      // Con un formulario abierto (invitar o rechazar) el modal se ensancha y el formulario va a la
      // derecha del detalle, para no tener que bajar hasta él (pedido del 2026-12-15).
      ancho={formulario ? 1120 : 760}
      cancelar="Cerrar"
      acciones={p && enProceso && !modo && puedeGestionar && (
        <>
          <Button danger onClick={() => setModo('rechazo')}>Rechazar</Button>
          {/* Fuera de la etapa de entrevistas (sin ninguna o con todas canceladas) se invita desde aquí. */}
          {!ETAPA_ENTREVISTAS.includes(p.state) && (
            <Button onClick={() => setModo('entrevista')}>{p.interviews.length > 0 ? 'Invitar a otra entrevista' : 'Invitar a entrevista'}</Button>
          )}
          {sinCupos ? (
            <Tooltip title="Ya no quedan cupos en esta oferta. Edítala para agregar más.">{botonSeleccionar}</Tooltip>
          ) : (
            <Popconfirm
              title="¿Seleccionar a este candidato?"
              description={`Usará 1 de los ${p.offer.remaining_slots} cupos libres. No se puede deshacer.`}
              okText="Seleccionar"
              cancelText="Cancelar"
              onConfirm={() => cambiar(null, { state: 'selected' })}
            >
              {botonSeleccionar}
            </Popconfirm>
          )}
        </>
      )}
    >
      {error && <Alert type="error" showIcon title={error} />}
      {!p && !error && <Skeleton avatar active />}

      {p && (
        <div className={formulario ? 'candidato-con-formulario' : undefined}>
        <div className="candidato-detalle">
          <header className="candidato-cabecera">
            <Avatar src={p.student.avatar_url} size={56} style={{ background: '#edf2ff', color: '#1a5bfa', fontWeight: 700 }}>
              {iniciales(p.student.name)}
            </Avatar>
            <div>
              <h3>{p.student.name}</h3>
              <p>{p.student.career.name} · {p.student.university.short_name ?? p.student.university.name}</p>
            </div>
            <span className={`empresa-estado ${estado.clase}`}>{estado.texto}</span>
          </header>

          <Descriptions column={1} size="small" bordered>
            <Descriptions.Item label="Oferta">{p.offer.title} · {p.offer.type}</Descriptions.Item>
            <Descriptions.Item label="Postuló">{fechaCorta(p.created_at)}</Descriptions.Item>
            <Descriptions.Item label="Compatibilidad">{p.match}% ({coinciden.size} de las habilidades que pides)</Descriptions.Item>
            <Descriptions.Item label="Correo">
              {p.student.email
                ? <a href={`mailto:${p.student.email}`}>{p.student.email}</a>
                : <span className="candidato-oculto">Se muestra al invitarlo a entrevista</span>}
            </Descriptions.Item>
            <Descriptions.Item label="Cupos libres">{p.offer.remaining_slots} de {p.offer.slots}</Descriptions.Item>
            {p.decided_by && (
              <Descriptions.Item label="Último cambio">{p.decided_by} · {fechaCorta(p.decided_at)}</Descriptions.Item>
            )}
          </Descriptions>

          <section>
            <h4>Habilidades</h4>
            <ul className="etiquetas">
              {p.student.tags.map((t) => (
                <li key={t.id} className={coinciden.has(t.id) ? 'coincide' : undefined}>{t.name}</li>
              ))}
              {p.student.tags.length === 0 && <li>Sin habilidades registradas</li>}
            </ul>
          </section>

          <section>
            <h4>Mensaje del estudiante</h4>
            <p className="candidato-mensaje">{p.cover_letter ?? 'No escribió un mensaje.'}</p>
          </section>

          {p.interviews.length > 0 && (
            <section>
              <h4>Entrevistas ({p.interviews.length})</h4>
              {/* En acordeón, como en Entrevistas: una abierta a la vez. */}
              <AcordeonEntrevistas entrevistas={p.interviews} />
              {veEntrevistas && ETAPA_ENTREVISTAS.includes(p.state) && (
                <p className="candidato-oculto">
                  Agenda otra, reprograma o deja apuntes desde <Link to="/empresa/entrevistas">Entrevistas</Link>.
                </p>
              )}
            </section>
          )}

          {p.state === 'rejected' && p.rejection_reason && (
            <Alert type="info" showIcon title="Motivo del rechazo" description={p.rejection_reason} />
          )}
          {p.state === 'withdrawn' && (
            <Alert type="info" showIcon title={`El estudiante retiró su postulación el ${fechaCorta(p.withdrawn_at)}.`} />
          )}

        </div>

        {formulario && (
          <aside className="candidato-formulario" aria-label={modo === 'entrevista' ? 'Invitar a entrevista' : 'Rechazar candidato'}>
            <h4>{modo === 'entrevista' ? (p.interviews.length > 0 ? 'Invitar a otra entrevista' : 'Invitar a entrevista') : 'Rechazar candidato'}</h4>
            {modo === 'entrevista' ? (
              <FormEntrevista
                textoEnviar="Enviar invitación"
                enviando={enviando}
                onEnviar={(form, datos) => cambiar(form, { state: 'interview', ...datos })}
                onCancelar={() => setModo(null)}
              />
            ) : (
              <FormRechazo enviando={enviando} onEnviar={cambiar} onCancelar={() => setModo(null)} />
            )}
          </aside>
        )}
        </div>
      )}
    </ModalApp>
  )
}

export default DetalleCandidato
