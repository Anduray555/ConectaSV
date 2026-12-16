import { Tabs } from 'antd'
import UniversidadesCarreras from './UniversidadesCarreras'
import SectoresCatalogo from './SectoresCatalogo'
import TagsCatalogo from './TagsCatalogo'

// Catálogos (Ant Design): lo que aparece en los formularios de registro y de perfil.
// Cada pestaña carga sus datos al abrirse (destroyOnHidden).

const PESTANAS = [
  { key: 'universidades', label: 'Universidades y carreras', children: <UniversidadesCarreras /> },
  { key: 'sectores', label: 'Sectores', children: <SectoresCatalogo /> },
  { key: 'tags', label: 'Tags', children: <TagsCatalogo /> },
]

function CatalogosAdmin() {
  return (
    <section className="admin-usuarios admin-antd">
      <Tabs items={PESTANAS} destroyOnHidden />
    </section>
  )
}

export default CatalogosAdmin
