import { useEffect, useState } from 'react'
import { Alert, App, Avatar, Button, Popconfirm, Skeleton } from 'antd'
import { studentApplicationsApi } from '../../api/applications'
import { parseApiError } from '../../api/errors'
import EstadoVacio from '../../components/dashboard/EstadoVacio'
import BarraFiltros from '../../components/dashboard/BarraFiltros'
import Paginacion from '../../components/dashboard/Paginacion'
import usePaginacion from '../../hooks/usePaginacion'
import usePorPagina from '../../hooks/usePorPagina'
import { IconEnviar } from '../../assets/icons/dashboard/Iconos'
import { tiposOferta } from '../../data/dashboard'
import { claveTipo, fechaCorta, textoUbicacion } from '../../utils/ofertas'
import { ESTADOS_POSTULACION, EN_PROCESO } from '../../utils/postulaciones'
import EntrevistasCompactas from '../../components/dashboard/EntrevistasCompactas'

// Mis postulaciones (estudiante): estado de cada una, datos de la entrevista y motivo de
// rechazo si la empresa lo dejó. Se puede retirar mientras siga en proceso; después de
// retirarse no se puede volver a postular a la misma oferta.

// Filtros con la barra compartida (BarraFiltros): buscador por oferta o empresa, situación
// (en proceso / finalizadas, como antes) y estado exacto (varios).
const SITUACIONES = [
  { value: 'proceso', label: 'En proceso' },
  { value: 'finalizadas', label: 'Finalizadas' },
]
const ESTADOS = ['pending', 'reviewing', 'interview', 'in_process', 'selected', 'rejected', 'withdrawn']

// Tarjeta compacta (diseño del 2026-12-15): encabezado de una fila con estado y "Retirarme", una
// franja con la entrevista que importa y lo demás (notas, historial, tu mensaje) plegado.
function TarjetaPostulacion({ postulacion: p, onRetirar }) {
  const o = p.offer
  const estado = ESTADOS_POSTULACION[p.state]

  return (
    <article className="tarjeta postulacion">
      <header className="postulacion-cabecera">
        <div className="postulacion-titulo">
          <Avatar className="siglas" src={o.company?.logo_url} shape="square" size={40} style={{ background: '#edf2ff', color: '#1a5bfa', fontWeight: 700, flexShrink: 0 }}>
            {o.company?.name?.slice(0, 2).toUpperCase()}
          </Avatar>
          <div>
            <h3>{o.title}</h3>
            <p>
              {o.company?.name} · {tiposOferta[claveTipo(o.type.name)]} · {textoUbicacion(o)} · Postulaste el {fechaCorta(p.created_at)}
            </p>
          </div>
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
      </header>

      <EntrevistasCompactas entrevistas={p.interviews} />

      {p.state === 'selected' && (
        <Alert type="success" showIcon title="¡Te seleccionaron! La empresa se pondrá en contacto contigo." />
      )}
      {p.state === 'rejected' && (
        <Alert type="info" showIcon title="No continúas en este proceso." description={p.rejection_reason ? `Comentario de la empresa: ${p.rejection_reason}` : undefined} />
      )}

      {p.cover_letter && (
        <details className="postulacion-mensaje">
          <summary>Tu mensaje</summary>
          <p>{p.cover_letter}</p>
        </details>
      )}
    </article>
  )
}

function MisPostulaciones() {
  const { message } = App.useApp()
  const [postulaciones, setPostulaciones] = useState(null) // null = cargando
  const [error, setError] = useState('')
  const [situacion, setSituacion] = useState('')
  const [estados, setEstados] = useState([])
  const [busqueda, setBusqueda] = useState('')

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
  const texto = busqueda.trim().toLowerCase()
  const pasa = {
    texto: (p) => !texto || `${p.offer.title} ${p.offer.company?.name ?? ''}`.toLowerCase().includes(texto),
    situacion: (p) => !situacion || (situacion === 'proceso') === EN_PROCESO.includes(p.state),
    estado: (p) => !estados.length || estados.includes(p.state),
  }
  // Los conteos de cada faceta aplican los demás filtros, no el suyo.
  const conFiltros = (excepto) => lista.filter((p) => Object.entries(pasa).every(([k, f]) => k === excepto || f(p)))
  const visibles = conFiltros(null)
  // Paginación del tamaño de la pantalla (regla de todas las listas).
  const [refLista, porPagina] = usePorPagina({ selector: '.postulacion' })
  const paginacion = usePaginacion(visibles, porPagina, `${texto}|${situacion}|${estados}`)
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
      <header className="empresa-encabezado">
        <div>
          <h2>Mis postulaciones</h2>
          <p>{enProceso.length} en proceso · {lista.length} en total</p>
        </div>
      </header>

      <BarraFiltros
        busqueda={{ valor: busqueda, onChange: setBusqueda, placeholder: 'Buscar por oferta o empresa...' }}
        facetas={facetas}
      />

      {error && <Alert type="error" showIcon title={error} />}
      {postulaciones === null && <div className="tarjeta"><Skeleton avatar active /></div>}

      <div ref={refLista} className="lista-paginada">
        {paginacion.visibles.map((p) => <TarjetaPostulacion key={p.id} postulacion={p} onRetirar={retirar} />)}
      </div>
      <Paginacion paginacion={paginacion} unidad={['postulación', 'postulaciones']} />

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
