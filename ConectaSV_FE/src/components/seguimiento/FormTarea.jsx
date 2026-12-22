import { useState } from 'react'
import { Button, DatePicker, Form, Input, InputNumber } from 'antd'
import dayjs from 'dayjs'
import ModalApp, { SeccionModal } from '../dashboard/ModalApp'
import { IconSeguimiento } from '../../assets/icons/dashboard/Iconos'
import { parseApiError } from '../../api/errors'
import { horas } from '../../utils/bitacora'
import { hoyIso } from '../../utils/entregables'
import { fechaCorta } from '../../utils/ofertas'

// Modal de la empresa para crear o editar una tarea del proyecto.
//   tarea: null = nueva.  disponibles: horas que puede tener como máximo (sin contar las suyas).
//   ultima: la última tarea registrada (o null). Una nueva propone su misma fecha de inicio: las tareas
//     se suelen cargar en orden y así los calendarios abren en ese mes. Dos tareas sí pueden cruzarse.
// Con entregas (tarea.locked) las horas quedan fijas; el resto se puede editar.
//
// Las fechas usan DatePicker y no <Input type="date"> (la convención) porque el calendario nativo no
// deja elegir en qué mes abre: el de fin abre en el mes del inicio. Se guardan como 'YYYY-MM-DD'.

const ISO = 'YYYY-MM-DD'
const comoFecha = {
  getValueProps: (v) => ({ value: v ? dayjs(v) : null }),
  getValueFromEvent: (d) => (d ? d.format(ISO) : null),
}

function FormTarea({ proyecto: p, tarea, ultima, disponibles, onGuardar, onCerrar }) {
  const [form] = Form.useForm()
  const [guardando, setGuardando] = useState(false)
  const hoy = hoyIso()
  const inicial = ultima?.start_date ?? (hoy > p.start_date && hoy <= p.end_date ? hoy : p.start_date)
  const inicio = Form.useWatch('start_date', form)

  async function enviar(valores) {
    setGuardando(true)
    try {
      await onGuardar({ ...valores, hours: tarea?.locked ? tarea.hours : valores.hours })
    } catch (err) {
      const { message, fieldErrors } = parseApiError(err)
      const campos = Object.entries(fieldErrors).map(([name, msg]) => ({ name, errors: [msg] }))
      form.setFields(campos.length ? campos : [{ name: 'name', errors: [message] }])
    } finally {
      setGuardando(false)
    }
  }

  const enPeriodo = {
    validator: (_, v) => (!v || (v >= p.start_date && v <= p.end_date)
      ? Promise.resolve()
      : Promise.reject(new Error(`Debe estar entre el ${fechaCorta(p.start_date)} y el ${fechaCorta(p.end_date)}.`))),
  }

  const calendario = {
    format: 'DD/MM/YYYY',
    minDate: dayjs(p.start_date),
    maxDate: dayjs(p.end_date),
    allowClear: false,
    style: { width: '100%' },
  }

  return (
    <ModalApp
      abierto
      onCerrar={onCerrar}
      icono={IconSeguimiento}
      titulo={tarea ? 'Editar tarea' : 'Nueva tarea'}
      descripcion="Es la misma para todos los estudiantes del proyecto."
      acciones={<Button type="primary" htmlType="submit" form="form-tarea" loading={guardando}>{tarea ? 'Guardar cambios' : 'Crear tarea'}</Button>}
    >
      <Form
        id="form-tarea"
        form={form}
        layout="vertical"
        requiredMark={false}
        onFinish={enviar}
        // Si el inicio pasa del fin, el fin ya no sirve: se vacía y su calendario abre en el mes del inicio.
        onValuesChange={({ start_date: nuevo }) => {
          if (nuevo && form.getFieldValue('end_date') < nuevo) form.setFieldValue('end_date', undefined)
        }}
        initialValues={tarea ?? { start_date: inicial, hours: Math.min(10, disponibles) }}
      >
        <button type="submit" hidden />
        <SeccionModal titulo="Tarea">
          <Form.Item name="name" label="Nombre" rules={[{ required: true, whitespace: true, message: 'Escribe el nombre de la tarea.' }]}>
            <Input autoFocus maxLength={150} placeholder="Ej.: Inventario de la colección" />
          </Form.Item>
          <Form.Item name="description" label="Descripción (opcional)">
            <Input.TextArea rows={4} maxLength={2000} showCount placeholder="Qué debe hacer y qué debe entregar el estudiante." />
          </Form.Item>
        </SeccionModal>
        <SeccionModal titulo="Plazo y horas">
          <div className="form-tarea-fila">
            <Form.Item name="start_date" label="Inicio" {...comoFecha} rules={[{ required: true, message: 'Indica cuándo empieza.' }, enPeriodo]}>
              <DatePicker {...calendario} />
            </Form.Item>
            <Form.Item
              name="end_date"
              label="Fin"
              dependencies={['start_date']}
              {...comoFecha}
              rules={[{ required: true, message: 'Indica cuándo termina.' }, enPeriodo, ({ getFieldValue }) => ({
                validator: (_, v) => (!v || !getFieldValue('start_date') || v >= getFieldValue('start_date')
                  ? Promise.resolve()
                  : Promise.reject(new Error('No puede ser antes del inicio.'))),
              })]}
            >
              <DatePicker
                {...calendario}
                defaultPickerValue={inicio ? dayjs(inicio) : undefined}
                disabledDate={(d) => Boolean(inicio) && d.format(ISO) < inicio}
              />
            </Form.Item>
            <Form.Item
              name="hours"
              label="Horas equivalentes"
              extra={tarea?.locked ? 'Ya tiene entregas: no se cambian.' : `Hasta ${horas(disponibles)} por asignar.`}
              rules={tarea?.locked ? [] : [
                { required: true, message: 'Indica las horas.' },
                {
                  validator: (_, v) => {
                    if (v == null) return Promise.resolve()
                    if ((v * 2) % 1 !== 0) return Promise.reject(new Error('Van en medios puntos (1, 1.5, 2...).'))
                    return v > disponibles ? Promise.reject(new Error(`Solo quedan ${horas(disponibles)}.`)) : Promise.resolve()
                  },
                },
              ]}
            >
              <InputNumber min={0.5} step={0.5} suffix="h" disabled={tarea?.locked} style={{ width: '100%' }} />
            </Form.Item>
          </div>
        </SeccionModal>
      </Form>
    </ModalApp>
  )
}

export default FormTarea
