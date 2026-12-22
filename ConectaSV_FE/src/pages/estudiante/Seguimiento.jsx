import { useEffect, useState } from 'react'
import { Alert, App, Avatar, Skeleton, Tabs } from 'antd'
import { studentTimeLogApi, studentTrackingApi } from '../../api/tracking'
import { parseApiError } from '../../api/errors'
import { descargarArchivo } from '../../api/descargas'
import Bitacora from '../../components/seguimiento/Bitacora'
import EntregasServicio from '../../components/seguimiento/EntregasServicio'
import FormRegistro from '../../components/seguimiento/FormRegistro'
import EstadoVacio from '../../components/dashboard/EstadoVacio'
import ListaUnificada, { FilaLista } from '../../components/dashboard/ListaUnificada'
import ModalApp from '../../components/dashboard/ModalApp'
import { CuerpoOferta } from '../../components/dashboard/DetalleOferta'
import { IconSeguimiento } from '../../assets/icons/dashboard/Iconos'
import { TIPOS_SEGUIMIENTO, fechaCorta } from '../../utils/ofertas'
import { ESTADOS_POSTULACION } from '../../utils/postulaciones'
import { horas } from '../../utils/bitacora'

// Pestaña Seguimiento del estudiante (DECISIONES.md › Seguimiento): sus servicios sociales, es decir,
// las ofertas de servicio social en las que lo seleccionaron. Cada una dice cómo se controla su avance
// (bitácora de horas o entregables). Con bitácora (parte 2) registra sus actividades, las envía
// (una a una o el mes completo) y descarga el reporte mensual; con entregables (parte 3) sube sus entregas.

function FilaServicio({ servicio: s, onAbrir }) {
  const o = s.offer
  const estado = ESTADOS_POSTULACION[s.state]
  return (
    <FilaLista
      onAbrir={onAbrir}
      avatar={<Avatar src={o.company?.logo_url} shape="square">{o.company?.name?.slice(0, 2).toUpperCase()}</Avatar>}
      titulo={o.title}
      meta={`${o.company?.name} · ${TIPOS_SEGUIMIENTO[o.tracking_type]?.texto ?? ''} · ${horas(s.validated_hours)} de ${horas(o.total_hours)} validadas · Del ${fechaCorta(o.start_date)} al ${fechaCorta(o.end_date)}`}
      lado={<span className={`empresa-estado ${estado.clase}`}>{estado.texto}</span>}
    />
  )
}

// Bitácora del servicio abierto: carga el libro y maneja registrar, corregir, borrar y enviar.
function BitacoraEstudiante({ servicio: s, onCambio }) {
  const { message } = App.useApp()
  const [libro, setLibro] = useState(null)
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState('')
  // Formulario: null = cerrado; { registro: null } = nuevo; { registro } = corregir. `n` lo vuelve a montar limpio.
  const [form, setForm] = useState(null)

  const id = s.application_id
  useEffect(() => {
    let vigente = true
    studentTimeLogApi.book(id)
      .then((datos) => vigente && setLibro(datos))
      .catch((err) => vigente && setError(parseApiError(err).message))
    return () => { vigente = false }
  }, [id])

  const actualizar = (datos) => {
    setLibro(datos)
    onCambio?.(datos)
  }
  const recargar = () => studentTimeLogApi.book(id).then(actualizar)

  async function correr(clave, fn, exito) {
    setOcupado(clave)
    try {
      await fn()
      if (exito) message.success(exito)
    } catch (err) {
      message.error(err.isAxiosError ? parseApiError(err).message : err.message)
    } finally {
      setOcupado('')
    }
  }

  const acciones = {
    onNuevo: () => setForm({ registro: null, n: Date.now() }),
    onEditar: (registro) => setForm({ registro, n: Date.now() }),
    onBorrar: (l) => correr(`log:${l.id}`, async () => { await studentTimeLogApi.remove(l.id); await recargar() }, 'Registro borrado.'),
    onEnviar: (l) => correr(`enviar:${l.id}`, async () => actualizar(await studentTimeLogApi.submit(l.id)), 'Registro enviado a validar.'),
    onEnviarMes: (m) => correr(`mes:${m.month}`, async () => actualizar(await studentTimeLogApi.submitMonth(id, m.month)), `Enviaste ${m.label} a validar.`),
    onReporte: (m) => correr(`pdf:${m.month}`, () => descargarArchivo(studentTimeLogApi.reportUrl(id, m.month), `bitacora-${m.month}.pdf`)),
    onEvidencia: (l) => correr('', () => descargarArchivo(studentTimeLogApi.evidenceUrl(l.id), l.evidence_name)),
  }

  async function guardar(valores) {
    const editando = form.registro
    if (editando) await studentTimeLogApi.update(editando.id, valores)
    else await studentTimeLogApi.create(id, valores)
    await recargar()
    setForm(null)
    message.success(editando ? 'Cambios guardados.' : 'Actividad registrada.')
  }

  // Un registro por fecha: las ya usadas salen bloqueadas (menos la del registro que se edita).
  const ocupadas = (libro?.months ?? [])
    .flatMap((m) => m.logs)
    .filter((l) => l.id !== form?.registro?.id)
    .map((l) => l.work_date)

  if (error) return <Alert type="error" showIcon title={error} />
  if (!libro) return <Skeleton active paragraph={{ rows: 4 }} />

  return (
    <>
      <Bitacora libro={libro} modo="estudiante" acciones={acciones} ocupado={ocupado} />
      {form && (
        <FormRegistro
          key={form.n}
          abierto
          registro={form.registro}
          minimo={libro.min_date}
          maximo={libro.max_date}
          ocupadas={ocupadas}
          onGuardar={guardar}
          onCerrar={() => setForm(null)}
        />
      )}
    </>
  )
}

function DetalleServicio({ servicio: s, onCerrar, onCambio }) {
  const estado = s && ESTADOS_POSTULACION[s.state]
  const conBitacora = s?.offer.tracking_type === 'time_log'

  const oferta = s && <CuerpoOferta oferta={s.offer} insignia={<span className={`empresa-estado ${estado.clase}`}>{estado.texto}</span>} />

  return (
    <ModalApp
      abierto={Boolean(s)}
      onCerrar={onCerrar}
      icono={IconSeguimiento}
      titulo={s?.offer.title ?? 'Mi servicio social'}
      descripcion={s && `${s.offer.company?.name}${s.selected_at ? ` · Seleccionado el ${fechaCorta(s.selected_at)}` : ''}`}
      ancho={900}
      cancelar="Cerrar"
    >
      {s && conBitacora && (
        <Tabs
          items={[
            { key: 'bitacora', label: 'Bitácora', children: <BitacoraEstudiante servicio={s} onCambio={onCambio} /> },
            { key: 'oferta', label: 'Oferta', children: oferta },
          ]}
        />
      )}
      {s && !conBitacora && <EntregasServicio key={s.application_id} servicio={s} oferta={oferta} onCambio={onCambio} />}
    </ModalApp>
  )
}

function Seguimiento() {
  const [servicios, setServicios] = useState(null) // null = cargando
  const [error, setError] = useState('')
  const [abiertoId, setAbiertoId] = useState(null)

  useEffect(() => {
    studentTrackingApi.list()
      .then(setServicios)
      .catch((err) => {
        setError(parseApiError(err).message)
        setServicios([])
      })
  }, [])

  const lista = servicios ?? []

  return (
    <section className="explorar">
      {error && <Alert type="error" showIcon title={error} />}

      <ListaUnificada
        items={lista}
        getKey={(s) => s.application_id}
        cargando={servicios === null}
        unidad={['servicio social', 'servicios sociales']}
        fila={(s) => <FilaServicio servicio={s} onAbrir={() => setAbiertoId(s.application_id)} />}
        vacio={(
          <EstadoVacio
            Icono={IconSeguimiento}
            titulo="Todavía no tienes un servicio social en curso"
            texto="Cuando una empresa te seleccione en una oferta de servicio social, aquí llevarás el control de tus horas o entregas."
            accion={{ texto: 'Explorar ofertas', ruta: '/dashboard/explorar' }}
          />
        )}
      />

      <DetalleServicio
        servicio={lista.find((s) => s.application_id === abiertoId) ?? null}
        onCerrar={() => setAbiertoId(null)}
        // Al registrar o enviar, la fila de la lista refleja las horas validadas y el estado.
        onCambio={(libro) => setServicios((actual) => actual.map((s) => (s.application_id === libro.application_id
          ? { ...s, state: libro.state, validated_hours: libro.summary.validated_hours }
          : s)))}
      />
    </section>
  )
}

export default Seguimiento
