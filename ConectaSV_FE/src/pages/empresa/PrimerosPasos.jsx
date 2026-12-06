import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Progress } from 'antd'
import { companyMembersApi } from '../../api/members'

// "Primeros pasos" del dashboard de empresa: una lista de tareas con su avance.
// Se calcula con datos reales de la sesión; desaparece cuando todo está completo.
// Solo la ve el owner (los reclutadores no pueden invitar ni cambiar el logo).
function PrimerosPasos({ empresa, totalOfertas }) {
  const [miembros, setMiembros] = useState(null)

  useEffect(() => {
    companyMembersApi.list().then((lista) => setMiembros(lista.length)).catch(() => setMiembros(null))
  }, [])

  const aprobada = empresa.status === 'approved'
  const pasos = [
    {
      hecho: aprobada,
      texto: 'Aprobación de tu empresa',
      detalle: empresa.status === 'rejected' ? 'Corrige tus datos desde el aviso de arriba.' : 'Un administrador revisa tus datos.',
    },
    { hecho: Boolean(empresa.logo_url), texto: 'Sube el logo de tu empresa', ruta: '/empresa/perfil' },
    { hecho: (miembros ?? 0) > 1, texto: 'Invita a tu equipo de reclutadores', ruta: '/empresa/reclutadores' },
    {
      hecho: totalOfertas > 0,
      texto: 'Publica tu primera oferta',
      ruta: aprobada ? '/empresa/ofertas' : null,
      detalle: aprobada ? null : 'Disponible cuando tu empresa sea aprobada.',
    },
  ]

  const hechos = pasos.filter((p) => p.hecho).length
  if (hechos === pasos.length) return null

  return (
    <section className="tarjeta primeros-pasos">
      <header>
        <div>
          <h3>Primeros pasos</h3>
          <p>{hechos} de {pasos.length} completados</p>
        </div>
        <Progress type="circle" percent={Math.round((hechos / pasos.length) * 100)} size={54} strokeColor="#1a5bfa" />
      </header>
      <ol>
        {pasos.map((p) => (
          <li key={p.texto} className={p.hecho ? 'hecho' : ''}>
            <span className="paso-marca" aria-hidden="true">{p.hecho ? '✓' : ''}</span>
            <div>
              {p.ruta && !p.hecho ? <Link to={p.ruta}>{p.texto}</Link> : <strong>{p.texto}</strong>}
              {p.detalle && !p.hecho && <small>{p.detalle}</small>}
            </div>
            <span className="admin-solo-lector">{p.hecho ? 'Completado' : 'Pendiente'}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}

export default PrimerosPasos
