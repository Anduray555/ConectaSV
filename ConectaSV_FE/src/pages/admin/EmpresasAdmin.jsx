import { useEffect, useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import { App, Avatar, Button, Form, Input, Modal, Popconfirm, Segmented, Space, Table, Tag, Typography } from 'antd'
import { adminApi } from '../../api/admin'
import { parseApiError } from '../../api/errors'

// Revisión de empresas (Ant Design). Una empresa nueva queda "pendiente" hasta que un admin
// la aprueba o la rechaza con un motivo; el owner recibe un correo con la decisión.
// El nombre (o "Ver detalle") abre DetalleEmpresaAdmin: datos, roles y miembros de la empresa.

const ESTADOS = {
  pending: { texto: 'Pendiente', color: 'gold' },
  approved: { texto: 'Aprobada', color: 'green' },
  rejected: { texto: 'Rechazada', color: 'red' },
}

const FILTROS = [
  { label: 'Todas', value: 'todas' },
  { label: 'Pendientes', value: 'pending' },
  { label: 'Aprobadas', value: 'approved' },
  { label: 'Rechazadas', value: 'rejected' },
]

const POR_PAGINA = 10

const formatearFecha = (iso) => (iso ? new Date(iso).toLocaleDateString('es-SV') : '—')

const siglas = (nombre) =>
  nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()

function EmpresasAdmin() {
  const { recargarResumen } = useOutletContext()
  const { message } = App.useApp()

  // Por defecto se ven todas. El aviso de pendientes del Dashboard enlaza con ?estado=pending
  // para abrir directo en las que esperan revisión.
  const [searchParams] = useSearchParams()
  const [estado, setEstado] = useState(() => {
    const inicial = searchParams.get('estado')
    return FILTROS.some((f) => f.value === inicial) ? inicial : 'todas'
  })
  const [busqueda, setBusqueda] = useState('')
  const [pagina, setPagina] = useState(1)
  const [recarga, setRecarga] = useState(0)
  const [resultado, setResultado] = useState({ empresas: [], total: 0, cargando: true })
  const [ocupadoId, setOcupadoId] = useState(null)
  const [rechazando, setRechazando] = useState(null) // empresa que se está rechazando
  const [formRechazo] = Form.useForm()

  // GET /api/admin/companies con el filtro, la búsqueda y la página actuales.
  useEffect(() => {
    const control = new AbortController()
    const params = {
      ...(estado !== 'todas' ? { status: estado } : {}),
      ...(busqueda ? { search: busqueda } : {}),
      page: pagina,
      per_page: POR_PAGINA,
    }

    adminApi
      .companies(params, { signal: control.signal })
      .then((r) => setResultado({ empresas: r.data, total: r.meta.total, cargando: false }))
      .catch((err) => {
        if (control.signal.aborted) return
        setResultado({ empresas: [], total: 0, cargando: false })
        message.error(parseApiError(err).message)
      })

    return () => control.abort()
  }, [estado, busqueda, pagina, recarga, message])

  function cambiarFiltro(valor) {
    setEstado(valor)
    setPagina(1)
    setResultado((r) => ({ ...r, cargando: true }))
  }

  function buscar(texto) {
    setBusqueda(texto.trim())
    setPagina(1)
    setResultado((r) => ({ ...r, cargando: true }))
  }

  // PATCH /api/admin/companies/{id}/review. La tabla y el resumen se recargan al terminar.
  async function revisar(empresa, decision, motivo) {
    setOcupadoId(empresa.id)
    try {
      const { email_sent: correoEnviado } = await adminApi.reviewCompany(empresa.id, decision, motivo)
      const accion = decision === 'approved' ? 'aprobada' : 'rechazada'
      message.success(
        `${empresa.name} fue ${accion}.${correoEnviado ? ' Se avisó al responsable por correo.' : ' No se pudo enviar el correo de aviso.'}`,
      )
      setRechazando(null)
      setResultado((r) => ({ ...r, cargando: true }))
      setRecarga((n) => n + 1)
      recargarResumen()
    } catch (err) {
      message.error(parseApiError(err).message)
    } finally {
      setOcupadoId(null)
    }
  }

  const columnas = [
    {
      title: 'Empresa',
      key: 'empresa',
      render: (_, e) => (
        <Space>
          <Avatar src={e.logo_url} shape="square" style={{ background: '#edf2ff', color: '#1a5bfa' }}>
            {siglas(e.name)}
          </Avatar>
          <div>
            <Link to={`/admin/empresas/${e.id}`}><Typography.Text strong>{e.name}</Typography.Text></Link>
            <br />
            <Typography.Text type="secondary">{e.sector}</Typography.Text>
          </div>
        </Space>
      ),
    },
    {
      title: 'Responsable',
      key: 'responsable',
      render: (_, e) => (e.owner ? (
        <div>
          {e.owner.name}
          <br />
          <Typography.Text type="secondary">{e.owner.email}</Typography.Text>
        </div>
      // Sin owner: se borró directo en la base de datos; la limpieza diaria la eliminará.
      ) : <Tag color="default">Sin responsable</Tag>),
    },
    {
      title: 'Contacto',
      key: 'contacto',
      render: (_, e) => (
        <div>
          {e.contact_number ? `${e.contact_number.slice(0, 4)}-${e.contact_number.slice(4)}` : '—'}
          <br />
          {e.web_site
            ? <Typography.Link href={e.web_site} target="_blank" rel="noreferrer">{e.web_site.replace(/^https?:\/\//, '')}</Typography.Link>
            : <Typography.Text type="secondary">Sin sitio web</Typography.Text>}
        </div>
      ),
    },
    { title: 'Registro', dataIndex: 'created_at', key: 'registro', render: formatearFecha },
    {
      title: 'Estado',
      key: 'estado',
      render: (_, e) => (
        <Space orientation="vertical" size={2}>
          <Tag color={ESTADOS[e.status].color}>{ESTADOS[e.status].texto}</Tag>
          {e.status === 'rejected' && e.rejection_reason && (
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>{e.rejection_reason}</Typography.Text>
          )}
          {/* Pendiente con motivo = la empresa corrigió sus datos y pidió otra revisión. */}
          {e.status === 'pending' && e.rejection_reason && (
            <Typography.Text type="warning" style={{ fontSize: 12 }}>
              Reenviada. Rechazo anterior: {e.rejection_reason}
            </Typography.Text>
          )}
        </Space>
      ),
    },
    {
      title: 'Acciones',
      key: 'acciones',
      render: (_, e) => (
        <Space wrap>
          <Link to={`/admin/empresas/${e.id}`}><Button size="small">Ver detalle</Button></Link>
          {e.status !== 'approved' && (
            <Popconfirm
              title={`¿Aprobar a ${e.name}?`}
              description="Podrá publicar ofertas y se le avisará por correo."
              okText="Sí, aprobar"
              cancelText="Cancelar"
              onConfirm={() => revisar(e, 'approved')}
            >
              <Button type="primary" size="small" loading={ocupadoId === e.id}>Aprobar</Button>
            </Popconfirm>
          )}
          {e.status !== 'rejected' && (
            <Button danger size="small" disabled={ocupadoId === e.id} onClick={() => setRechazando(e)}>
              Rechazar
            </Button>
          )}
        </Space>
      ),
    },
  ]

  return (
    <section className="admin-usuarios admin-antd">
      <header className="admin-titulo">
        <h2>Revisión de Empresas</h2>
        <p>Las empresas nuevas necesitan tu aprobación antes de publicar ofertas.</p>
      </header>

      <Space wrap style={{ justifyContent: 'space-between', width: '100%' }}>
        <Segmented options={FILTROS} value={estado} onChange={cambiarFiltro} />
        <Input.Search
          allowClear
          placeholder="Buscar por nombre de empresa"
          onSearch={buscar}
          style={{ width: 280 }}
        />
      </Space>

      <Table
        rowKey="id"
        columns={columnas}
        dataSource={resultado.empresas}
        loading={resultado.cargando}
        locale={{ emptyText: estado === 'pending' ? 'No hay empresas pendientes de revisión.' : 'No hay empresas con este filtro.' }}
        pagination={{
          current: pagina,
          pageSize: POR_PAGINA,
          total: resultado.total,
          showSizeChanger: false,
          showTotal: (total) => `${total} ${total === 1 ? 'empresa' : 'empresas'}`,
          onChange: (p) => {
            setPagina(p)
            setResultado((r) => ({ ...r, cargando: true }))
          },
        }}
        scroll={{ x: 900 }}
      />

      <Modal
        title={rechazando ? `Rechazar a ${rechazando.name}` : ''}
        open={Boolean(rechazando)}
        okText="Rechazar empresa"
        okButtonProps={{ danger: true, loading: ocupadoId === rechazando?.id }}
        cancelText="Cancelar"
        onCancel={() => setRechazando(null)}
        onOk={() => formRechazo.submit()}
        destroyOnHidden
      >
        <Form form={formRechazo} preserve={false} layout="vertical" onFinish={({ motivo }) => revisar(rechazando, 'rejected', motivo)}>
          <Form.Item
            name="motivo"
            label="Motivo del rechazo"
            extra="Se le enviará al responsable de la empresa por correo."
            rules={[{ required: true, whitespace: true, message: 'Escribe el motivo del rechazo.' }, { max: 500 }]}
          >
            <Input.TextArea rows={4} placeholder="Por ejemplo: el sitio web no corresponde a la empresa." />
          </Form.Item>
        </Form>
      </Modal>
    </section>
  )
}

export default EmpresasAdmin
