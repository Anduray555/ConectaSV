import { useEffect, useState } from 'react'
import { Alert, App, Avatar, Button, Popconfirm } from 'antd'
import { studentApplicationsApi } from '../../api/applications'
import { parseApiError } from '../../api/errors'
import EstadoVacio from '../../components/dashboard/EstadoVacio'
import BarraFiltros from '../../components/dashboard/BarraFiltros'
import ListaUnificada, { FilaLista } from '../../components/dashboard/ListaUnificada'
import ModalApp from '../../components/dashboard/ModalApp'
import AcordeonEntrevistas from '../../components/dashboard/AcordeonEntrevistas'
import { CuerpoOferta } from '../../components/dashboard/DetalleOferta'
import { IconEnviar } from '../../assets/icons/dashboard/Iconos'
import { tiposOferta } from '../../data/dashboard'
import { claveTipo, fechaCorta, textoUbicacion } from '../../utils/ofertas'
import { ESTADOS_POSTULACION, EN_PROCESO, fechaHora, proximaEntrevista } from '../../utils/postulaciones'

// Mis postulaciones (estudiante): estado de cada una, datos de la entrevista y motivo de
// rechazo si la empresa lo dejó. Se puede retirar mientras siga en proceso; después de
// retirarse no se puede volver a postular a la misma oferta.

// Filtros con la barra compartida (BarraFiltros): buscador por oferta o empresa, situación
// (en proceso / finalizadas, como antes) y estado exacto (varios).
const SITUACIONES = [
  { value: 'proceso', label: 'En proceso' },
  { value: 'finalizadas', label: 'Finalizadas' },
]
const ESTADOS = ['pending', 'reviewing', 'interview', 'in_process', 'selected', 'finished', 'rejected', 'withdrawn']

function BotonRetirar({ postulacion, onRetirar, size = 'small' }) {
  if (!postulacion.can_withdraw) return null
  return (
    <Popconfirm
      title="¿Retirar tu postulación?"
      description="No podrás volver a postular a esta oferta."
      okText="Retirarme"
      okButtonProps={{ danger: true }}
      cancelText="Cancelar"
      onConfirm={() => onRetirar(postulacion)}
    >
      <Button size={size}>Retirarme</Button>
    </Popconfirm>
  )
}

// Fila de la lista (alto fijo): la próxima entrevista va resaltada al inicio de la línea de datos;
// las notas, el historial y el mensaje están en el detalle.
function FilaPostulacion({ postulacion: p, onAbrir, onRetirar }) {
  const o = p.offer
  const estado = ESTADOS_POSTULACION[p.state]
  const proxima = proximaEntrevista(p)

  return (
    <FilaLista
      onAbrir={onAbrir}
      avatar={<Avatar src={o.company?.logo_url} shape="square">{o.company?.name?.slice(0, 2).toUpperCase()}</Avatar>}
      titulo={o.title}
      meta={(
        <>
          {proxima && <span className="fila-lista-resalte">Entrevista {fechaHora(proxima.at)} · </span>}
          {o.company?.name} · {tiposOferta[claveTipo(o.type.name)]} · {textoUbicacion(o)} · Postulaste el {fechaCorta(p.created_at)}
        </>
      )}
      lado={(
        <>
          <span className={`empresa-estado ${estado.clase}`}>{estado.texto}</span>
          <BotonRetirar postulacion={p} onRetirar={onRetirar} />
        </>
      )}
    />
  )
}

// Detalle de una postulación: estado, entrevistas (con notas e historial), el mensaje que envió y
// la oferta completa.
function DetallePostulacion({ postulacion: p, onCerrar, onRetirar }) {
  const estado = p && ESTADOS_POSTULACION[p.state]

  return (
    <ModalApp
      abierto={Boolean(p)}
      onCerrar={onCerrar}
      icono={IconEnviar}
      titulo="Detalle de la postulación"
      descripcion={p && `${p.offer.company?.name} · Postulaste el ${fechaCorta(p.created_at)}`}
      ancho={1080}
      cancelar="Cerrar"
      acciones={p && <BotonRetirar postulacion={p} onRetirar={onRetirar} size="middle" />}
    >
      {/* Dos columnas (pedido del 2026-12-16): a la izquierda el estado y la oferta; a la derecha
          lo propio de la postulación, entrevistas y mensaje. En pantallas angostas se apilan. */}
      {p && (
        <div className="detalle-columnas">
          <div className="detalle-columna">
            {p.state === 'selected' && (
              <Alert type="success" showIcon title="¡Te seleccionaron! La empresa se pondrá en contacto contigo." />
            )}
            {p.state === 'rejected' && (
              <Alert type="info" showIcon title="No continúas en este proceso." description={p.rejection_reason ? `Comentario de la empresa: ${p.rejection_reason}` : undefined} />
            )}

            {/* El estado va como viñeta junto al tipo de oferta (pedido del 2026-12-16). */}
            <CuerpoOferta
              oferta={p.offer}
              insignia={<span className={`empresa-estado ${estado.clase}`}>{estado.texto}</span>}
            />
          </div>

          <div className="detalle-columna">
            {p.interviews.length > 0 && (
              <section>
                <h4>Entrevistas ({p.interviews.length})</h4>
                <AcordeonEntrevistas entrevistas={p.interviews} />
              </section>
            )}

            <section>
              <h4>Tu mensaje</h4>
              <p className="candidato-mensaje">{p.cover_letter ?? 'No escribiste un mensaje.'}</p>
            </section>
          </div>
        </div>
      )}
    </ModalApp>
  )
}

function MisPostulaciones() {
  const { message } = App.useApp()
  const [postulaciones, setPostulaciones] = useState(null) // null = cargando
  const [error, setError] = useState('')
  const [situacion, setSituacion] = useState('')
  const [estados, setEstados] = useState([])
  const [busqueda, setBusqueda] = useState('')
  const [abiertaId, setAbiertaId] = useState(null)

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
  const texto = busqueda.trim().toLowerCase()
  const pasa = {
    texto: (p) => !texto || `${p.offer.title} ${p.offer.company?.name ?? ''}`.toLowerCase().includes(texto),
    situacion: (p) => !situacion || (situacion === 'proceso') === EN_PROCESO.includes(p.state),
    estado: (p) => !estados.length || estados.includes(p.state),
  }
  // Los conteos de cada faceta aplican los demás filtros, no el suyo.
  const conFiltros = (excepto) => lista.filter((p) => Object.entries(pasa).every(([k, f]) => k === excepto || f(p)))
  const visibles = conFiltros(null)
  const facetas = [
    {
      clave: 'situacion', etiqueta: 'Situación', valor: situacion, onChange: setSituacion,
      opciones: SITUACIONES.map((s) => ({
        ...s, conteo: conFiltros('situacion').filter((p) => (s.value === 'proceso') === EN_PROCESO.includes(p.state)).length,
      })),
    },
    {
      clave: 'estado', etiqueta: 'Estado', multiple: true, valor: estados, onChange: setEstados,
      opciones: ESTADOS.map((e) => ({ value: e, label: ESTADOS_POSTULACION[e].texto, conteo: conFiltros('estado').filter((p) => p.state === e).length })),
    },
  ]

  return (
    <section className="explorar">
      {error && <Alert type="error" showIcon title={error} />}

      <ListaUnificada
        items={visibles}
        clave={`${texto}|${situacion}|${estados}`}
        cargando={postulaciones === null}
        unidad={['postulación', 'postulaciones']}
        filtros={(
          <BarraFiltros
            busqueda={{ valor: busqueda, onChange: setBusqueda, placeholder: 'Buscar por oferta o empresa...' }}
            facetas={facetas}
          />
        )}
        fila={(p) => <FilaPostulacion postulacion={p} onAbrir={() => setAbiertaId(p.id)} onRetirar={retirar} />}
        vacio={(
          <EstadoVacio
            Icono={IconEnviar}
            titulo={lista.length === 0 ? 'Todavía no has postulado' : 'Nada por aquí'}
            texto={lista.length === 0
              ? 'Explora las ofertas y postula a las que te interesen. Aquí verás en qué va cada proceso.'
              : 'No tienes postulaciones en este grupo.'}
            accion={lista.length === 0 ? { texto: 'Explorar ofertas', ruta: '/dashboard/explorar' } : undefined}
          />
        )}
      />

      {/* Se busca por id para que, al retirarse desde el detalle, el modal muestre el estado nuevo. */}
      <DetallePostulacion
        postulacion={lista.find((p) => p.id === abiertaId) ?? null}
        onCerrar={() => setAbiertaId(null)}
        onRetirar={retirar}
      />
    </section>
  )
}

export default MisPostulaciones
