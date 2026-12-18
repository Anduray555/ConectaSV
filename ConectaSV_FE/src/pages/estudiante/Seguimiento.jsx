import { useEffect, useState } from 'react'
import { Alert, Avatar } from 'antd'
import { studentTrackingApi } from '../../api/tracking'
import { parseApiError } from '../../api/errors'
import EstadoVacio from '../../components/dashboard/EstadoVacio'
import ListaUnificada, { FilaLista } from '../../components/dashboard/ListaUnificada'
import ModalApp from '../../components/dashboard/ModalApp'
import { CuerpoOferta } from '../../components/dashboard/DetalleOferta'
import { IconSeguimiento } from '../../assets/icons/dashboard/Iconos'
import { TIPOS_SEGUIMIENTO, fechaCorta } from '../../utils/ofertas'
import { ESTADOS_POSTULACION } from '../../utils/postulaciones'

// Pestaña Seguimiento del estudiante (DECISIONES.md › Seguimiento): sus servicios sociales, es decir,
// las ofertas de servicio social en las que lo seleccionaron. Cada una dice cómo se controla su avance
// (bitácora de horas o entregables). Parte 1 (base): la lista y el detalle; registrar horas, subir
// entregas y descargar reportes se agregan en las siguientes partes.

function FilaServicio({ servicio: s, onAbrir }) {
  const o = s.offer
  const estado = ESTADOS_POSTULACION[s.state]
  return (
    <FilaLista
      onAbrir={onAbrir}
      avatar={<Avatar src={o.company?.logo_url} shape="square">{o.company?.name?.slice(0, 2).toUpperCase()}</Avatar>}
      titulo={o.title}
      meta={`${o.company?.name} · ${TIPOS_SEGUIMIENTO[o.tracking_type]?.texto ?? ''} · ${o.total_hours} h · Del ${fechaCorta(o.start_date)} al ${fechaCorta(o.end_date)}`}
      lado={<span className={`empresa-estado ${estado.clase}`}>{estado.texto}</span>}
    />
  )
}

function DetalleServicio({ servicio: s, onCerrar }) {
  const tipo = s && TIPOS_SEGUIMIENTO[s.offer.tracking_type]
  const estado = s && ESTADOS_POSTULACION[s.state]

  return (
    <ModalApp
      abierto={Boolean(s)}
      onCerrar={onCerrar}
      icono={IconSeguimiento}
      titulo="Mi servicio social"
      descripcion={s && `${s.offer.company?.name}${s.selected_at ? ` · Seleccionado el ${fechaCorta(s.selected_at)}` : ''}`}
      ancho={760}
      cancelar="Cerrar"
    >
      {s && (
        <>
          {tipo && (
            <Alert
              type={s.state === 'finished' ? 'success' : 'info'}
              showIcon
              title={s.state === 'finished' ? 'Completaste este servicio social.' : `Seguimiento por ${tipo.texto.toLowerCase()}`}
              description={tipo.paraEstudiante}
            />
          )}
          <CuerpoOferta oferta={s.offer} insignia={<span className={`empresa-estado ${estado.clase}`}>{estado.texto}</span>} />
        </>
      )}
    </ModalApp>
  )
}

function Seguimiento() {
  const [servicios, setServicios] = useState(null) // null = cargando
  const [error, setError] = useState('')
  const [abiertoId, setAbiertoId] = useState(null)

  useEffect(() => {
    studentTrackingApi.list()
      .then(setServicios)
      .catch((err) => {
        setError(parseApiError(err).message)
        setServicios([])
      })
  }, [])

  const lista = servicios ?? []

  return (
    <section className="explorar">
      {error && <Alert type="error" showIcon title={error} />}

      <ListaUnificada
        items={lista}
        getKey={(s) => s.application_id}
        cargando={servicios === null}
        unidad={['servicio social', 'servicios sociales']}
        fila={(s) => <FilaServicio servicio={s} onAbrir={() => setAbiertoId(s.application_id)} />}
        vacio={(
          <EstadoVacio
            Icono={IconSeguimiento}
            titulo="Todavía no tienes un servicio social en curso"
            texto="Cuando una empresa te seleccione en una oferta de servicio social, aquí llevarás el control de tus horas o entregas."
            accion={{ texto: 'Explorar ofertas', ruta: '/dashboard/explorar' }}
          />
        )}
      />

      <DetalleServicio
        servicio={lista.find((s) => s.application_id === abiertoId) ?? null}
        onCerrar={() => setAbiertoId(null)}
      />
    </section>
  )
}

export default Seguimiento
