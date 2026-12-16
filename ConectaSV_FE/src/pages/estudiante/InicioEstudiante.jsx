import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert, Button, Card, Empty, Progress, Skeleton, Tag, Typography } from 'antd'
import useAuth from '../../hooks/useAuth'
import { studentOffersApi } from '../../api/offers'
import { studentApplicationsApi } from '../../api/applications'
import { parseApiError } from '../../api/errors'
import { colorMatch, fechaCorta, hoyIso, sumarFecha } from '../../utils/ofertas'
import { ESTADOS_POSTULACION, EN_PROCESO, MODALIDAD_ENTREVISTA, fechaHora } from '../../utils/postulaciones'
import DetalleOferta from '../../components/dashboard/DetalleOferta'
import ModalPostular from '../../components/dashboard/ModalPostular'
import MiniCalendario from '../../components/dashboard/MiniCalendario'

// Pantalla principal del estudiante ("Inicio", decisión del 2026-12-15). Es a donde llega al
// iniciar sesión. Resume lo que necesita atender, en tarjetas:
//   - Próximas entrevistas (lo más urgente, arriba).
//   - Ofertas recomendadas (mayor compatibilidad) y las que cierran en los próximos 7 días.
//   - Mis postulaciones: cuántas hay en cada estado y las últimas novedades.
//   - Completa tu perfil: lo que falta; desaparece cuando está todo.
// Usa los mismos endpoints que Explorar y Mis postulaciones (no hay uno propio).

const RECOMENDADAS = 4
const CIERRAN_EN_DIAS = 7
const MIN_HABILIDADES = 5
const ESTADOS_RESUMEN = ['pending', 'reviewing', 'interview', 'in_process', 'selected']
const COLOR_MATCH = { alto: 'green', medio: 'gold', bajo: 'default' }

// Fila compacta de una oferta: abre el detalle y permite postular desde aquí.
function FilaOferta({ oferta: o, detalle, onAbrir, onPostular }) {
  return (
    <li className="inicio-oferta">
      <button type="button" className="inicio-oferta-titulo" onClick={() => onAbrir(o)}>
        <strong>{o.title}</strong>
        <small>{[o.company?.name, o.type?.name].filter(Boolean).join(' · ')}</small>
      </button>
      <div className="inicio-oferta-datos">
        <Tag color={COLOR_MATCH[colorMatch(o.match)]}>{o.match}% compatible</Tag>
        <small>{detalle}</small>
      </div>
      <Button size="small" type="primary" ghost onClick={() => onPostular(o)}>Postular</Button>
    </li>
  )
}

function InicioEstudiante() {
  const { user } = useAuth()
  const [ofertas, setOfertas] = useState(null) // null = cargando
  const [postulaciones, setPostulaciones] = useState(null)
  const [error, setError] = useState('')
  const [detalleId, setDetalleId] = useState(null)
  const [postulando, setPostulando] = useState(null)
  // Hora de referencia para "próximas" (fija al abrir la pantalla: el render debe ser puro).
  const [ahora] = useState(() => Date.now())

  useEffect(() => {
    const fallo = (err) => setError(parseApiError(err).message)
    studentOffersApi.list().then(setOfertas).catch((err) => { fallo(err); setOfertas([]) })
    studentApplicationsApi.list().then(setPostulaciones).catch((err) => { fallo(err); setPostulaciones([]) })
  }, [])

  const perfil = user?.student_profile
  const nombre = user?.first_name

  // ---------- Entrevistas: las no canceladas de postulaciones abiertas, desde una hora antes ----------
  // (así la que está por empezar o acaba de empezar no desaparece), la más próxima primero.
  const entrevistas = (postulaciones ?? [])
    .filter((p) => EN_PROCESO.includes(p.state))
    .flatMap((p) => p.interviews.map((e) => ({ ...e, postulacion: p })))
    .filter((e) => e.status !== 'cancelled' && new Date(e.at).getTime() >= ahora - 60 * 60 * 1000)
    .sort((a, b) => a.at.localeCompare(b.at))

  // ---------- Ofertas (ya vienen sin las postuladas y ordenadas por interés y compatibilidad) ----------
  const lista = ofertas ?? []
  const recomendadas = lista.slice(0, RECOMENDADAS)
  const limite = sumarFecha(hoyIso(), { dias: CIERRAN_EN_DIAS })
  const cierranPronto = lista
    // Solo las compatibles (al menos una habilidad en común): avisar de las demás sería ruido.
    .filter((o) => !recomendadas.includes(o) && o.match > 0 && o.application_deadline && o.application_deadline <= limite)
    .sort((a, b) => a.application_deadline.localeCompare(b.application_deadline))
    .slice(0, RECOMENDADAS)

  // ---------- Postulaciones ----------
  const activas = (postulaciones ?? []).filter((p) => p.state !== 'withdrawn')
  const conteo = (estado) => activas.filter((p) => p.state === estado).length
  const novedades = [...activas]
    .sort((a, b) => (b.decided_at ?? b.created_at).localeCompare(a.decided_at ?? a.created_at))
    .slice(0, 3)

  // ---------- Perfil ----------
  const pendientes = [
    !user?.avatar_url && { texto: 'Sube una foto de perfil', ayuda: 'Las empresas te reconocen más rápido.' },
    !perfil?.about && { texto: 'Escribe tu "Sobre mí"', ayuda: 'Cuéntales quién eres y qué buscas.' },
    (perfil?.tags?.length ?? 0) < MIN_HABILIDADES && {
      texto: `Agrega al menos ${MIN_HABILIDADES} habilidades`,
      ayuda: `Tienes ${perfil?.tags?.length ?? 0}. Con ellas se calcula tu compatibilidad.`,
    },
  ].filter(Boolean)
  const avance = Math.round(((3 - pendientes.length) / 3) * 100)

  const cargando = ofertas === null || postulaciones === null
  const abrir = (o) => setDetalleId(o.id)

  return (
    <section className="inicio">
      <header className="inicio-saludo">
        <h2>{nombre ? `Hola, ${nombre}` : 'Hola'}</h2>
        <p>Esto es lo que tienes pendiente hoy.</p>
      </header>

      {error && <Alert type="error" showIcon title={error} />}

      <div className="inicio-columnas">
        <div className="inicio-principal">
          <Card title="Próximas entrevistas" size="small">
            {cargando ? <Skeleton active paragraph={{ rows: 2 }} /> : entrevistas.length === 0 ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No tienes entrevistas agendadas." />
            ) : (
              <ul className="inicio-entrevistas">
                {entrevistas.map((e) => (
                  <li key={e.id}>
                    <div>
                      <strong>{e.postulacion.offer.title}</strong>
                      <small>
                        {e.postulacion.offer.company?.name} · {MODALIDAD_ENTREVISTA[e.modality]}
                        {e.modality === 'presencial' && e.location ? ` · ${e.location}` : ''}
                      </small>
                    </div>
                    <div className="inicio-entrevista-fecha">
                      <Tag color="purple">{fechaHora(e.at)}</Tag>
                      {e.modality === 'virtual' && e.meeting_url && (
                        <Button size="small" type="primary" href={e.meeting_url} target="_blank" rel="noopener noreferrer">Unirme</Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Recomendadas para ti" size="small" extra={<Link to="/dashboard/explorar">Ver todas →</Link>}>
            {cargando ? <Skeleton active paragraph={{ rows: 3 }} /> : recomendadas.length === 0 ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Por ahora no hay ofertas nuevas para ti." />
            ) : (
              <ul className="inicio-ofertas">
                {recomendadas.map((o) => (
                  <FilaOferta key={o.id} oferta={o} detalle={o.application_deadline ? `Cierra el ${fechaCorta(o.application_deadline)}` : ''} onAbrir={abrir} onPostular={setPostulando} />
                ))}
              </ul>
            )}
          </Card>

          {!cargando && cierranPronto.length > 0 && (
            <Card title={`Cierran en los próximos ${CIERRAN_EN_DIAS} días`} size="small">
              <ul className="inicio-ofertas">
                {cierranPronto.map((o) => (
                  <FilaOferta key={o.id} oferta={o} detalle={`Cierra el ${fechaCorta(o.application_deadline)}`} onAbrir={abrir} onPostular={setPostulando} />
                ))}
              </ul>
            </Card>
          )}
        </div>

        <div className="inicio-lateral">
          <MiniCalendario ruta="/dashboard/calendario" />

          <Card title="Mis postulaciones" size="small" extra={<Link to="/dashboard/postulaciones">Ver todas →</Link>}>
            {cargando ? <Skeleton active paragraph={{ rows: 3 }} /> : (
              <>
                <ul className="inicio-conteo">
                  {ESTADOS_RESUMEN.map((estado) => (
                    <li key={estado}>
                      <strong>{conteo(estado)}</strong>
                      <span>{ESTADOS_POSTULACION[estado].texto}</span>
                    </li>
                  ))}
                </ul>
                {novedades.length === 0 ? (
                  <Typography.Paragraph type="secondary" style={{ margin: '12px 0 0' }}>
                    Aún no te postulas a ninguna oferta. <Link to="/dashboard/explorar">Explora las ofertas</Link>.
                  </Typography.Paragraph>
                ) : (
                  <>
                    <Typography.Text type="secondary" className="inicio-subtitulo">Últimas novedades</Typography.Text>
                    <ul className="inicio-novedades">
                      {novedades.map((p) => (
                        <li key={p.id}>
                          <span>
                            <strong>{p.offer.title}</strong>
                            <small>{p.offer.company?.name}</small>
                          </span>
                          <span className={`empresa-estado ${ESTADOS_POSTULACION[p.state]?.clase ?? ''}`}>
                            {ESTADOS_POSTULACION[p.state]?.texto}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </>
            )}
          </Card>

          {pendientes.length > 0 && (
            <Card title="Completa tu perfil" size="small">
              <Progress percent={avance} size="small" />
              <ul className="inicio-pendientes">
                {pendientes.map((p) => (
                  <li key={p.texto}>
                    <Link to="/dashboard/perfil">{p.texto} →</Link>
                    <small>{p.ayuda}</small>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>

      <DetalleOferta oferta={lista.find((o) => o.id === detalleId) ?? null} onCerrar={() => setDetalleId(null)} onPostular={setPostulando} />

      <ModalPostular
        oferta={postulando}
        onCerrar={() => setPostulando(null)}
        onPostulado={(p) => {
          // Ya postuló: sale de las recomendadas y aparece en Mis postulaciones.
          setOfertas((actuales) => actuales.filter((o) => o.id !== p.offer.id))
          setPostulaciones((actuales) => [p, ...(actuales ?? [])])
          setPostulando(null)
          setDetalleId(null)
        }}
      />
    </section>
  )
}

export default InicioEstudiante
