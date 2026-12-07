import { Avatar, Button } from 'antd'
import { IconPin } from '../../assets/icons/dashboard/Iconos'
import { tiposOferta } from '../../data/dashboard'
import { claveTipo, colorMatch, fechaCorta, haceCuanto, textoHoras, textoPago, textoUbicacion } from '../../utils/ofertas'

// Tarjeta de oferta en Explorar (estudiante). `oferta` viene de GET /student/offers:
// trae la compatibilidad (match) y qué habilidades del estudiante coinciden (matched_tag_ids).
// Solo llegan ofertas a las que aún no postuló.
// Al hacer clic en la tarjeta se abre el detalle completo (onAbrir).

function TarjetaOferta({ oferta: o, onAbrir, onPostular }) {
  const tipo = claveTipo(o.type.name)
  const coinciden = new Set(o.matched_tag_ids ?? [])
  const pago = textoPago(o)

  return (
    <article
      className="tarjeta oferta oferta-clicable"
      role="button"
      tabIndex={0}
      aria-label={`Ver detalle de ${o.title}`}
      onClick={() => onAbrir(o)}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault()
          onAbrir(o)
        }
      }}
    >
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

      <small className="oferta-pie">
        Publicada {haceCuanto(o.published_at)} · Postula hasta el {fechaCorta(o.application_deadline)}
        {' · '}{o.slots} {o.slots === 1 ? 'vacante' : 'vacantes'}
        {' · '}<span className="oferta-ver-mas">Ver detalle</span>
      </small>

      <div className="oferta-postular" onClick={(e) => e.stopPropagation()}>
        <Button type="primary" onClick={() => onPostular(o)}>Postular</Button>
      </div>
    </article>
  )
}

export default TarjetaOferta
