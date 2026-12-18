import { useEffect, useMemo, useState } from 'react'
import { Alert, App, Button, Col, Form, Input, InputNumber, Radio, Row, Segmented, Select, Tooltip } from 'antd'
import ModalApp, { SeccionModal } from '../../components/dashboard/ModalApp'
import SelectorHabilidades from '../../components/empresa/SelectorHabilidades'
import { IconHibrido, IconPin, IconPresencial, IconProyecto, IconRemoto } from '../../assets/icons/dashboard/Iconos'
import { catalogApi } from '../../api/catalogs'
import { companyOffersApi } from '../../api/offers'
import { parseApiError } from '../../api/errors'
import { DEPARTAMENTOS, MODALIDADES, TIPOS_SEGUIMIENTO, claveTipo, hoyIso, sumarFecha } from '../../utils/ofertas'

// Formulario de oferta en un modal (plantilla ModalApp), con los campos agrupados en secciones.
//   oferta: null = cerrado, {} = nueva, { id, ... } = editar,
//           { copiaDe: oferta } = nueva con los datos de otra (Duplicar) y sin fechas
//   puedePublicar: la empresa está aprobada (si no, solo se guardan borradores)
//   permisos: { borradores, publicar } según el rol interno. Sin "publicar" solo se guardan
//             borradores (para que alguien con ese permiso los publique); sin "borradores",
//             solo se publica directo.
// Los campos cambian según el tipo:
//   Empleo -> horas por semana y salario mensual; la fecha de fin es opcional.
//   Práctica / Servicio social -> total de horas y fecha de fin; horas por semana opcional.
//   Servicio social no lleva pago y elige su tipo de seguimiento (bitácora o entregables), que ya
//   no se cambia cuando hay seleccionados (tracking_locked). Remoto no lleva ubicación.

const MAX_TAGS = 15

// Modalidades con su ícono (diseño de la plantilla de modales del 2026-12-15).
const ICONOS_MODALIDAD = { presencial: IconPresencial, hibrido: IconHibrido, remoto: IconRemoto }
const OPCIONES_MODALIDAD = MODALIDADES.map((m) => {
  const Icono = ICONOS_MODALIDAD[m.value]
  return { ...m, icon: <span className="icono-modalidad" aria-hidden="true"><Icono /></span> }
})
const requerido = (texto) => ({ required: true, message: texto })

// Reglas de fechas (las mismas que valida el backend en SaveOfferRequest):
//   hoy <= fecha límite <= inicio <= hoy + 1 año, y inicio < fin <= inicio + 3 años.
// Las fechas 'YYYY-MM-DD' se pueden comparar como texto.
const reglaFecha = (comprobar) => ({ getFieldValue }) => ({
  validator(_, valor) {
    const error = valor ? comprobar(valor, getFieldValue) : null
    return error ? Promise.reject(new Error(error)) : Promise.resolve()
  },
})

const reglasFechaLimite = [
  requerido('Elige la fecha límite.'),
  reglaFecha((v) => (v < hoyIso() ? 'La fecha límite no puede estar en el pasado.' : null)),
]

const reglasInicio = [
  requerido('Elige la fecha de inicio.'),
  reglaFecha((v, campo) => {
    const limite = campo('application_deadline')
    if (limite && v < limite) return 'El inicio debe ser el mismo día de la fecha límite o después.'
    if (v > sumarFecha(hoyIso(), { anios: 1 })) return 'El inicio no puede ser en más de un año.'
    return null
  }),
]

const reglaFin = reglaFecha((v, campo) => {
  const inicio = campo('start_date')
  if (!inicio) return null
  if (v <= inicio) return 'El fin debe ser posterior al inicio.'
  if (v > sumarFecha(inicio, { anios: 3 })) return 'El periodo no puede durar más de 3 años.'
  return null
})

// Tipo de seguimiento (servicio social). Con seleccionados ya no se cambia: se muestra como texto,
// porque un botón deshabilitado no deja ver bien cuál está elegido. Form.Item pasa value y onChange.
function SelectorSeguimiento({ value, onChange, fijo }) {
  if (fijo) return <strong className="form-valor-fijo">{TIPOS_SEGUIMIENTO[value]?.texto ?? 'Sin definir'}</strong>
  return (
    <Radio.Group
      value={value}
      onChange={onChange}
      optionType="button"
      buttonStyle="solid"
      options={Object.entries(TIPOS_SEGUIMIENTO).map(([v, t]) => ({ value: v, label: t.texto }))}
    />
  )
}

const valoresDe = (o) => ({
  title: o.title,
  offer_type_id: o.type?.id,
  description: o.description,
  modality: o.modality ?? 'presencial',
  department: o.department ?? undefined,
  municipality: o.municipality ?? '',
  salary: o.salary ?? null,
  hours_per_week: o.hours_per_week ?? null,
  total_hours: o.total_hours ?? null,
  tracking_type: o.tracking_type ?? undefined,
  start_date: o.start_date ?? '',
  end_date: o.end_date ?? '',
  application_deadline: o.application_deadline ?? '',
  slots: o.slots ?? 1,
  tags: (o.tags ?? []).map((t) => t.id),
})

function FormularioOferta({ oferta, puedePublicar, permisos, onCerrar, onGuardada }) {
  const { message } = App.useApp()
  const [form] = Form.useForm()
  const [tipos, setTipos] = useState([])
  const [categorias, setCategorias] = useState([])
  const [guardando, setGuardando] = useState(null) // 'borrador' | 'publicar' | 'guardar'

  const abierto = oferta !== null
  const editando = Boolean(oferta?.id)
  const copiaDe = oferta?.copiaDe
  const esBorrador = !editando || oferta.status === 'draft'

  // Catálogos para los selects (una sola vez).
  useEffect(() => {
    catalogApi.offerTypes().then(setTipos).catch(() => {})
    catalogApi.tags().then(setCategorias).catch(() => {})
  }, [])

  // Al abrir, llena el formulario con la oferta (o vacío para una nueva).
  useEffect(() => {
    if (!abierto) return
    form.resetFields()
    if (editando) form.setFieldsValue(valoresDe(oferta))
    // Al duplicar se copia todo menos las fechas: la empresa debe definir la nueva convocatoria.
    else if (copiaDe) form.setFieldsValue({ ...valoresDe(copiaDe), start_date: '', end_date: '', application_deadline: '' })
    else form.setFieldsValue({ modality: 'presencial', slots: 1 })
  }, [abierto, editando, copiaDe, oferta, form])

  const tipoId = Form.useWatch('offer_type_id', form)
  const modalidad = Form.useWatch('modality', form)
  const tipo = claveTipo(tipos.find((t) => t.id === tipoId)?.name)
  const empleo = tipo === 'empleo'
  const servicio = tipo === 'servicio'
  const seguimiento = Form.useWatch('tracking_type', form)
  const seguimientoFijo = editando && Boolean(oferta.tracking_locked)

  const opcionesTags = useMemo(
    () => categorias.map((c) => ({ label: c.name, options: c.tags.map((t) => ({ value: t.id, label: t.name })) })),
    [categorias],
  )

  async function guardar(modo) {
    let valores
    try {
      valores = await form.validateFields()
    } catch {
      return // los errores ya se ven en los campos
    }

    const datos = {
      ...valores,
      municipality: valores.municipality || null,
      end_date: valores.end_date || null,
      publish: modo === 'publicar',
    }

    setGuardando(modo)
    try {
      const guardada = editando
        ? await companyOffersApi.update(oferta.id, datos)
        : await companyOffersApi.create(datos)
      message.success(modo === 'publicar' ? 'Oferta publicada.' : modo === 'borrador' ? 'Borrador guardado.' : 'Cambios guardados.')
      onGuardada(guardada)
    } catch (err) {
      const { message: texto, fieldErrors } = parseApiError(err)
      const campos = Object.entries(fieldErrors).map(([name, error]) => ({ name: name.split('.')[0], errors: [error] }))
      if (campos.length) form.setFields(campos)
      else message.error(texto)
    } finally {
      setGuardando(null)
    }
  }

  const hoy = hoyIso()
  const fechaLimite = Form.useWatch('application_deadline', form)
  const inicio = Form.useWatch('start_date', form)
  const botonPublicar = (
    <Button type="primary" loading={guardando === 'publicar'} disabled={!puedePublicar || Boolean(guardando)} onClick={() => guardar('publicar')}>
      {editando ? 'Guardar y publicar' : 'Publicar'}
    </Button>
  )

  return (
    <ModalApp
      abierto={abierto}
      onCerrar={onCerrar}
      icono={IconProyecto}
      titulo={editando ? 'Editar oferta' : copiaDe ? 'Duplicar oferta' : 'Nueva oferta'}
      ancho={1120}
      descripcion="Completa los detalles de la vacante para publicarla a estudiantes de ConectaSV."
      acciones={esBorrador ? (
        <>
          {permisos.borradores && (
            <Button
              type={permisos.publicar ? 'default' : 'primary'}
              loading={guardando === 'borrador'}
              disabled={Boolean(guardando)}
              onClick={() => guardar('borrador')}
            >
              Guardar borrador
            </Button>
          )}
          {permisos.publicar && (puedePublicar ? botonPublicar : (
            <Tooltip title="Podrás publicar cuando un administrador apruebe tu empresa.">{botonPublicar}</Tooltip>
          ))}
        </>
      ) : (
        <Button type="primary" loading={guardando === 'guardar'} onClick={() => guardar('guardar')}>Guardar cambios</Button>
      )}
    >
      {copiaDe && (
        <Alert
          type="info"
          showIcon
          title="Revisa la información y define las nuevas fechas"
          description={`Es una oferta nueva con los datos de "${copiaDe.title}". Empieza sin candidatos; la original no cambia y conserva su historial.`}
        />
      )}

      {esBorrador && !permisos.publicar && (
        <Alert
          type="info"
          showIcon
          title="Tu rol guarda la oferta como borrador"
          description="Alguien de tu equipo con permiso para publicar la revisará y la publicará."
        />
      )}

      <Form
        form={form}
        layout="vertical"
        requiredMark="optional"
        onFinish={() => guardar(!esBorrador ? 'guardar' : permisos.borradores ? 'borrador' : 'publicar')}
      >
        {/* Dos columnas (pedido del 2026-12-15): a la izquierda la información general, la
            modalidad y la ubicación; a la derecha las condiciones, fechas y habilidades. Así el
            formulario cabe sin scroll en una pantalla normal. En pantallas angostas va en una. */}
        <div className="form-oferta-columnas">
        <div className="form-oferta-columna">
        <SeccionModal titulo="Información general">
          <Form.Item name="title" label="Título del puesto" rules={[requerido('Escribe el título.')]}>
            <Input autoFocus maxLength={150} placeholder="Ej. Desarrollador web junior" />
          </Form.Item>

          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item name="offer_type_id" label="Tipo" rules={[requerido('Elige el tipo de oferta.')]}>
                <Select
                  placeholder="Elige un tipo"
                  options={tipos.map((t) => ({ value: t.id, label: t.name === 'Trabajo' ? 'Empleo' : t.name }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="slots" label="Vacantes" rules={[requerido('Indica cuántas plazas hay.')]}>
                <InputNumber min={1} max={500} precision={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="description" label="Descripción" rules={[requerido('Describe la oferta.')]}>
            <Input.TextArea rows={3} maxLength={5000} showCount placeholder="Qué hará la persona, qué aprenderá y qué se espera de ella." />
          </Form.Item>

        </SeccionModal>

        <SeccionModal titulo="Modalidad y ubicación">
          <Form.Item name="modality" label="Modalidad" rules={[requerido('Elige la modalidad.')]}>
            <Segmented options={OPCIONES_MODALIDAD} />
          </Form.Item>

          {modalidad !== 'remoto' && (
            <Row gutter={16}>
              <Col xs={24} sm={12}>
                <Form.Item name="department" label="Departamento" rules={[requerido('Elige el departamento.')]}>
                  <Select showSearch prefix={<span className="icono-campo" aria-hidden="true"><IconPin /></span>} placeholder="Elige uno" options={DEPARTAMENTOS.map((d) => ({ value: d, label: d }))} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item name="municipality" label="Municipio">
                  <Input maxLength={80} prefix={<span className="icono-campo" aria-hidden="true"><IconPin /></span>} placeholder="Ej. San Salvador Centro" />
                </Form.Item>
              </Col>
            </Row>
          )}

        </SeccionModal>

        </div>

        <div className="form-oferta-columna">
        <SeccionModal titulo="Condiciones, fechas y habilidades">
          <Row gutter={16}>
            {!servicio && (
              <Col xs={24} sm={12}>
                <Form.Item
                  name="salary"
                  // Etiquetas cortas: "Ayuda económica (USD) (opcional) ⓘ" se partía en dos líneas y
                  // desalineaba la fila con "Total de horas". El "$" del campo ya indica la moneda.
                  label={empleo ? 'Salario mensual' : 'Ayuda económica'}
                  tooltip={empleo ? 'En dólares (USD), al mes.' : 'En dólares (USD). Déjalo vacío si la práctica no tiene ayuda económica.'}
                >
                  <InputNumber min={0} max={99999} precision={2} prefix="$" style={{ width: '100%' }} />
                </Form.Item>
              </Col>
            )}
            {tipoId && !empleo && (
              <Col xs={24} sm={12}>
                <Form.Item name="total_hours" label="Total de horas" rules={[requerido('Indica el total de horas.')]}>
                  <InputNumber min={1} max={2000} precision={0} style={{ width: '100%' }} placeholder={servicio ? 'Ej. 500' : 'Ej. 480'} />
                </Form.Item>
              </Col>
            )}
            <Col xs={24} sm={12}>
              <Form.Item
                name="hours_per_week"
                label="Horas por semana"
                rules={empleo ? [requerido('Indica las horas por semana.')] : []}
              >
                <InputNumber min={1} max={60} precision={0} style={{ width: '100%' }} placeholder="Ej. 40" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col xs={24} sm={8}>
              <Form.Item name="application_deadline" label="Fecha límite" rules={reglasFechaLimite}
                tooltip="Último día para postular. Ese día la oferta se cierra sola.">
                <Input type="date" min={hoy} max={sumarFecha(hoy, { anios: 1 })} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              {/* dependencies: al cambiar la fecha límite se vuelve a validar el inicio, y así. */}
              <Form.Item name="start_date" label="Inicio" rules={reglasInicio} dependencies={['application_deadline']}>
                <Input type="date" min={fechaLimite || hoy} max={sumarFecha(hoy, { anios: 1 })} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item name="end_date" label="Fin" dependencies={['start_date']}
                rules={tipoId && !empleo ? [requerido('Elige la fecha de fin.'), reglaFin] : [reglaFin]}>
                <Input type="date" min={inicio ? sumarFecha(inicio, { dias: 1 }) : hoy} max={inicio ? sumarFecha(inicio, { anios: 3 }) : undefined} />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="tags"
            label="Habilidades que buscas"
            extra="Con ellas se calcula la compatibilidad de cada estudiante."
            rules={[
              requerido('Elige al menos una habilidad.'),
              { type: 'array', max: MAX_TAGS, message: `Máximo ${MAX_TAGS} habilidades.` },
            ]}
          >
            <SelectorHabilidades opciones={opcionesTags} max={MAX_TAGS} />
          </Form.Item>
        </SeccionModal>

        {servicio && (
          <SeccionModal titulo="Seguimiento del servicio social">
            <Form.Item
              name="tracking_type"
              label="Tipo de seguimiento"
              rules={[requerido('Elige cómo se dará seguimiento al servicio social.')]}
              extra={seguimientoFijo
                ? 'Ya hay estudiantes seleccionados: el tipo de seguimiento no se puede cambiar.'
                : TIPOS_SEGUIMIENTO[seguimiento]?.descripcion ?? 'El estudiante lo verá en el detalle de la oferta.'}
            >
              <SelectorSeguimiento fijo={seguimientoFijo} />
            </Form.Item>
          </SeccionModal>
        )}
        </div>
        </div>

        <button type="submit" hidden />
      </Form>
    </ModalApp>
  )
}

export default FormularioOferta
