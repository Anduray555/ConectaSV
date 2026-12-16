import { useEffect, useState } from 'react'
import { Alert, App, Avatar, Button, Descriptions, Form, Input, Popconfirm, Skeleton, Space, Tooltip } from 'antd'
import ModalApp from '../../components/dashboard/ModalApp'
import { IconCalendario } from '../../assets/icons/dashboard/Iconos'
import { companyInterviewsApi } from '../../api/interviews'
import { parseApiError } from '../../api/errors'
import AcordeonEntrevistas from '../../components/dashboard/AcordeonEntrevistas'
import ApuntesCandidato from '../../components/empresa/ApuntesCandidato'
import FormEntrevista from '../../components/empresa/FormEntrevista'
import useAuth from '../../hooks/useAuth'
import { fechaCorta } from '../../utils/ofertas'
import { PERMISO, tienePermiso } from '../../utils/permisos'
import { ESTADOS_POSTULACION, EN_PROCESO, ETAPA_ENTREVISTAS, iniciales } from '../../utils/postulaciones'

// Detalle de un candidato en la pestaña Entrevistas (modal ancho): a la izquierda sus datos; a la
// derecha sus entrevistas y, debajo, los apuntes de los entrevistadores. Con "Gestionar entrevistas" se agenda otra, se reprograma o
// cancela una pendiente, y se selecciona o rechaza. Una entrevista realizada ya no se toca.

function FormMotivo({ etiqueta, placeholder, aviso, textoEnviar, peligro, enviando, onEnviar, onCancelar }) {
  return (
    <Form layout="vertical" requiredMark="optional" className="candidato-form" onFinish={(v) => onEnviar(v.motivo)}>
      <Form.Item name="motivo" label={etiqueta}>
        <Input.TextArea autoFocus rows={3} maxLength={1000} showCount placeholder={placeholder} />
      </Form.Item>
      {aviso && <Alert type="warning" showIcon title={aviso} />}
      <Space style={{ marginTop: 12 }}>
        <Button danger={peligro} type="primary" htmlType="submit" loading={enviando}>{textoEnviar}</Button>
        <Button onClick={onCancelar}>Volver</Button>
      </Space>
    </Form>
  )
}

function PanelEntrevista({ id, onCambio, onCerrar }) {
  const { user } = useAuth()
  const puedeGestionar = tienePermiso(user, PERMISO.GESTIONAR_ENTREVISTAS)
  const puedeVerApuntes = tienePermiso(user, PERMISO.VER_APUNTES)
  const { message } = App.useApp()
  const [cargada, setCargada] = useState(null) // { id, postulacion }
  const [error, setError] = useState(null) // { id, texto } del último fallo al cargar
  // null | { tipo: 'otra' } | { tipo: 'reprogramar' | 'cancelar', entrevista } | { tipo: 'rechazo' }
  const [modo, setModo] = useState(null)
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    if (!id) return
    let vigente = true
    companyInterviewsApi.panel(id)
      .then((p) => vigente && setCargada({ id, postulacion: p }))
      .catch((err) => {
        if (!vigente) return
        setError({ id, texto: parseApiError(err).message })
      })
    return () => { vigente = false }
  }, [id])

  // Al cambiar de candidato se cierra cualquier formulario abierto del anterior.
  const [modoDe, setModoDe] = useState(id)
  if (modoDe !== id) {
    setModoDe(id)
    setModo(null)
  }

  // Si el id cambió, lo cargado es de otro candidato: se muestra el esqueleto.
  const p = cargada?.id === id ? cargada.postulacion : null
  // Un error de otro candidato no se muestra (al elegir otro se vuelve a intentar).
  const errorActual = error?.id === id ? error.texto : ''

  // Ejecuta una acción que devuelve la postulación actualizada.
  async function ejecutar(accion, exito, form = null) {
    setEnviando(true)
    try {
      const actualizada = await accion()
      setCargada({ id, postulacion: actualizada })
      setModo(null)
      onCambio()
      message.success(exito)
    } catch (err) {
      const { message: texto, fieldErrors } = parseApiError(err)
      const campos = Object.entries(fieldErrors).map(([name, msg]) => ({ name, errors: [msg] }))
      if (form && campos.length) form.setFields(campos)
      else message.error(texto)
    } finally {
      setEnviando(false)
    }
  }

  const estado = p && ESTADOS_POSTULACION[p.state]
  const abierta = p && EN_PROCESO.includes(p.state)
  // Solo en la etapa de entrevistas: si se cancelaron todas, volvió a "En revisión" y se invita
  // de nuevo desde Candidatos.
  const enEtapa = p && ETAPA_ENTREVISTAS.includes(p.state)
  const gestiona = enEtapa && puedeGestionar && !modo
  const sinCupos = p && p.offer.remaining_slots === 0

  const botonSeleccionar = <Button type="primary" disabled={sinCupos || enviando}>Seleccionar</Button>

  // Entrevistas con sus formularios de reprogramar y cancelar (se abren junto al botón que los
  // pide). Van en la columna derecha, o en la única columna si no se ven los apuntes.
  const seccionEntrevistas = p && (
    <section className="entrevista-seccion">
      <h4>Entrevistas ({p.interviews.length})</h4>
      {/* En acordeón: con muchas entrevistas el modal no crece (una abierta a la vez; al abrirla se ocultan las demás). */}
      <AcordeonEntrevistas
        enfoque
        entrevistas={p.interviews}
        acciones={(e) => (gestiona && e.status === 'upcoming' ? (
          <Space>
            <Button size="small" onClick={() => setModo({ tipo: 'reprogramar', entrevista: e })}>Reprogramar</Button>
            <Button size="small" danger onClick={() => setModo({ tipo: 'cancelar', entrevista: e })}>Cancelar</Button>
          </Space>
        ) : null)}
      />
      {modo?.tipo === 'reprogramar' && (
        <FormEntrevista
          inicial={modo.entrevista}
          textoEnviar="Reprogramar"
          enviando={enviando}
          onCancelar={() => setModo(null)}
          onEnviar={(form, datos) => ejecutar(() => companyInterviewsApi.reschedule(modo.entrevista.id, datos), 'Entrevista reprogramada. Le avisamos al estudiante por correo.', form)}
        />
      )}
      {modo?.tipo === 'cancelar' && (
        <FormMotivo
          etiqueta="Motivo de la cancelación (lo verá el estudiante)"
          placeholder="Ej. El entrevistador no estará disponible esa semana."
          aviso={p.interviews.some((e) => e.id !== modo.entrevista.id && e.status !== 'cancelled')
            ? 'La postulación sigue en proceso: después puedes agendar otra entrevista o decidir.'
            : 'Es su única entrevista: el candidato volverá a En revisión y se le invita de nuevo desde Candidatos.'}
          textoEnviar="Cancelar entrevista"
          peligro
          enviando={enviando}
          onCancelar={() => setModo(null)}
          onEnviar={(motivo) => ejecutar(() => companyInterviewsApi.cancel(modo.entrevista.id, motivo), 'Entrevista cancelada. Le avisamos al estudiante por correo.')}
        />
      )}
    </section>
  )

  return (
    <ModalApp
      abierto={Boolean(id)}
      onCerrar={onCerrar}
      icono={IconCalendario}
      titulo="Detalle del candidato"
      descripcion={p && `${p.offer.title} · ${p.interviews.length} ${p.interviews.length === 1 ? 'entrevista' : 'entrevistas'}`}
      ancho={puedeVerApuntes ? 1080 : 760}
      cancelar="Cerrar"
      acciones={p && gestiona && (
        <>
          <Button danger onClick={() => setModo({ tipo: 'rechazo' })}>Rechazar</Button>
          <Button onClick={() => setModo({ tipo: 'otra' })}>Agendar otra entrevista</Button>
          {sinCupos ? (
            <Tooltip title="Ya no quedan cupos en esta oferta. Edítala para agregar más.">{botonSeleccionar}</Tooltip>
          ) : (
            <Popconfirm
              title="¿Seleccionar a este candidato?"
              description={`Usará 1 de los ${p.offer.remaining_slots} cupos libres. No se puede deshacer.`}
              okText="Seleccionar"
              cancelText="Cancelar"
              onConfirm={() => ejecutar(() => companyInterviewsApi.decide(p.id, { state: 'selected' }), 'Candidato seleccionado. Le avisamos por correo.')}
            >
              {botonSeleccionar}
            </Popconfirm>
          )}
        </>
      )}
    >
      {errorActual && <Alert type="error" showIcon title={errorActual} />}
      {!p && !errorActual && <Skeleton avatar active paragraph={{ rows: 8 }} />}

      {p && (
        <div className={`entrevista-panel${puedeVerApuntes ? '' : ' sin-apuntes'}`}>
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
              <Descriptions.Item label="Compatibilidad">{p.match}%</Descriptions.Item>
              <Descriptions.Item label="Correo">
                {p.student.email ? <a href={`mailto:${p.student.email}`}>{p.student.email}</a> : '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Cupos libres">{p.offer.remaining_slots} de {p.offer.slots}</Descriptions.Item>
            </Descriptions>

            <section>
              <h4>Habilidades</h4>
              <ul className="etiquetas">
                {p.student.tags.map((t) => (
                  <li key={t.id} className={p.matched_tag_ids.includes(t.id) ? 'coincide' : undefined}>{t.name}</li>
                ))}
                {p.student.tags.length === 0 && <li>Sin habilidades registradas</li>}
              </ul>
            </section>

            {p.cover_letter && (
              <section>
                <h4>Mensaje del estudiante</h4>
                <p className="candidato-mensaje">{p.cover_letter}</p>
              </section>
            )}

            {/* Sin permiso de apuntes no hay columna derecha: las entrevistas quedan aquí. */}
            {!puedeVerApuntes && seccionEntrevistas}

            {abierta && !enEtapa && (
              <Alert type="info" showIcon title="Sin entrevistas activas: el candidato volvió a En revisión." description="Para agendarle otra, invítalo desde Candidatos." />
            )}
            {p.state === 'rejected' && p.rejection_reason && (
              <Alert type="info" showIcon title="Motivo del rechazo" description={p.rejection_reason} />
            )}
            {p.state === 'withdrawn' && (
              <Alert type="info" showIcon title={`El estudiante retiró su postulación el ${fechaCorta(p.withdrawn_at)}.`} />
            )}

            {modo?.tipo === 'otra' && (
              <FormEntrevista
                textoEnviar="Agendar entrevista"
                enviando={enviando}
                onCancelar={() => setModo(null)}
                onEnviar={(form, datos) => ejecutar(() => companyInterviewsApi.scheduleAnother(p.id, datos), 'Entrevista agendada. Le avisamos al estudiante por correo.', form)}
              />
            )}
            {modo?.tipo === 'rechazo' && (
              <FormMotivo
                etiqueta="Motivo (lo verá el estudiante)"
                placeholder="Ej. Buscamos a alguien con más experiencia en React."
                aviso="Rechazar es definitivo: no se puede deshacer."
                textoEnviar="Rechazar candidato"
                peligro
                enviando={enviando}
                onCancelar={() => setModo(null)}
                onEnviar={(motivo) => ejecutar(() => companyInterviewsApi.decide(p.id, { state: 'rejected', rejection_reason: motivo }), 'Candidato rechazado. Le avisamos por correo.')}
              />
            )}

          </div>

          {/* Columna derecha (pedido del 2026-12-16): las entrevistas arriba de los apuntes, para
              leer cada entrevista junto a lo que anotaron de ella. */}
          {puedeVerApuntes && (
            <div className="entrevista-lateral">
              {seccionEntrevistas}
              <ApuntesCandidato postulacionId={p.id} />
            </div>
          )}
        </div>
      )}
    </ModalApp>
  )
}

export default PanelEntrevista
