import { useEffect, useMemo, useState } from 'react'
import { App, Button, Col, Drawer, Form, Input, InputNumber, Row, Segmented, Select, Space, Tooltip } from 'antd'
import { catalogApi } from '../../api/catalogs'
import { companyOffersApi } from '../../api/offers'
import { parseApiError } from '../../api/errors'
import { DEPARTAMENTOS, MODALIDADES, claveTipo, hoyIso } from '../../utils/ofertas'

// Formulario de oferta en un panel lateral.
//   oferta: null = cerrado, {} = nueva, { id, ... } = editar
//   puedePublicar: la empresa está aprobada (si no, solo se guardan borradores)
// Los campos cambian según el tipo:
//   Empleo -> horas por semana y salario mensual; la fecha de fin es opcional.
//   Práctica / Servicio social -> total de horas y fecha de fin; horas por semana opcional.
//   Servicio social no lleva pago. Remoto no lleva ubicación.

const MAX_TAGS = 15
const requerido = (texto) => ({ required: true, message: texto })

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
  start_date: o.start_date ?? '',
  end_date: o.end_date ?? '',
  application_deadline: o.application_deadline ?? '',
  slots: o.slots ?? 1,
  tags: (o.tags ?? []).map((t) => t.id),
})

function FormularioOferta({ oferta, puedePublicar, onCerrar, onGuardada }) {
  const { message } = App.useApp()
  const [form] = Form.useForm()
  const [tipos, setTipos] = useState([])
  const [categorias, setCategorias] = useState([])
  const [guardando, setGuardando] = useState(null) // 'borrador' | 'publicar' | 'guardar'

  const abierto = oferta !== null
  const editando = Boolean(oferta?.id)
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
    form.setFieldsValue(editando ? valoresDe(oferta) : { modality: 'presencial', slots: 1 })
  }, [abierto, editando, oferta, form])

  const tipoId = Form.useWatch('offer_type_id', form)
  const modalidad = Form.useWatch('modality', form)
  const tipo = claveTipo(tipos.find((t) => t.id === tipoId)?.name)
  const empleo = tipo === 'empleo'
  const servicio = tipo === 'servicio'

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
  const botonPublicar = (
    <Button type="primary" loading={guardando === 'publicar'} disabled={!puedePublicar || Boolean(guardando)} onClick={() => guardar('publicar')}>
      {editando ? 'Guardar y publicar' : 'Publicar'}
    </Button>
  )

  return (
    <Drawer
      title={editando ? 'Editar oferta' : 'Nueva oferta'}
      open={abierto}
      onClose={onCerrar}
      size={620}
      destroyOnHidden
      footer={
        <Space style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button onClick={onCerrar}>Cancelar</Button>
          {esBorrador ? (
            <>
              <Button loading={guardando === 'borrador'} disabled={Boolean(guardando)} onClick={() => guardar('borrador')}>
                Guardar borrador
              </Button>
              {puedePublicar ? botonPublicar : (
                <Tooltip title="Podrás publicar cuando un administrador apruebe tu empresa.">{botonPublicar}</Tooltip>
              )}
            </>
          ) : (
            <Button type="primary" loading={guardando === 'guardar'} onClick={() => guardar('guardar')}>Guardar cambios</Button>
          )}
        </Space>
      }
    >
      <Form form={form} layout="vertical" requiredMark="optional" onFinish={() => guardar(esBorrador ? 'borrador' : 'guardar')}>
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
          <Input.TextArea rows={5} maxLength={5000} showCount placeholder="Qué hará la persona, qué aprenderá y qué se espera de ella." />
        </Form.Item>

        <Form.Item name="modality" label="Modalidad" rules={[requerido('Elige la modalidad.')]}>
          <Segmented options={MODALIDADES} />
        </Form.Item>

        {modalidad !== 'remoto' && (
          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item name="department" label="Departamento" rules={[requerido('Elige el departamento.')]}>
                <Select showSearch placeholder="Elige uno" options={DEPARTAMENTOS.map((d) => ({ value: d, label: d }))} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="municipality" label="Municipio">
                <Input maxLength={80} placeholder="Ej. San Salvador Centro" />
              </Form.Item>
            </Col>
          </Row>
        )}

        <Row gutter={16}>
          {!servicio && (
            <Col xs={24} sm={12}>
              <Form.Item
                name="salary"
                label={empleo ? 'Salario mensual (USD)' : 'Ayuda económica (USD)'}
                tooltip={empleo ? undefined : 'Déjalo vacío si la práctica no tiene ayuda económica.'}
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
            <Form.Item name="application_deadline" label="Postulaciones hasta" rules={[requerido('Elige la fecha límite.')]}
              tooltip="Ese día la oferta se cierra sola.">
              <Input type="date" min={hoy} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={8}>
            <Form.Item name="start_date" label="Inicio" rules={[requerido('Elige la fecha de inicio.')]}>
              <Input type="date" min={hoy} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={8}>
            <Form.Item name="end_date" label="Fin" rules={tipoId && !empleo ? [requerido('Elige la fecha de fin.')] : []}>
              <Input type="date" min={hoy} />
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
          <Select mode="multiple" showSearch optionFilterProp="label" placeholder="Busca habilidades" options={opcionesTags} maxCount={MAX_TAGS} />
        </Form.Item>

        <button type="submit" hidden />
      </Form>
    </Drawer>
  )
}

export default FormularioOferta
