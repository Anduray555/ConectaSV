# Reporte semanal #1 — ConectaSV

**Estudiante:** Allan Augusto Anduray Portillo
**Periodo reportado:** 23 al 29 de noviembre de 2026
**Fecha de entrega:** 30 de noviembre de 2026

---

## 1. ¿Qué es ConectaSV?

Plataforma web que conecta a estudiantes universitarios salvadoreños con empresas que ofrecen **empleo, prácticas profesionales y servicio social**. Incluye perfiles de estudiante y empresa, búsqueda de ofertas por etiquetas (tags), mensajería y generación de documentos de servicio social.

**Tecnologías:** React + Vite (frontend), Laravel 12 en modo API (backend), PostgreSQL (base de datos) y Laravel Sanctum (autenticación con tokens).

---

## 2. Resumen del proyecto hasta la fecha

| Fecha | Avance |
|---|---|
| 5 – 20 oct | Diseño e implementación de las vistas del frontend: landing, inicio de sesión, registro, recuperación de contraseña y paneles de estudiante, empresa y administrador (con datos de ejemplo). |
| 29 oct – 3 nov | Inicio del backend: base de datos, catálogos (universidades, carreras, sectores, tipos de oferta), perfiles de estudiante, empresas y sus miembros, y la API de registro, inicio y cierre de sesión. |
| 18 – 19 nov | Conexión del frontend con el backend: inicio y cierre de sesión reales, rutas protegidas por rol y registro de estudiantes y empresas. |
| 22 nov | Gestión de usuarios para el administrador (listar, buscar, activar y suspender cuentas) y un único diseño de panel para los tres roles. |
| 23 – 29 nov | Sistema de tags, imágenes de perfil e invitaciones de reclutadores (detalle en la sección 3). |

**Estado actual:**
- Funciona de punta a punta: registro, inicio de sesión, perfiles, tags del estudiante, fotos y logos, e invitación y gestión de reclutadores.
- El backend tiene **47 pruebas automáticas**, todas aprobadas.
- Pendiente: ofertas, postulaciones, mensajería y documentos de servicio social.

---

## 3. Actividades de la semana (23 – 29 nov)

### Sistema de tags (habilidades del estudiante)
- Se rediseñó la estructura: las carreras se agrupan en **7 áreas de estudio**, y cada área tiene sus propias categorías de tags.
- Se creó un catálogo inicial de **35 categorías y 183 tags**, que cubre carreras como Ingeniería, Medicina, Derecho y Negocios.
- Se agregó la pantalla **"Completa tu perfil"**, que aparece después del registro. El estudiante elige sus tags con un buscador y un filtro por categoría, que recomienda primero las de su carrera.
- En "Mi Perfil" del estudiante ahora se muestran sus habilidades (tags) y sus intereses (empleo, prácticas, horas sociales).

### Imágenes de perfil
- Los usuarios pueden subir una **foto de perfil**, y las empresas un **logo**.
- Se valida el formato (PNG, JPG o WebP), el tamaño (máx. 2 MB) y que el archivo sea realmente una imagen.

### Perfiles en la cuenta de empresa
- Se separó **"Mi Perfil"** (datos de la persona) de **"Perfil Empresa"** (datos de la empresa).
- Solo el propietario puede editar la empresa; los reclutadores la ven en modo de solo lectura.

### Invitaciones de reclutadores
- Después de registrar la empresa, el propietario ve la pantalla **"Invita a tu equipo"**. Desde ahí puede invitar por correo o generar un link para compartir.
- Cada link sirve para una sola persona y **vence en 24 horas**. Se guarda cifrado en la base de datos.
- Quien recibe el link crea su cuenta como reclutador desde una página propia.
- Se configuró **Mailpit** para probar el envío de correos en el entorno local.

### Gestión de reclutadores
- Nueva pantalla **"Reclutadores"**, exclusiva del propietario, para ver a su equipo, desactivar o reactivar cuentas y revocar invitaciones.

### Calidad
- Se escribieron **28 pruebas nuevas** en el backend (de 19 a 47).
- Cada funcionalidad se probó también manualmente en el navegador.

---

## 4. Próximos pasos

1. Módulo de **ofertas**: publicación por parte de la empresa y búsqueda con filtros por tags para el estudiante.
2. **Postulaciones**, con el cálculo de compatibilidad entre estudiante y oferta.
3. Actualizar el **diagrama de base de datos** con las tablas nuevas, para revisarlo con el encargado.

---

## 5. Observaciones

- Se descartó por ahora usar logos de universidades en los documentos de servicio social, porque requeriría el permiso de cada universidad.
- Cambios en la base de datos que se reflejarán en el diagrama: áreas de estudio, tags, invitaciones de empresa, imágenes de perfil y marcas de "perfil completado".
