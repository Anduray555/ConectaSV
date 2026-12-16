import { useEffect, useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import { Alert, App, Avatar, Button, Descriptions, Form, Input, Popconfirm, Tag } from 'antd'
import BarraFiltros from '../../components/dashboard/BarraFiltros'
import usePorPagina from '../../hooks/usePorPagina'
import ListaUnificada, { FilaLista } from '../../components/dashboard/ListaUnificada'
import ModalApp from '../../components/dashboard/ModalApp'
import { IconEmpresa } from '../../assets/icons/dashboard/Iconos'
import { adminApi } from '../../api/admin'
import { parseApiError } from '../../api/errors'

// Revisión de empresas (Ant Design). Una empresa nueva queda "pendiente" hasta que un admin
// la aprueba o la rechaza con un motivo; el owner recibe un correo con la decisión.
// Clic en una empresa: modal con sus datos para aprobar o rechazar, y "Abrir empresa" lleva a
// DetalleEmpresaAdmin (roles y miembros, demasiado para un modal).

const ESTADOS = {
  pending: { texto: 'Pendiente', color: 'gold' },
  approved: { texto: 'Aprobada', color: 'green' },
  rejected: { texto: 'Rechazada', color: 'red' },
}

// Filtros con la barra compartida (BarraFiltros): buscador y estado de la revisión.
const FILTROS = [
  { label: 'Pendientes', value: 'pending' },
  { label: 'Aprobadas', value: 'approved' },
  { label: 'Rechazadas', value: 'rejected' },
]
// El buscador consulta al servidor: espera a que se deje de escribir.
const ESPERA_BUSQUEDA = 350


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
    return FILTROS.some((f) => f.value === inicial) ? inicial : ''
  })
  const [texto, setTexto] = useState('')       // lo que se escribe
  const [busqueda, setBusqueda] = useState('') // lo que se manda (tras la espera)
  const [pagina, setPagina] = useState(1)
  // Filas por página según el alto de la pantalla (regla de todas las listas); el servidor pagina.
  const [refLista, porPagina] = usePorPagina({ selector: '.fila-lista', reserva: 80, maximo: 50 }) // el backend acepta hasta 50
  const [porPaginaPedido, setPorPaginaPedido] = useState(porPagina)
  if (porPaginaPedido !== porPagina) {
    // Cambió el tamaño (p. ej. al medir la pantalla): se vuelve a la página 1 con el nuevo tamaño.
    setPorPaginaPedido(porPagina)
    setPagina(1)
  }
  const [recarga, setRecarga] = useState(0)
  const [resultado, setResultado] = useState({ empresas: [], total: 0, cargando: true })
  const [ocupadoId, setOcupadoId] = useState(null)
  const [rechazando, setRechazando] = useState(null) // empresa que se está rechazando
  const [abiertaId, setAbiertaId] = useState(null) // empresa abierta en el modal de detalle
  const [formRechazo] = Form.useForm()

  // GET /api/admin/companies con el filtro, la búsqueda y la página actuales.
  useEffect(() => {
    const control = new AbortController()
    const params = {
      ...(estado ? { status: estado } : {}),
      ...(busqueda ? { search: busqueda } : {}),
      page: pagina,
      per_page: porPagina,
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
  }, [estado, busqueda, pagina, porPagina, recarga, message])

  // Manda la búsqueda cuando se deja de escribir.
  useEffect(() => {
    const limpio = texto.trim()
    if (limpio === busqueda) return undefined
    const espera = setTimeout(() => {
      setBusqueda(limpio)
      setPagina(1)
      setResultado((r) => ({ ...r, cargando: true }))
    }, ESPERA_BUSQUEDA)
    return () => clearTimeout(espera)
  }, [texto, busqueda])

  function cambiarFiltro(valor) {
    setEstado(valor)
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
      setAbiertaId(null)
      setResultado((r) => ({ ...r, cargando: true }))
      setRecarga((n) => n + 1)
      recargarResumen()
    } catch (err) {
      message.error(parseApiError(err).message)
    } finally {
      setOcupadoId(null)
    }
  }

  const telefono = (n) => (n ? `${n.slice(0, 4)}-${n.slice(4)}` : '—')
  const aprobar = (e, size = 'small') => (
    <Popconfirm
      title={`¿Aprobar a ${e.name}?`}
      description="Podrá publicar ofertas y se le avisará por correo."
      okText="Sí, aprobar"
      cancelText="Cancelar"
      onConfirm={() => revisar(e, 'approved')}
    >
      <Button type="primary" size={size} loading={ocupadoId === e.id}>Aprobar</Button>
    </Popconfirm>
  )
  const abierta = resultado.empresas.find((e) => e.id === abiertaId) ?? null

  return (
    <section className="admin-usuarios admin-antd">
      <ListaUnificada
        items={resultado.empresas}
        cargando={resultado.cargando}
        unidad={['empresa', 'empresas']}
        servidor={{
          ref: refLista,
          porPagina,
          pagina,
          total: resultado.total,
          onCambiar: (p) => {
            setPagina(p)
            setResultado((r) => ({ ...r, cargando: true }))
          },
        }}
        filtros={(
          <BarraFiltros
            busqueda={{ valor: texto, onChange: setTexto, placeholder: 'Buscar por nombre de empresa' }}
            facetas={[{ clave: 'estado', etiqueta: 'Estado', valor: estado, onChange: cambiarFiltro, opciones: FILTROS }]}
            onLimpiar={() => {
              cambiarFiltro('')
              setTexto('')
            }}
          />
        )}
        vacio={<p className="admin-nota">{estado === 'pending' ? 'No hay empresas pendientes de revisión.' : 'No hay empresas con este filtro.'}</p>}
        fila={(e) => (
          <FilaLista
            onAbrir={() => setAbiertaId(e.id)}
            avatar={<Avatar src={e.logo_url} shape="square">{siglas(e.name)}</Avatar>}
            titulo={e.name}
            // Sin owner: se borró directo en la base de datos; la limpieza diaria la eliminará.
            meta={[e.sector, e.owner ? `${e.owner.name} (${e.owner.email})` : 'Sin responsable', `Registro: ${formatearFecha(e.created_at)}`].filter(Boolean).join(' · ')}
            lado={(
              <>
                {/* Pendiente con motivo = la empresa corrigió sus datos y pidió otra revisión. */}
                {e.status === 'pending' && e.rejection_reason && <Tag color="orange">Reenviada</Tag>}
                <Tag color={ESTADOS[e.status].color}>{ESTADOS[e.status].texto}</Tag>
                {e.status === 'pending' && aprobar(e)}
              </>
            )}
          />
        )}
      />

      <ModalApp
        abierto={Boolean(abierta)}
        onCerrar={() => setAbiertaId(null)}
        icono={IconEmpresa}
        titulo={abierta?.name}
        descripcion={abierta && `${abierta.sector ?? 'Sin sector'} · Registro: ${formatearFecha(abierta.created_at)}`}
        ancho={640}
        cancelar="Cerrar"
        acciones={abierta && (
          <>
            {abierta.status !== 'rejected' && (
              <Button danger disabled={ocupadoId === abierta.id} onClick={() => setRechazando(abierta)}>Rechazar</Button>
            )}
            <Link to={`/admin/empresas/${abierta.id}`}><Button>Abrir empresa</Button></Link>
            {abierta.status !== 'approved' && aprobar(abierta, 'middle')}
          </>
        )}
      >
        {abierta && (
          <>
            {abierta.status === 'pending' && abierta.rejection_reason && (
              <Alert type="warning" showIcon title="Reenviada a revisión" description={`Rechazo anterior: ${abierta.rejection_reason}`} />
            )}
            {abierta.status === 'rejected' && abierta.rejection_reason && (
              <Alert type="error" showIcon title="Motivo del rechazo" description={abierta.rejection_reason} />
            )}
            <Descriptions column={1} size="small" bordered styles={{ label: { width: 160 } }}>
              <Descriptions.Item label="Estado"><Tag color={ESTADOS[abierta.status].color}>{ESTADOS[abierta.status].texto}</Tag></Descriptions.Item>
              <Descriptions.Item label="Responsable">
                {abierta.owner ? <>{abierta.owner.name} · <a href={`mailto:${abierta.owner.email}`}>{abierta.owner.email}</a></> : 'Sin responsable'}
              </Descriptions.Item>
              <Descriptions.Item label="Teléfono">{telefono(abierta.contact_number)}</Descriptions.Item>
              <Descriptions.Item label="Sitio web">
                {abierta.web_site
                  ? <a href={abierta.web_site} target="_blank" rel="noreferrer">{abierta.web_site.replace(/^https?:\/\//, '')}</a>
                  : 'Sin sitio web'}
              </Descriptions.Item>
            </Descriptions>
          </>
        )}
      </ModalApp>

      <ModalApp
        abierto={Boolean(rechazando)}
        onCerrar={() => setRechazando(null)}
        icono={IconEmpresa}
        titulo={rechazando ? `Rechazar a ${rechazando.name}` : ''}
        descripcion="El responsable recibirá el motivo por correo y podrá corregir sus datos."
        ancho={520}
        acciones={(
          <Button danger type="primary" loading={ocupadoId === rechazando?.id} onClick={() => formRechazo.submit()}>
            Rechazar empresa
          </Button>
        )}
      >
        <Form form={formRechazo} preserve={false} layout="vertical" onFinish={({ motivo }) => revisar(rechazando, 'rejected', motivo)}>
          <Form.Item
            name="motivo"
            label="Motivo del rechazo"
            extra="Se le enviará al responsable de la empresa por correo."
            rules={[{ required: true, whitespace: true, message: 'Escribe el motivo del rechazo.' }, { max: 500 }]}
          >
            <Input.TextArea autoFocus rows={4} placeholder="Por ejemplo: el sitio web no corresponde a la empresa." />
          </Form.Item>
        </Form>
      </ModalApp>
    </section>
  )
}

export default EmpresasAdmin
