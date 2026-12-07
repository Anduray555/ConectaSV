import { useState } from 'react'
import { Avatar } from 'antd'
import { IconPin } from '../../assets/icons/dashboard/Iconos'
import { tiposOferta } from '../../data/dashboard'
import { claveTipo, fechaCorta, haceCuanto, textoHoras, textoPago, textoUbicacion } from '../../utils/ofertas'

// Tarjeta de oferta en Explorar (estudiante). `oferta` viene de GET /student/offers:
// trae la compatibilidad (match) y qué habilidades del estudiante coinciden (matched_tag_ids).

const colorMatch = (match) => (match >= 70 ? 'alto' : match >= 40 ? 'medio' : 'bajo')

function TarjetaOferta({ oferta: o }) {
  const [abierta, setAbierta] = useState(false)
  const tipo = claveTipo(o.type.name)
  const coinciden = new Set(o.matched_tag_ids ?? [])
  const pago = textoPago(o)

  return (
    <article className="tarjeta oferta">
      <Avatar className="siglas" src={o.company?.logo_url} shape="square" size={45} style={{ background: '#edf2ff', color: '#1a5bfa', fontWeight: 700 }}>
        {o.company?.name?.slice(0, 2).toUpperCase()}
      </Avatar>
      <h3>{o.title}</h3>
      <strong className={`tipo ${tipo}`}>{tiposOferta[tipo]}</strong>
      <p className="compania">{o.company?.name}</p>
      <p className="info">
        <IconPin /> {textoUbicacion(o)}
        {textoHoras(o) && <> · {textoHoras(o)}</>}
        {pago && <> · <b>{pago}</b></>}
      </p>

      <div className={`oferta-match ${colorMatch(o.match)}`}>
        <span className="oferta-match-barra"><i style={{ width: `${o.match}%` }} /></span>
        <b>{o.match}% compatible</b>
        <small>{coinciden.size} de {o.tags.length} habilidades</small>
      </div>

      <ul className="etiquetas">
        {o.tags.map((t) => (
          <li key={t.id} className={coinciden.has(t.id) ? 'coincide' : undefined} title={coinciden.has(t.id) ? 'Tienes esta habilidad' : undefined}>
            {t.name}
          </li>
        ))}
      </ul>

      {abierta && <p className="oferta-descripcion">{o.description}</p>}

      <small className="oferta-pie">
        Publicada {haceCuanto(o.published_at)} · Postula hasta el {fechaCorta(o.application_deadline)}
        {' · '}{o.slots} {o.slots === 1 ? 'vacante' : 'vacantes'}
        {' · '}
        <button type="button" className="oferta-ver-mas" onClick={() => setAbierta(!abierta)}>
          {abierta ? 'Ver menos' : 'Ver descripción'}
        </button>
      </small>
    </article>
  )
}

export default TarjetaOferta
