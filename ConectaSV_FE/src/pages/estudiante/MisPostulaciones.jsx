import { useEffect, useState } from 'react'
import { Alert, App, Avatar, Button, Popconfirm, Segmented, Skeleton } from 'antd'
import { studentApplicationsApi } from '../../api/applications'
import { parseApiError } from '../../api/errors'
import EstadoVacio from '../../components/dashboard/EstadoVacio'
import { IconCalendario, IconEnviar } from '../../assets/icons/dashboard/Iconos'
import { tiposOferta } from '../../data/dashboard'
import { claveTipo, fechaCorta, textoUbicacion } from '../../utils/ofertas'
import { ESTADOS_POSTULACION, fechaHora } from '../../utils/postulaciones'

// Mis postulaciones (estudiante): estado de cada una, datos de la entrevista y motivo de
// rechazo si la empresa lo dejó. Se puede retirar mientras siga en proceso; después de
// retirarse no se puede volver a postular a la misma oferta.

const FILTROS = [
  { value: 'todas', label: 'Todas' },
  { value: 'proceso', label: 'En proceso' },
  { value: 'finalizadas', label: 'Finalizadas' },
]
const EN_PROCESO = ['pending', 'reviewing', 'interview']

function TarjetaPostulacion({ postulacion: p, onRetirar }) {
  const o = p.offer
  const estado = ESTADOS_POSTULACION[p.state]

  return (
    <article className="tarjeta postulacion">
      <Avatar className="siglas" src={o.company?.logo_url} shape="square" size={45} style={{ background: '#edf2ff', color: '#1a5bfa', fontWeight: 700 }}>
        {o.company?.name?.slice(0, 2).toUpperCase()}
      </Avatar>

      <div className="postulacion-datos">
        <h3>{o.title}</h3>
        <p>
          {o.company?.name} · <strong className={`tipo ${claveTipo(o.type.name)}`}>{tiposOferta[claveTipo(o.type.name)]}</strong>
        </p>
        <small>{textoUbicacion(o)} · Postulaste el {fechaCorta(p.created_at)}</small>

        {p.interview && (
          <div className="postulacion-entrevista">
            <IconCalendario />
            <div>
              <strong>Entrevista: {fechaHora(p.interview.at)}</strong>
              <a href={p.interview.url} target="_blank" rel="noopener noreferrer">Abrir enlace de la reunión</a>
              {p.interview.notes && <p>{p.interview.notes}</p>}
            </div>
          </div>
        )}

        {p.state === 'selected' && (
          <Alert type="success" showIcon title="¡Te seleccionaron! La empresa se pondrá en contacto contigo." />
        )}
        {p.state === 'rejected' && (
          <Alert type="info" showIcon title="No continúas en este proceso." description={p.rejection_reason ? `Comentario de la empresa: ${p.rejection_reason}` : undefined} />
        )}

        {p.cover_letter && (
          <details>
            <summary>Tu mensaje</summary>
            <p>{p.cover_letter}</p>
          </details>
        )}
      </div>

      <div className="postulacion-acciones">
        <span className={`empresa-estado ${estado.clase}`}>{estado.texto}</span>
        {p.can_withdraw && (
          <Popconfirm
            title="¿Retirar tu postulación?"
            description="No podrás volver a postular a esta oferta."
            okText="Retirarme"
            okButtonProps={{ danger: true }}
            cancelText="Cancelar"
            onConfirm={() => onRetirar(p)}
          >
            <Button size="small">Retirarme</Button>
          </Popconfirm>
        )}
      </div>
    </article>
  )
}

function MisPostulaciones() {
  const { message } = App.useApp()
  const [postulaciones, setPostulaciones] = useState(null) // null = cargando
  const [error, setError] = useState('')
  const [filtro, setFiltro] = useState('todas')

  useEffect(() => {
    studentApplicationsApi.list()
      .then(setPostulaciones)
      .catch((err) => {
        setError(parseApiError(err).message)
        setPostulaciones([])
      })
  }, [])

  async function retirar(p) {
    try {
      const actualizada = await studentApplicationsApi.withdraw(p.id)
      setPostulaciones((lista) => lista.map((x) => (x.id === p.id ? actualizada : x)))
      message.success('Retiraste tu postulación.')
    } catch (err) {
      message.error(parseApiError(err).message)
    }
  }

  const lista = postulaciones ?? []
  const enProceso = lista.filter((p) => EN_PROCESO.includes(p.state))
  const visibles = filtro === 'proceso' ? enProceso : filtro === 'finalizadas' ? lista.filter((p) => !EN_PROCESO.includes(p.state)) : lista

  return (
    <section className="explorar">
      <header className="empresa-encabezado">
        <div>
          <h2>Mis postulaciones</h2>
          <p>{enProceso.length} en proceso · {lista.length} en total</p>
        </div>
      </header>

      <Segmented options={FILTROS} value={filtro} onChange={setFiltro} />

      {error && <Alert type="error" showIcon title={error} />}
      {postulaciones === null && <div className="tarjeta"><Skeleton avatar active /></div>}

      {visibles.map((p) => <TarjetaPostulacion key={p.id} postulacion={p} onRetirar={retirar} />)}

      {postulaciones !== null && visibles.length === 0 && (
        <EstadoVacio
          Icono={IconEnviar}
          titulo={lista.length === 0 ? 'Todavía no has postulado' : 'Nada por aquí'}
          texto={lista.length === 0
            ? 'Explora las ofertas y postula a las que te interesen. Aquí verás en qué va cada proceso.'
            : 'No tienes postulaciones en este grupo.'}
          accion={lista.length === 0 ? { texto: 'Explorar ofertas', ruta: '/dashboard/explorar' } : undefined}
        />
      )}
    </section>
  )
}

export default MisPostulaciones
