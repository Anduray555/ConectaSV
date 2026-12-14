import { useEffect, useMemo, useState } from 'react'
import { Alert, App, Button, Progress, Select, Skeleton, Space, Tag, Typography } from 'antd'
import { catalogApi } from '../../api/catalogs'
import { studentApi } from '../../api/student'
import { parseApiError } from '../../api/errors'
import useAuth from '../../hooks/useAuth'
import { MAX_HABILIDADES } from '../../utils/habilidades'

// Editor de habilidades (tags) del estudiante en Mi Perfil, con Ant Design (como las habilidades
// de una oferta). Guarda con PUT /api/student/tags. Las habilidades deciden la compatibilidad con
// las ofertas, por eso se editan aparte de los datos personales.
//   - Buscador con las etiquetas agrupadas: primero las de su carrera, luego las generales y las demás.
//   - Sugerencias de su carrera para agregar con un clic.
//   - Hasta MAX_HABILIDADES (20); el backend valida lo mismo.

const SUGERENCIAS = 14 // cuántas sugerencias mostrar a la vez

export default function EditarHabilidades({ onCerrar }) {
  const { user, refreshUser } = useAuth()
  const { message } = App.useApp()
  const [categorias, setCategorias] = useState(null)
  const [seleccionados, setSeleccionados] = useState(() => user.student_profile?.tags?.map((t) => t.id) ?? [])
  const [error, setError] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const careerId = user.student_profile?.career?.id

  useEffect(() => {
    catalogApi.tags(careerId).then(setCategorias).catch((err) => setError(parseApiError(err).message))
  }, [careerId])

  // Opciones del Select agrupadas por categoría, en el orden del backend (carrera, generales, otras).
  const opciones = useMemo(
    () =>
      (categorias ?? []).map((c) => ({
        label: c.matches_career ? `${c.name} · de tu carrera` : c.name,
        title: c.name,
        options: c.tags.map((t) => ({ value: t.id, label: t.name })),
      })),
    [categorias],
  )

  // Sugerencias: etiquetas de las categorías de su carrera que aún no tiene.
  const sugerencias = useMemo(
    () =>
      (categorias ?? [])
        .filter((c) => c.matches_career)
        .flatMap((c) => c.tags)
        .filter((t) => !seleccionados.includes(t.id))
        .slice(0, SUGERENCIAS),
    [categorias, seleccionados],
  )

  const lleno = seleccionados.length >= MAX_HABILIDADES

  async function guardar() {
    if (seleccionados.length === 0) {
      setError('Elige al menos una habilidad.')
      return
    }
    setError(null)
    setGuardando(true)
    try {
      await studentApi.updateTags(seleccionados)
      await refreshUser()
      message.success('Habilidades actualizadas.')
      onCerrar()
    } catch (err) {
      const { message: texto, fieldErrors } = parseApiError(err)
      setError(Object.values(fieldErrors)[0] ?? texto)
    } finally {
      setGuardando(false)
    }
  }

  if (categorias === null && !error) return <Skeleton active paragraph={{ rows: 3 }} />

  return (
    <div className="habilidades-editor">
      <Typography.Paragraph type="secondary" style={{ margin: 0 }}>
        Las empresas ven tus habilidades y con ellas se calcula tu compatibilidad con cada oferta.
      </Typography.Paragraph>

      {error && <Alert type="error" showIcon title={error} />}

      <div className="habilidades-contador">
        <Typography.Text strong>Tus habilidades</Typography.Text>
        <Typography.Text type={lleno ? 'warning' : 'secondary'}>
          {seleccionados.length} de {MAX_HABILIDADES}
        </Typography.Text>
      </div>
      <Progress percent={(seleccionados.length / MAX_HABILIDADES) * 100} showInfo={false} size="small" status={lleno ? 'exception' : 'normal'} />

      <Select
        mode="multiple"
        autoFocus
        showSearch
        allowClear
        optionFilterProp="label"
        placeholder="Busca una habilidad (ej. React, Inglés, Excel)"
        value={seleccionados}
        onChange={setSeleccionados}
        options={opciones}
        maxCount={MAX_HABILIDADES}
        notFoundContent="No hay habilidades con ese nombre."
        style={{ width: '100%' }}
      />

      {sugerencias.length > 0 && (
        <div className="habilidades-sugerencias">
          <Typography.Text type="secondary">Sugeridas para tu carrera (clic para agregar):</Typography.Text>
          <div>
            {sugerencias.map((t) => (
              <Tag.CheckableTag
                key={t.id}
                checked={false}
                onChange={() => !lleno && setSeleccionados((actual) => [...actual, t.id])}
                className={lleno ? 'habilidades-sugerencia-bloqueada' : undefined}
              >
                + {t.name}
              </Tag.CheckableTag>
            ))}
          </div>
        </div>
      )}

      {lleno && <Typography.Text type="warning">Llegaste al máximo. Quita una para agregar otra.</Typography.Text>}

      <Space>
        <Button type="primary" loading={guardando} disabled={!categorias} onClick={guardar}>Guardar habilidades</Button>
        <Button onClick={onCerrar} disabled={guardando}>Cancelar</Button>
      </Space>
    </div>
  )
}
