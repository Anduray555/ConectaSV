import { Avatar, Button, Descriptions } from 'antd'
import ModalApp from './ModalApp'
import { IconProyecto } from '../../assets/icons/dashboard/Iconos'
import { tiposOferta } from '../../data/dashboard'
import { claveTipo, colorMatch, fechaCorta, haceCuanto, textoHoras, textoPago, textoSeguimiento, textoUbicacion } from '../../utils/ofertas'

// Todo el detalle de una oferta tal como lo ve el estudiante. Lo usan el modal de Explorar e Inicio
// (con compatibilidad) y el detalle de una postulación (sin el %, pero con las habilidades que coinciden).
// `insignia`: viñeta opcional junto a la del tipo (p. ej. el estado en Detalle de la postulación).
export function CuerpoOferta({ oferta: o, insignia = null }) {
  const tipo = claveTipo(o.type.name)
  const conMatch = o.match !== undefined
  const coinciden = new Set(o.matched_tag_ids ?? [])
  const web = o.company?.web_site
  // Un sitio guardado sin protocolo ("acme.com") se abre como enlace externo, no como ruta local.
  const enlaceWeb = web && (/^https?:\/\//i.test(web) ? web : `https://${web}`)

  return (
    <div className="detalle-oferta">
      <header className="detalle-oferta-cabecera">
        <Avatar src={o.company?.logo_url} shape="square" size={56} style={{ background: '#edf2ff', color: '#1a5bfa', fontWeight: 700 }}>
          {o.company?.name?.slice(0, 2).toUpperCase()}
        </Avatar>
        <div>
          <h3>{o.title}</h3>
          <p>{o.company?.name}</p>
        </div>
        <span className="detalle-oferta-insignias">
          {insignia}
          <strong className={`tipo ${tipo}`}>{tiposOferta[tipo]}</strong>
        </span>
      </header>

      {conMatch && (
        <div className={`oferta-match ${colorMatch(o.match)}`}>
          <span className="oferta-match-barra"><i style={{ width: `${o.match}%` }} /></span>
          <b>{o.match}% compatible</b>
          <small>Tienes {coinciden.size} de {o.tags.length} habilidades que pide</small>
        </div>
      )}

      {/* Filas opcionales con "? : null" y no con "&&": un texto vacío (p. ej. el pago de servicio
          social) se dibujaba como una fila vacía en la tabla. */}
      <Descriptions column={1} size="small" bordered styles={{ label: { width: 170 } }}>
        <Descriptions.Item label="Modalidad">{textoUbicacion(o)}</Descriptions.Item>
        {textoHoras(o) ? <Descriptions.Item label="Horas">{textoHoras(o)}</Descriptions.Item> : null}
        {/* Servicio social: cómo se controlará su avance (se elige al crear la oferta). */}
        {textoSeguimiento(o) ? <Descriptions.Item label="Seguimiento">{textoSeguimiento(o)}</Descriptions.Item> : null}
        {textoPago(o) ? <Descriptions.Item label={tipo === 'empleo' ? 'Salario' : 'Pago'}>{textoPago(o)}</Descriptions.Item> : null}
        <Descriptions.Item label="Periodo">
          {o.end_date ? `Del ${fechaCorta(o.start_date)} al ${fechaCorta(o.end_date)}` : `Inicia el ${fechaCorta(o.start_date)}`}
        </Descriptions.Item>
        <Descriptions.Item label="Postulaciones hasta">{fechaCorta(o.application_deadline)}</Descriptions.Item>
        <Descriptions.Item label="Vacantes">{o.slots}</Descriptions.Item>
        {o.published_at ? <Descriptions.Item label="Publicada">{haceCuanto(o.published_at)}</Descriptions.Item> : null}
      </Descriptions>

      <section>
        <h4>Descripción</h4>
        <p className="detalle-oferta-texto">{o.description}</p>
      </section>

      <section>
        <h4>Habilidades que pide</h4>
        <ul className="etiquetas">
          {o.tags.map((t) => (
            <li key={t.id} className={coinciden.has(t.id) ? 'coincide' : undefined}>{t.name}</li>
          ))}
        </ul>
        {/* Explorar trae match y matched_tag_ids; Mis postulaciones, solo matched_tag_ids. */}
        {o.matched_tag_ids && <small className="detalle-oferta-nota">En verde, las que ya tienes en tu perfil.</small>}
      </section>

      <section>
        <h4>Sobre la empresa</h4>
        {o.company?.description && <p className="detalle-oferta-empresa">{o.company.description}</p>}
        <Descriptions column={1} size="small">
          <Descriptions.Item label="Nombre">{o.company?.name}</Descriptions.Item>
          {o.company?.sector ? <Descriptions.Item label="Sector">{o.company.sector}</Descriptions.Item> : null}
          {o.company?.department && (
            <Descriptions.Item label="Ubicación">{[o.company.municipality, o.company.department].filter(Boolean).join(', ')}</Descriptions.Item>
          )}
          {web && (
            <Descriptions.Item label="Sitio web">
              <a href={enlaceWeb} target="_blank" rel="noopener noreferrer">{web}</a>
            </Descriptions.Item>
          )}
        </Descriptions>
      </section>
    </div>
  )
}

// Detalle de una oferta (Explorar e Inicio). `oferta` viene de GET /student/offers; null = cerrado.
// Desde aquí también se puede postular.
function DetalleOferta({ oferta: o, onCerrar, onPostular }) {
  return (
    <ModalApp
      abierto={Boolean(o)}
      onCerrar={onCerrar}
      icono={IconProyecto}
      titulo="Detalle de la oferta"
      descripcion={o && `Postula hasta el ${fechaCorta(o.application_deadline)}.`}
      ancho={760}
      cancelar="Cerrar"
      acciones={o && <Button type="primary" onClick={() => onPostular(o)}>Postular</Button>}
    >
      {o && <CuerpoOferta oferta={o} />}
    </ModalApp>
  )
}

export default DetalleOferta
