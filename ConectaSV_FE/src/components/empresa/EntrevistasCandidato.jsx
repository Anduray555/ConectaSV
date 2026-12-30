import { Button, Tag } from 'antd'
import { IconDerecha, IconEmpresa, IconMas, IconRealizada, IconVideo } from '../../assets/icons/dashboard/Iconos'
import { ordenarEntrevistas } from '../../utils/entrevistas'
import { MODALIDAD_ENTREVISTA, SITUACION_ENTREVISTA, fechaHora } from '../../utils/postulaciones'

// Pestaña "Entrevistas" del detalle del candidato: una línea por entrevista; al hacer clic se abre su
// detalle en un submodal, donde se reprograma o cancela.
//   elegidaId: la entrevista desde la que se abrió el candidato; va resaltada.
//   onAgendar: null si no se puede agendar otra (sin permiso o fuera de la etapa de entrevistas).
function EntrevistasCandidato({ entrevistas, elegidaId, onAbrir, onAgendar }) {
  return (
    <div className="candidato-pestana">
      <div className="candidato-pestana-barra">
        <p>Haz clic en una entrevista para ver su detalle{onAgendar ? ', reprogramarla o cancelarla' : ''}.</p>
        {onAgendar && <Button icon={<IconMas />} onClick={onAgendar}>Agendar otra</Button>}
      </div>

      <ul className="candidato-entrevistas">
        {ordenarEntrevistas(entrevistas).map((e) => {
          const situacion = SITUACION_ENTREVISTA[e.status]
          const Icono = e.status === 'done' ? IconRealizada : e.modality === 'virtual' ? IconVideo : IconEmpresa
          return (
            <li key={e.id}>
              <button type="button" className={`${e.status}${e.id === elegidaId ? ' elegida' : ''}`} onClick={() => onAbrir(e)}>
                <Icono />
                <span className="candidato-entrevista-datos">
                  <strong>{fechaHora(e.at)}</strong> · {MODALIDAD_ENTREVISTA[e.modality]}
                </span>
                {e.rescheduled && e.status !== 'cancelled' && <Tag color="orange">Reprogramada</Tag>}
                <Tag color={situacion.color}>{situacion.texto}</Tag>
                <IconDerecha />
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export default EntrevistasCandidato
