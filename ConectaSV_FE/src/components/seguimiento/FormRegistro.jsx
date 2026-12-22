import { useState } from 'react'
import { Button, DatePicker, Form, Input, InputNumber, Upload } from 'antd'
import dayjs from 'dayjs'
import ModalApp, { SeccionModal } from '../dashboard/ModalApp'
import { IconSeguimiento } from '../../assets/icons/dashboard/Iconos'
import { parseApiError } from '../../api/errors'

// Modal para registrar o corregir una actividad de la bitácora (estudiante).
// Reglas (las vuelve a revisar el backend): fecha dentro del período del servicio (inicio y fin que
// fijó la empresa; de momento se permiten fechas futuras para poder probar), horas en
// medios puntos de 0.5 a 12 (y máx. 12 h por día sumando otros servicios), evidencia opcional: PDF o
// imagen de hasta 5 MB y/o un enlace.
//
//   registro:  null = nuevo; si no, el registro a corregir.
//   minimo, maximo: rango de fechas ('YYYY-MM-DD').
//   ocupadas: fechas que ya tienen un registro: salen bloqueadas en el calendario.
//   onGuardar(valores): promesa; si falla con 422, los errores se ponen en sus campos.
//
// La fecha usa DatePicker y no <Input type="date"> (la convención) porque el calendario nativo no
// puede bloquear días sueltos. El formulario sigue guardando el string 'YYYY-MM-DD'.

const TIPOS = '.pdf,.jpg,.jpeg,.png,.webp'
const MAX_MB = 5

const ISO = 'YYYY-MM-DD'

// Fecha por defecto de un registro nuevo: hoy (ajustado al período del servicio) o, si ya tiene
// registro, el día libre más cercano hacia atrás y luego hacia adelante. Sin días libres: vacía.
function fechaInicial(minimo, maximo, ocupadas) {
  const hoy = dayjs().format(ISO)
  let base = hoy
  if (minimo && hoy < minimo) base = minimo
  else if (maximo && hoy > maximo) base = maximo

  for (const paso of [-1, 1]) {
    let dia = dayjs(base)
    // Hay a lo sumo ocupadas.length días tomados: con uno más ya aparece uno libre.
    for (let i = 0; i <= ocupadas.length; i += 1) {
      const iso = dia.format(ISO)
      if ((minimo && iso < minimo) || (maximo && iso > maximo)) break
      if (!ocupadas.includes(iso)) return iso
      dia = dia.add(paso, 'day')
    }
  }
  return null
}

function FormRegistro({ abierto, registro, minimo, maximo, ocupadas = [], onGuardar, onCerrar }) {
  const [form] = Form.useForm()
  const [guardando, setGuardando] = useState(false)
  const [quitarArchivo, setQuitarArchivo] = useState(false)
  const archivoActual = registro?.has_file && !quitarArchivo ? registro.evidence_name : null

  async function enviar(valores) {
    setGuardando(true)
    try {
      await onGuardar({
        work_date: valores.work_date,
        hours: valores.hours,
        activity: valores.activity,
        evidence_link: valores.evidence_link,
        evidence: valores.evidence?.[0]?.originFileObj ?? null,
        remove_evidence: quitarArchivo,
      })
    } catch (err) {
      const { message, fieldErrors } = parseApiError(err)
      const campos = Object.entries(fieldErrors).map(([name, msg]) => ({ name, errors: [msg] }))
      form.setFields(campos.length ? campos : [{ name: 'activity', errors: [message] }])
    } finally {
      setGuardando(false)
    }
  }

  return (
    <ModalApp
      abierto={abierto}
      onCerrar={onCerrar}
      afterClose={() => setQuitarArchivo(false)}
      icono={IconSeguimiento}
      titulo={registro ? (registro.status === 'returned' ? 'Corregir actividad' : 'Editar actividad') : 'Registrar actividad'}
      descripcion={registro?.status === 'returned' ? 'Corrige lo que pidió la empresa y vuelve a enviarla.' : 'Queda como borrador hasta que la envíes a validar.'}
      acciones={<Button type="primary" htmlType="submit" form="form-registro" loading={guardando}>{registro ? 'Guardar cambios' : 'Registrar'}</Button>}
    >
      <Form
        id="form-registro"
        form={form}
        layout="vertical"
        requiredMark={false}
        onFinish={enviar}
        initialValues={registro
          ? { work_date: registro.work_date, hours: registro.hours, activity: registro.activity, evidence_link: registro.evidence_link }
          : { work_date: fechaInicial(minimo, maximo, ocupadas), hours: 4 }}
      >
        <button type="submit" hidden />
        <SeccionModal titulo="Actividad">
          <div className="form-registro-fila">
            <Form.Item
              name="work_date"
              label="Fecha"
              extra="Los días que ya tienen un registro salen bloqueados."
              getValueProps={(v) => ({ value: v ? dayjs(v) : null })}
              getValueFromEvent={(d) => (d ? d.format(ISO) : null)}
              rules={[
                { required: true, message: 'Indica la fecha.' },
                {
                  validator: (_, v) => {
                    if (!v) return Promise.resolve()
                    if (minimo && v < minimo) return Promise.reject(new Error('Es anterior al inicio del servicio social.'))
                    if (maximo && v > maximo) return Promise.reject(new Error('Es posterior al fin del servicio social.'))
                    if (ocupadas.includes(v)) return Promise.reject(new Error('Ya tienes un registro ese día.'))
                    return Promise.resolve()
                  },
                },
              ]}
            >
              <DatePicker
                format="DD/MM/YYYY"
                minDate={minimo ? dayjs(minimo) : undefined}
                maxDate={maximo ? dayjs(maximo) : undefined}
                disabledDate={(d) => ocupadas.includes(d.format(ISO))}
                allowClear={false}
                autoFocus
                style={{ width: '100%' }}
              />
            </Form.Item>
            <Form.Item
              name="hours"
              label="Horas"
              rules={[
                { required: true, message: 'Indica las horas.' },
                { validator: (_, v) => (v == null || (v * 2) % 1 === 0 ? Promise.resolve() : Promise.reject(new Error('Van en medios puntos (1, 1.5, 2...).'))) },
              ]}
            >
              <InputNumber min={0.5} max={12} step={0.5} style={{ width: '100%' }} suffix="h" />
            </Form.Item>
          </div>
          <Form.Item name="activity" label="¿Qué hiciste?" rules={[{ required: true, whitespace: true, message: 'Describe la actividad.' }]}>
            <Input.TextArea rows={4} maxLength={1000} showCount placeholder="Ej.: Digitalicé y clasifiqué 40 fichas del catálogo de la biblioteca." />
          </Form.Item>
        </SeccionModal>

        <SeccionModal titulo="Evidencia (opcional)">
          {archivoActual && (
            <p className="form-registro-archivo">
              📎 {archivoActual}
              <Button size="small" type="link" danger onClick={() => setQuitarArchivo(true)}>Quitar</Button>
            </p>
          )}
          <Form.Item
            name="evidence"
            label={archivoActual ? 'Reemplazar archivo' : 'Archivo'}
            valuePropName="fileList"
            getValueFromEvent={(e) => (Array.isArray(e) ? e : e?.fileList)?.slice(-1)}
            extra={`PDF o imagen (JPG, PNG, WebP), hasta ${MAX_MB} MB.`}
            rules={[{
              validator: (_, lista) => {
                const archivo = lista?.[0]?.originFileObj
                if (archivo && archivo.size > MAX_MB * 1024 * 1024) return Promise.reject(new Error(`El archivo pasa de ${MAX_MB} MB.`))
                return Promise.resolve()
              },
            }]}
          >
            <Upload accept={TIPOS} beforeUpload={() => false} maxCount={1}>
              <Button>Elegir archivo</Button>
            </Upload>
          </Form.Item>
          <Form.Item name="evidence_link" label="Enlace" rules={[{ type: 'url', message: 'Escribe un enlace completo (https://...).' }]}>
            <Input placeholder="https://drive.google.com/..." />
          </Form.Item>
        </SeccionModal>
      </Form>
    </ModalApp>
  )
}

export default FormRegistro
