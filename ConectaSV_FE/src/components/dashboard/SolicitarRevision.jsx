import { useEffect, useState } from 'react'
import { Alert, App, Button, Form, Input, Select } from 'antd'
import ModalApp from './ModalApp'
import { IconEmpresa } from '../../assets/icons/dashboard/Iconos'
import { catalogApi } from '../../api/catalogs'
import { companyApi } from '../../api/company'
import { parseApiError } from '../../api/errors'
import useAuth from '../../hooks/useAuth'
import { conMascara, REGLA_TELEFONO, valorConMascara } from '../../utils/telefono'

// Formulario para que una empresa rechazada corrija sus datos y pida una nueva revisión.
// Al guardar, la empresa vuelve a "pendiente" y el aviso del layout cambia solo (refreshUser).
function SolicitarRevision({ empresa, abierto, onCerrar }) {
  const { refreshUser } = useAuth()
  const { message } = App.useApp()
  const [form] = Form.useForm()
  const [sectores, setSectores] = useState([])
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    if (!abierto || sectores.length) return
    catalogApi.sectors()
      .then(setSectores)
      .catch((err) => message.error(parseApiError(err).message))
  }, [abierto, sectores.length, message])

  async function enviar(valores) {
    setEnviando(true)
    try {
      await companyApi.requestReview(valores)
      await refreshUser()
      message.success('Listo: tu empresa volvió a revisión. Te avisaremos por correo.')
      onCerrar()
    } catch (err) {
      const { message: texto, fieldErrors } = parseApiError(err)
      const campos = Object.entries(fieldErrors).map(([name, errors]) => ({ name, errors: [errors] }))
      if (campos.length) form.setFields(campos)
      else message.error(texto)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <ModalApp
      abierto={abierto}
      onCerrar={onCerrar}
      icono={IconEmpresa}
      titulo="Corregir datos y solicitar nueva revisión"
      descripcion="Corrige lo necesario y un administrador volverá a revisar tu empresa."
      ancho={560}
      acciones={<Button type="primary" loading={enviando} onClick={() => form.submit()}>Enviar a revisión</Button>}
    >
      <Alert type="error" showIcon title="Motivo del rechazo" description={empresa.rejection_reason ?? 'Sin especificar'} />
      <Form
        form={form}
        preserve={false}
        layout="vertical"
        onFinish={enviar}
        initialValues={{
          company_name: empresa.name,
          sector_id: empresa.sector_id,
          web_site: empresa.web_site ?? '',
          contact_number: conMascara(empresa.contact_number ?? ''),
        }}
      >
        <Form.Item name="company_name" label="Nombre de la empresa" rules={[{ required: true, whitespace: true, message: 'Escribe el nombre de la empresa.' }, { max: 255 }]}>
          <Input />
        </Form.Item>
        <Form.Item name="sector_id" label="Sector" rules={[{ required: true, message: 'Selecciona el sector.' }]}>
          <Select
            loading={!sectores.length}
            options={sectores.map((s) => ({ value: s.id, label: s.name }))}
            placeholder="Selecciona el sector"
          />
        </Form.Item>
        <Form.Item name="web_site" label="Sitio web" extra="Opcional. Por ejemplo: www.empresa.com.sv">
          <Input />
        </Form.Item>
        <Form.Item
          name="contact_number"
          label="Teléfono de contacto"
          getValueFromEvent={valorConMascara}
          rules={[{ required: true, message: 'Escribe el teléfono.' }, REGLA_TELEFONO]}
        >
          <Input inputMode="numeric" placeholder="2290-1234" />
        </Form.Item>
        <button type="submit" hidden />
      </Form>
    </ModalApp>
  )
}

export default SolicitarRevision
