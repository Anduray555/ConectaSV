import { useEffect, useState } from 'react'
import { Alert, App, Skeleton, Tabs } from 'antd'
import { studentDeliveryApi } from '../../api/tracking'
import { descargarArchivo } from '../../api/descargas'
import { parseApiError } from '../../api/errors'
import EstadoVacio from '../dashboard/EstadoVacio'
import { IconSeguimiento } from '../../assets/icons/dashboard/Iconos'
import Entregables from './Entregables'
import FormEntrega from './FormEntrega'
import { GanttEstudiante } from './Gantt'

// Servicio social con entregables, del lado del estudiante (Seguimiento, parte 3): pestañas Entregas,
// Gantt y Oferta. `oferta` es el contenido ya armado de la última.
function EntregasServicio({ servicio: s, oferta, onCambio }) {
  const { message } = App.useApp()
  const [carpeta, setCarpeta] = useState(null)
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState('')
  const [entregando, setEntregando] = useState(null)

  const id = s.application_id
  useEffect(() => {
    let vigente = true
    studentDeliveryApi.book(id)
      .then((datos) => vigente && setCarpeta(datos))
      .catch((err) => vigente && setError(parseApiError(err).message))
    return () => { vigente = false }
  }, [id])

  async function bajar(clave, url, nombre) {
    setOcupado(clave)
    try {
      await descargarArchivo(url, nombre)
    } catch (err) {
      message.error(err.message)
    } finally {
      setOcupado('')
    }
  }

  const acciones = {
    onEntregar: setEntregando,
    onArchivo: (e) => bajar('', studentDeliveryApi.fileUrl(e.id), e.file_name),
    onReporte: (t) => bajar('', studentDeliveryApi.reportUrl(id, t.id), t.report.name),
    onPdf: (t) => bajar(`pdf:${t.id}`, `${studentDeliveryApi.reportUrl(id, t.id)}/pdf`, 'entregable.pdf'),
  }

  async function entregar(tarea, valores) {
    const datos = await studentDeliveryApi.submit(id, tarea.id, valores)
    setCarpeta(datos)
    onCambio?.(datos)
    setEntregando(null)
    message.success('Entrega enviada a revisión.')
  }

  const cargar = (contenido) => {
    if (error) return <Alert type="error" showIcon title={error} />
    return carpeta ? contenido() : <Skeleton active paragraph={{ rows: 4 }} />
  }

  return (
    <>
      <Tabs
        items={[
          { key: 'entregas', label: 'Entregas', children: cargar(() => <Entregables carpeta={carpeta} modo="estudiante" acciones={acciones} ocupado={ocupado} />) },
          {
            key: 'gantt',
            label: 'Gantt',
            children: cargar(() => (carpeta.tasks.length > 0
              ? <GanttEstudiante inicio={carpeta.offer.start_date} fin={carpeta.offer.end_date} tareas={carpeta.tasks} />
              : <EstadoVacio Icono={IconSeguimiento} titulo="Todavía no hay tareas" texto="El Gantt aparece cuando la empresa cree las tareas." />)),
          },
          { key: 'oferta', label: 'Oferta', children: oferta },
        ]}
      />
      {entregando && <FormEntrega tarea={entregando} onEntregar={entregar} onCerrar={() => setEntregando(null)} />}
    </>
  )
}

export default EntregasServicio
