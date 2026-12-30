import { Alert, App, Button, Collapse, Popconfirm, Rate, Skeleton, Space } from 'antd'
import EstadoVacio from '../dashboard/EstadoVacio'
import { IconApunte } from '../../assets/icons/dashboard/Iconos'
import { parseApiError } from '../../api/errors'
import useAuth from '../../hooks/useAuth'
import { PERMISO, tienePermiso } from '../../utils/permisos'
import { fechaHora } from '../../utils/postulaciones'

// Pestaña "Apuntes" del detalle del candidato (Entrevistas). Los apuntes son del estudiante dentro de
// la empresa: se ven desde cualquiera de sus postulaciones a ella.
// Cada quien edita solo los suyos; borra los suyos (o cualquiera, si es el owner). La API lo
// vuelve a revisar: aquí solo se muestran u ocultan los botones.
//   notas:    lo que devuelve useApuntes
//   onEditar: (apunte | null) abre el submodal para editarlo, o para uno nuevo con null
function ApuntesCandidato({ notas, onEditar }) {
  const { user } = useAuth()
  const { message } = App.useApp()
  const puedeCrear = tienePermiso(user, PERMISO.CREAR_APUNTES)
  const puedeEditar = tienePermiso(user, PERMISO.EDITAR_APUNTES)
  const puedeBorrar = tienePermiso(user, PERMISO.BORRAR_APUNTES)
  const { apuntes, error } = notas

  const borrar = (id) => notas.borrar(id)
    .then(() => message.success('Apunte borrado.'))
    .catch((err) => message.error(parseApiError(err).message))

  const items = (apuntes ?? []).map((a) => {
    const editable = a.mine && puedeEditar
    const borrable = a.can_delete && puedeBorrar
    return {
      key: a.id,
      label: (
        <div className="apunte-cabecera">
          <strong>{a.author}</strong>
          <span>{fechaHora(a.created_at)}{a.updated_at !== a.created_at ? ' · editado' : ''}</span>
        </div>
      ),
      extra: a.rating ? <Rate disabled value={a.rating} className="apunte-estrellas" /> : null,
      children: (
        <div className="apunte-cuerpo">
          {a.offer && <p className="apunte-oferta">Oferta: {a.offer.title}</p>}
          <p>{a.body}</p>
          {(editable || borrable) && (
            <Space>
              {editable && <Button size="small" onClick={() => onEditar(a)}>Editar</Button>}
              {borrable && (
                <Popconfirm title="¿Borrar este apunte?" description="No se puede deshacer." okText="Borrar" okButtonProps={{ danger: true }} cancelText="Cancelar" onConfirm={() => borrar(a.id)}>
                  <Button size="small" danger>Borrar</Button>
                </Popconfirm>
              )}
            </Space>
          )}
        </div>
      ),
    }
  })

  return (
    <div className="candidato-pestana">
      <div className="candidato-pestana-barra">
        <p>Solo los ve tu equipo; el estudiante no.</p>
        {puedeCrear && apuntes && <Button icon={<IconApunte />} onClick={() => onEditar(null)}>Agregar apunte</Button>}
      </div>

      {error && <Alert type="error" showIcon title={error} />}
      {!apuntes && !error && <Skeleton active paragraph={{ rows: 3 }} />}
      {apuntes?.length === 0 && (
        <EstadoVacio
          Icono={IconApunte}
          titulo="Sin apuntes todavía"
          texto={puedeCrear ? 'Registra tus impresiones de la entrevista con el botón de arriba.' : 'Aquí aparecerán las impresiones de quienes lo entrevisten.'}
        />
      )}
      {apuntes?.length > 0 && <Collapse items={items} defaultActiveKey={[apuntes[0].id]} />}
    </div>
  )
}

export default ApuntesCandidato
