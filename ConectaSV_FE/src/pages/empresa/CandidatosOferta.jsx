import { useEffect, useState } from 'react'
import { Avatar, Button } from 'antd'
import { catalogApi } from '../../api/catalogs'
import EstadoVacio from '../../components/dashboard/EstadoVacio'
import BarraFiltros from '../../components/dashboard/BarraFiltros'
import ListaUnificada, { FilaLista } from '../../components/dashboard/ListaUnificada'
import useFiltrosUrl from '../../hooks/useFiltrosUrl'
import { IconPerfil } from '../../assets/icons/dashboard/Iconos'
import { ESTADOS_OFERTA, colorMatch, fechaCorta } from '../../utils/ofertas'
import { ESTADOS_POSTULACION, iniciales } from '../../utils/postulaciones'

// Panel de una oferta en Candidatos: quienes postularon a ella, de mayor a menor compatibilidad (el
// orden lo da el backend). Buscador por nombre o carrera y facetas de estado (varios), universidad
// (varias) y compatibilidad mínima, en la URL. Sin elegir estado no se muestran las retiradas (se ven
// marcando "Retirado").

const ESTADOS = ['pending', 'reviewing', 'interview', 'in_process', 'selected', 'finished', 'rejected', 'withdrawn']
const COMPATIBILIDAD = [
  { value: '50', label: '50% o más', corto: '50%+' },
  { value: '70', label: '70% o más', corto: '70%+' },
  { value: '80', label: '80% o más', corto: '80%+' },
  { value: '100', label: '100%', corto: '100%' },
]

const nombreUniversidad = (u) => u.short_name ?? u.name

function FilaCandidato({ postulacion: p, onAbrir }) {
  const estado = ESTADOS_POSTULACION[p.state]

  return (
    <FilaLista
      onAbrir={() => onAbrir(p.id)}
      avatar={<Avatar src={p.student.avatar_url}>{iniciales(p.student.name)}</Avatar>}
      titulo={p.student.name}
      meta={`${p.student.career.name} · ${nombreUniversidad(p.student.university)} · postuló el ${fechaCorta(p.created_at)}`}
      lado={(
        <>
          <span className={`empresa-estado ${estado.clase}`}>{estado.texto}</span>
          <span className={`fila-match ${colorMatch(p.match)}`}>{p.match}% compatible</span>
        </>
      )}
    />
  )
}

//   oferta: la oferta abierta.  datos: su línea de resumen (tipo, cupos...).
//   postulaciones: solo las de esta oferta, con las retiradas.
function CandidatosOferta({ oferta, datos, postulaciones, onAbrir, onVolver }) {
  const filtrosUrl = useFiltrosUrl()
  const estados = filtrosUrl.lista('estado').filter((e) => ESTADOS.includes(e))
  const universidades = filtrosUrl.lista('universidad')
  const compatUrl = filtrosUrl.texto('compat')
  const compat = COMPATIBILIDAD.some((c) => c.value === compatUrl) ? compatUrl : ''
  const [busqueda, setBusqueda] = useState('')
  const [catalogoUniversidades, setCatalogoUniversidades] = useState([])

  // Todas las universidades registradas, aunque todavía no haya candidatos de alguna (con 0).
  useEffect(() => {
    catalogApi.universities().then(setCatalogoUniversidades).catch(() => {})
  }, [])

  // ---------- Filtros (en el navegador) ----------
  const texto = busqueda.trim().toLowerCase()
  const pasa = {
    // Sin estado elegido: todas menos las retiradas.
    estado: (p) => (estados.length ? estados.includes(p.state) : p.state !== 'withdrawn'),
    universidad: (p) => !universidades.length || universidades.includes(String(p.student.university.id)),
    compat: (p) => !compat || p.match >= Number(compat),
    texto: (p) => !texto || `${p.student.name} ${p.student.career.name}`.toLowerCase().includes(texto),
  }
  // Para los conteos de cada faceta se aplican los demás filtros, pero no el suyo.
  const conFiltros = (excepto) => postulaciones.filter((p) => Object.entries(pasa).every(([k, f]) => k === excepto || f(p)))
  const contar = (excepto, clave) => conFiltros(excepto).reduce((c, p) => ({ ...c, [clave(p)]: (c[clave(p)] ?? 0) + 1 }), {})

  const porEstado = contar('estado', (p) => p.state)
  const porUniversidad = contar('universidad', (p) => String(p.student.university.id))
  // Catálogo completo más las de los candidatos (por si el catálogo no cargó).
  const universidadesDisponibles = [...new Map([
    ...catalogoUniversidades.map((u) => [String(u.id), u]),
    ...postulaciones.map((p) => [String(p.student.university.id), p.student.university]),
  ]).entries()].sort(([, a], [, b]) => nombreUniversidad(a).localeCompare(nombreUniversidad(b)))

  const facetas = [
    {
      clave: 'estado', etiqueta: 'Estado', multiple: true, valor: estados,
      onChange: (v) => filtrosUrl.poner({ estado: v }),
      opciones: ESTADOS.map((e) => ({ value: e, label: ESTADOS_POSTULACION[e].texto, conteo: porEstado[e] ?? 0 })),
    },
    {
      clave: 'universidad', etiqueta: 'Universidad', multiple: true, valor: universidades,
      onChange: (v) => filtrosUrl.poner({ universidad: v }),
      opciones: universidadesDisponibles.map(([id, u]) => ({ value: id, label: nombreUniversidad(u), conteo: porUniversidad[id] ?? 0 })),
    },
    {
      clave: 'compat', etiqueta: 'Compatibilidad', valor: compat, todas: 'Cualquiera',
      onChange: (v) => filtrosUrl.poner({ compat: v }),
      opciones: COMPATIBILIDAD,
    },
  ]

  const estadoOferta = ESTADOS_OFERTA[oferta.status]
  // Solo hay retiradas y no se pidió verlas: no es un problema de filtros.
  const sinActivas = postulaciones.every((p) => p.state === 'withdrawn')
  const hayFiltros = Boolean(estados.length || universidades.length || compat || texto)

  return (
    <>
      <header className="candidatos-oferta">
        <Button type="link" className="bitacora-volver" onClick={onVolver}>← Volver a las ofertas</Button>
        <div className="candidatos-oferta-titulo">
          <h2>{oferta.title}</h2>
          {estadoOferta && <span className={`empresa-estado ${estadoOferta.clase}`}>{estadoOferta.texto}</span>}
        </div>
        <p>{datos}</p>
      </header>

      <ListaUnificada
        items={conFiltros(null)}
        clave={`${estados}|${universidades}|${compat}|${texto}`}
        unidad={['candidato', 'candidatos']}
        filtros={(
          <BarraFiltros
            busqueda={{ valor: busqueda, onChange: setBusqueda, placeholder: 'Buscar estudiante o carrera...' }}
            facetas={facetas}
            onLimpiar={() => {
              filtrosUrl.poner({ estado: [], universidad: [], compat: '' })
              setBusqueda('')
            }}
          />
        )}
        fila={(p) => <FilaCandidato postulacion={p} onAbrir={onAbrir} />}
        vacio={(
          <EstadoVacio
            Icono={IconPerfil}
            titulo={sinActivas && !hayFiltros ? 'Esta oferta no tiene candidatos' : 'Sin candidatos con estos filtros'}
            texto={sinActivas && !hayFiltros
              ? 'Cuando un estudiante postule, aparecerá aquí con su compatibilidad.'
              : 'Prueba quitando algún filtro.'}
          />
        )}
      />
    </>
  )
}

export default CandidatosOferta
