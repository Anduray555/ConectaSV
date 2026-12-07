import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Alert, Avatar, Select, Skeleton } from 'antd'
import { companyApplicationsApi } from '../../api/applications'
import { companyOffersApi } from '../../api/offers'
import { parseApiError } from '../../api/errors'
import EstadoVacio from '../../components/dashboard/EstadoVacio'
import { IconPerfil } from '../../assets/icons/dashboard/Iconos'
import { fechaCorta } from '../../utils/ofertas'
import { ESTADOS_POSTULACION, iniciales } from '../../utils/postulaciones'
import DetalleCandidato from './DetalleCandidato'

// Candidatos: postulaciones a las ofertas de la empresa (owner y reclutadores).
// Los filtros (oferta y estado) viven en la URL para poder enlazarlos desde el dashboard.
// Sin filtro de estado no se muestran las retiradas; tienen su propia pestaña.

const ESTADOS = ['pending', 'reviewing', 'interview', 'selected', 'rejected', 'withdrawn']

function TarjetaCandidato({ postulacion: p, onAbrir }) {
  const estado = ESTADOS_POSTULACION[p.state]

  return (
    <button type="button" className="tarjeta empresa-candidato" onClick={() => onAbrir(p.id)}>
      <Avatar className="siglas" src={p.student.avatar_url} size={45} style={{ background: '#edf2ff', color: '#1a5bfa', fontWeight: 700 }}>
        {iniciales(p.student.name)}
      </Avatar>

      <div>
        <h3>{p.student.name}</h3>
        <p>{p.student.career.name} · {p.student.university.short_name ?? p.student.university.name}</p>
        <p className="empresa-candidato-oferta">{p.offer.title} · {p.offer.type} · postuló el {fechaCorta(p.created_at)}</p>
        <ul className="etiquetas">
          {p.student.tags.slice(0, 6).map((t) => (
            <li key={t.id} className={p.matched_tag_ids.includes(t.id) ? 'coincide' : undefined}>{t.name}</li>
          ))}
        </ul>
      </div>

      <div className="empresa-candidato-estado">
        <span className={`empresa-estado ${estado.clase}`}>{estado.texto}</span>
        <span className="empresa-match">{p.match}%<small>compatibilidad</small></span>
      </div>
    </button>
  )
}

function CandidatosEmpresa() {
  const [params, setParams] = useSearchParams()
  const estadoUrl = params.get('estado') ?? ''
  const estado = ESTADOS.includes(estadoUrl) ? estadoUrl : '' // un valor inválido en la URL = Todos
  const ofertaId = params.get('oferta') ?? ''

  const [ofertas, setOfertas] = useState([])
  // Resultado de la última consulta con sus filtros: si no son los actuales, está cargando.
  const [resultado, setResultado] = useState({ filtros: null, lista: [], conteos: {} })
  const [error, setError] = useState('')
  const [abierta, setAbierta] = useState(null) // id de la postulación en el panel lateral
  const [version, setVersion] = useState(0) // sube tras un cambio para recargar sin esqueleto
  const filtros = `${ofertaId}|${estado}`

  useEffect(() => {
    companyOffersApi.list().then(setOfertas).catch(() => {})
  }, [])

  useEffect(() => {
    let vigente = true
    companyApplicationsApi.list({ offer: ofertaId || undefined, state: estado || undefined })
      .then(({ lista, conteos }) => vigente && setResultado({ filtros, lista, conteos }))
      .catch((err) => {
        if (!vigente) return
        setError(parseApiError(err).message)
        setResultado({ filtros, lista: [], conteos: {} })
      })
    return () => { vigente = false }
  }, [filtros, ofertaId, estado, version])

  // Guarda el filtro en la URL; un valor vacío lo quita.
  function filtrar(nombre, valor) {
    const nuevos = new URLSearchParams(params)
    if (valor) nuevos.set(nombre, valor)
    else nuevos.delete(nombre)
    setParams(nuevos)
  }

  // El panel avisa cada cambio (incluido Pendiente -> En revisión al abrirlo): se actualiza la
  // tarjeta al momento y se vuelven a pedir los conteos.
  const alCambiar = useCallback((actualizada) => {
    setResultado((r) => ({ ...r, lista: r.lista.map((x) => (x.id === actualizada.id ? actualizada : x)) }))
    setVersion((v) => v + 1)
  }, [])

  const cargando = resultado.filtros !== filtros
  const { lista, conteos } = resultado
  const total = ESTADOS.filter((e) => e !== 'withdrawn').reduce((suma, e) => suma + (conteos[e] ?? 0), 0)
  const opcionesEstado = [
    { value: '', label: `Todos (${total})` },
    ...ESTADOS.map((e) => ({ value: e, label: `${ESTADOS_POSTULACION[e].texto} (${conteos[e] ?? 0})` })),
  ]

  return (
    <section className="empresa-vista">
      <header className="empresa-encabezado">
        <div>
          <h2>Candidatos</h2>
          <p>{total} {total === 1 ? 'postulación activa' : 'postulaciones activas'}{ofertaId ? ' en esta oferta' : ''}</p>
        </div>
      </header>

      <div className="empresa-filtros">
        <Select
          value={ofertaId}
          onChange={(v) => filtrar('oferta', v)}
          style={{ minWidth: 280 }}
          options={[
            { value: '', label: 'Todas las ofertas' },
            ...ofertas.filter((o) => o.status !== 'draft').map((o) => ({ value: String(o.id), label: o.title })),
          ]}
          aria-label="Oferta"
        />
        {/* Botones que se acomodan en varias líneas (con 7 estados, Segmented se corta). */}
        <menu className="filtros" aria-label="Estado del candidato">
          {opcionesEstado.map((o) => (
            <li key={o.value}>
              <button type="button" className={estado === o.value ? 'activo' : ''} aria-pressed={estado === o.value} onClick={() => filtrar('estado', o.value)}>
                {o.label}
              </button>
            </li>
          ))}
        </menu>
      </div>

      {error && <Alert type="error" showIcon closable title={error} onClose={() => setError('')} />}
      {cargando && <div className="tarjeta"><Skeleton avatar active /></div>}

      {!cargando && lista.map((p) => <TarjetaCandidato key={p.id} postulacion={p} onAbrir={setAbierta} />)}

      {!cargando && lista.length === 0 && (
        <EstadoVacio
          Icono={IconPerfil}
          titulo={total === 0 && !estado ? 'Aún no tienes candidatos' : 'Sin candidatos con estos filtros'}
          texto={total === 0 && !estado
            ? 'Cuando los estudiantes postulen a tus ofertas publicadas, aparecerán aquí con su compatibilidad.'
            : 'Prueba con otra oferta u otro estado.'}
        />
      )}

      <DetalleCandidato id={abierta} onCerrar={() => setAbierta(null)} onCambio={alCambiar} />
    </section>
  )
}

export default CandidatosEmpresa
