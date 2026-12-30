import { useEffect, useState } from 'react'
import { Alert, App, Avatar, Button, Popconfirm, Skeleton, Tabs, Tooltip } from 'antd'
import ModalApp from '../../components/dashboard/ModalApp'
import { companyInterviewsApi } from '../../api/interviews'
import { parseApiError } from '../../api/errors'
import ApuntesCandidato from '../../components/empresa/ApuntesCandidato'
import EntrevistasCandidato from '../../components/empresa/EntrevistasCandidato'
import PerfilCandidato from '../../components/empresa/PerfilCandidato'
import useApuntes from '../../hooks/useApuntes'
import useAuth from '../../hooks/useAuth'
import { fechaCorta } from '../../utils/ofertas'
import { PERMISO, tienePermiso } from '../../utils/permisos'
import { ESTADOS_POSTULACION, EN_PROCESO, ETAPA_ENTREVISTAS, iniciales } from '../../utils/postulaciones'
import SubmodalCandidato from './SubmodalCandidato'

// Detalle de un candidato en la pestaña Entrevistas (diseño "modal_detalle_candidato_submodales" del
// 2026-12-29): sus datos en la cabecera, pestañas Entrevistas, Apuntes y Perfil, y abajo solo la
// decisión final. Todo lo demás (detalle de una entrevista, agendar, reprogramar, cancelar, motivo del
// rechazo, apuntes) se abre en un submodal, para que este quede corto. Con "Gestionar entrevistas"
// se agenda, se reprograma o cancela una pendiente, y se selecciona o rechaza.

// modoInicial (menú ⋮ y botones de la lista): un `modo` de SubmodalCandidato para abrirlo ya encima,
// o { tipo: 'apuntes' } para empezar en esa pestaña.
function PanelEntrevista({ id, entrevistaId = null, modoInicial = null, onCambio, onCerrar }) {
  const { user } = useAuth()
  const puedeGestionar = tienePermiso(user, PERMISO.GESTIONAR_ENTREVISTAS)
  const puedeVerApuntes = tienePermiso(user, PERMISO.VER_APUNTES)
  const { message } = App.useApp()
  const [cargada, setCargada] = useState(null) // { id, postulacion }
  const [error, setError] = useState(null) // { id, texto } del último fallo al cargar
  const [modo, setModo] = useState(null)
  const [pestana, setPestana] = useState('entrevistas')
  const [seleccionando, setSeleccionando] = useState(false)
  const notas = useApuntes(puedeVerApuntes ? id : null)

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

  // Al abrir otro candidato (o cerrar) se empieza de nuevo, en lo que se pidió desde la lista.
  const [modoDe, setModoDe] = useState(id)
  if (modoDe !== id) {
    const enApuntes = modoInicial?.tipo === 'apuntes'
    setModoDe(id)
    setModo(enApuntes ? null : modoInicial)
    setPestana(enApuntes ? 'apuntes' : 'entrevistas')
  }

  // Si el id cambió, lo cargado es de otro candidato: se muestra el esqueleto.
  const p = cargada?.id === id ? cargada.postulacion : null
  // Un error de otro candidato no se muestra (al elegir otro se vuelve a intentar).
  const errorActual = error?.id === id && !p ? error.texto : ''

  function alActualizar(postulacion) {
    setCargada({ id, postulacion })
    onCambio()
  }

  async function seleccionar() {
    setSeleccionando(true)
    try {
      alActualizar(await companyInterviewsApi.decide(p.id, { state: 'selected' }))
      message.success('Candidato seleccionado. Le avisamos por correo.')
    } catch (err) {
      message.error(parseApiError(err).message)
    } finally {
      setSeleccionando(false)
    }
  }

  const estado = p && ESTADOS_POSTULACION[p.state]
  // Solo en la etapa de entrevistas: si se cancelaron todas, volvió a "En revisión" y se invita
  // de nuevo desde Candidatos.
  const enEtapa = p && ETAPA_ENTREVISTAS.includes(p.state)
  const gestiona = Boolean(enEtapa && puedeGestionar)
  const sinCupos = p && p.offer.remaining_slots === 0

  const botonSeleccionar = <Button type="primary" disabled={sinCupos} loading={seleccionando}>Seleccionar</Button>

  const pestanas = p ? [
    {
      key: 'entrevistas',
      label: `Entrevistas (${p.interviews.length})`,
      children: (
        <EntrevistasCandidato
          entrevistas={p.interviews}
          elegidaId={entrevistaId}
          onAbrir={(e) => setModo({ tipo: 'entrevista', entrevista: e })}
          onAgendar={gestiona ? () => setModo({ tipo: 'otra' }) : null}
        />
      ),
    },
    puedeVerApuntes && {
      key: 'apuntes',
      label: notas.apuntes ? `Apuntes (${notas.apuntes.length})` : 'Apuntes',
      children: <ApuntesCandidato notas={notas} onEditar={(apunte) => setModo({ tipo: 'apunte', apunte })} />,
    },
    { key: 'perfil', label: 'Perfil', children: <PerfilCandidato postulacion={p} /> },
  ].filter(Boolean) : []

  return (
    <>
      <ModalApp
        abierto={Boolean(id)}
        onCerrar={onCerrar}
        className="modal-candidato"
        ancho={760}
        avatar={p && (
          <Avatar src={p.student.avatar_url} size={44} style={{ background: '#edf2ff', color: '#1a5bfa', fontWeight: 700 }}>
            {iniciales(p.student.name)}
          </Avatar>
        )}
        titulo={p ? p.student.name : 'Detalle del candidato'}
        etiqueta={p && <span className={`empresa-estado ${estado.clase}`}>{estado.texto}</span>}
        descripcion={p && (
          <>
            {p.student.career.name} · {p.student.university.short_name ?? p.student.university.name}
            {p.student.email && <> · <a href={`mailto:${p.student.email}`}>{p.student.email}</a></>}
          </>
        )}
        cancelar="Cerrar"
        acciones={gestiona && (
          <>
            <Button danger onClick={() => setModo({ tipo: 'rechazo' })}>Rechazar</Button>
            {sinCupos ? (
              <Tooltip title="Ya no quedan cupos en esta oferta. Edítala para agregar más.">{botonSeleccionar}</Tooltip>
            ) : (
              <Popconfirm
                title="¿Seleccionar a este candidato?"
                description={`Usará 1 de los ${p.offer.remaining_slots} cupos libres. No se puede deshacer.`}
                okText="Seleccionar"
                cancelText="Cancelar"
                onConfirm={seleccionar}
              >
                {botonSeleccionar}
              </Popconfirm>
            )}
          </>
        )}
      >
        {errorActual && <Alert type="error" showIcon title={errorActual} />}
        {!p && !errorActual && <Skeleton active paragraph={{ rows: 7 }} />}

        {p && (
          <>
            <dl className="candidato-franja">
              <div><dt>Oferta</dt><dd>{p.offer.title} · {p.offer.type}</dd></div>
              <div><dt>Postuló</dt><dd>{fechaCorta(p.created_at)}</dd></div>
              <div><dt>Compatibilidad</dt><dd className="candidato-franja-match">{p.match}%</dd></div>
              <div><dt>Cupos libres</dt><dd>{p.offer.remaining_slots} de {p.offer.slots}</dd></div>
            </dl>

            {EN_PROCESO.includes(p.state) && !enEtapa && (
              <Alert type="info" showIcon title="Sin entrevistas activas: el candidato volvió a En revisión." description="Para agendarle otra, invítalo desde Candidatos." />
            )}
            {p.state === 'rejected' && p.rejection_reason && (
              <Alert type="info" showIcon title="Motivo del rechazo" description={p.rejection_reason} />
            )}
            {p.state === 'withdrawn' && (
              <Alert type="info" showIcon title={`El estudiante retiró su postulación el ${fechaCorta(p.withdrawn_at)}.`} />
            )}

            <Tabs activeKey={pestana} onChange={setPestana} items={pestanas} />
          </>
        )}
      </ModalApp>

      <SubmodalCandidato modo={modo} postulacion={p} notas={notas} gestiona={gestiona} onModo={setModo} onActualizada={alActualizar} />
    </>
  )
}

export default PanelEntrevista
