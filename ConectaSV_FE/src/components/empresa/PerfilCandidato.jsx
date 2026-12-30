import { useState } from 'react'

const HABILIDADES_VISIBLES = 10

// Pestaña "Perfil" del detalle del candidato: habilidades (primero las que pide la oferta) y el
// mensaje con el que postuló.
function PerfilCandidato({ postulacion: p }) {
  const [todas, setTodas] = useState(false)
  const coincide = (t) => p.matched_tag_ids.includes(t.id)
  const habilidades = [...p.student.tags].sort((a, b) => coincide(b) - coincide(a))
  const visibles = todas ? habilidades : habilidades.slice(0, HABILIDADES_VISIBLES)
  const ocultas = habilidades.length - visibles.length

  return (
    <div className="candidato-pestana candidato-detalle">
      <section>
        <h4>Habilidades del candidato</h4>
        <ul className="etiquetas">
          {visibles.map((t) => (
            <li key={t.id} className={coincide(t) ? 'coincide' : undefined}>{t.name}{coincide(t) && ' (coincide)'}</li>
          ))}
          {ocultas > 0 && <li><button type="button" className="candidato-mas" onClick={() => setTodas(true)}>+{ocultas} más</button></li>}
          {habilidades.length === 0 && <li>Sin habilidades registradas</li>}
        </ul>
      </section>
      <section>
        <h4>Mensaje del estudiante</h4>
        <p className="candidato-mensaje candidato-mensaje-caja">{p.cover_letter || 'No escribió un mensaje.'}</p>
      </section>
    </div>
  )
}

export default PerfilCandidato
