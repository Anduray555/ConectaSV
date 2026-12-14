# Reporte semanal #2 — ConectaSV

**Estudiante:** Allan Augusto Anduray Portillo
**Periodo reportado:** 30 de noviembre al 14 de diciembre de 2026
**Fecha de entrega:** 14 de diciembre de 2026

---

## 1. ¿Qué es ConectaSV?

Plataforma web que conecta a estudiantes universitarios salvadoreños con empresas que ofrecen **empleo, prácticas profesionales y servicio social**. Incluye perfiles de estudiante y empresa, búsqueda de ofertas por habilidades (tags), postulaciones, mensajería y documentos de servicio social.

**Tecnologías:** React + Vite + Ant Design (frontend), Laravel 12 en modo API (backend), PostgreSQL (base de datos) y Laravel Sanctum (autenticación con sesión en cookie segura).

---

## 2. Resumen del proyecto hasta la fecha

| Fecha | Avance |
|---|---|
| 5 – 20 oct | Diseño e implementación de las vistas del frontend para los tres roles (con datos de ejemplo). |
| 29 oct – 3 nov | Inicio del backend: base de datos, catálogos, perfiles y API de registro e inicio de sesión. |
| 18 – 22 nov | Conexión frontend–backend, rutas por rol y gestión de usuarios del administrador. |
| 23 – 29 nov | Tags del estudiante, imágenes de perfil e invitaciones de reclutadores (reporte #1). |
| 30 nov – 7 dic | Aprobación de empresas, catálogos del administrador, recuperación de contraseña, ofertas, postulaciones y datos de demostración (sección 3.1). |
| 8 – 14 dic | Ajustes pedidos en la revisión, sesión con cookies seguras, roles y permisos por empresa, edición de perfiles y pantalla de inicio del estudiante (sección 3.2). |

**Estado actual:**
- El flujo principal funciona de punta a punta: la empresa se registra, el administrador la aprueba, la empresa publica ofertas, el estudiante las encuentra según su compatibilidad y se postula, y la empresa gestiona a sus candidatos hasta seleccionarlos.
- El backend tiene **129 pruebas automáticas**, todas aprobadas (eran 47 en el reporte anterior).
- Pendiente: mensajería real, documentos de servicio social y pestaña de entrevistas.

---

## 3. Actividades del periodo

### 3.1 Semana del 30 de noviembre al 7 de diciembre

**Aprobación de empresas por el administrador**
- Una empresa nueva queda **pendiente** y no puede publicar ofertas hasta que un administrador la aprueba.
- Pantalla "Revisión de Empresas" con filtros, aprobación o rechazo con motivo, y un contador de pendientes en el menú.
- La empresa rechazada ve el motivo, corrige sus datos y solicita una nueva revisión.

**Panel del administrador**
- Crear y editar usuarios (estudiantes, empresas y administradores). El usuario nuevo recibe un correo para crear su propia contraseña.
- Catálogos de universidades → carreras, sectores y tags. Un registro solo se elimina si nadie lo usa.
- Si se elimina al propietario de una empresa, otro miembro hereda la propiedad.

**Recuperación de contraseña**
- El usuario recibe un enlace por correo para crear una contraseña nueva.
- El sistema no revela si un correo está registrado o no.

**Ofertas**
- La empresa crea ofertas de empleo, práctica o servicio social con modalidad, ubicación, pago o ayuda, horas, periodo, fecha límite, vacantes y habilidades requeridas.
- Estados borrador → publicada → cerrada, con cierre automático al vencer la fecha límite.
- "Explorar" del estudiante muestra primero los tipos de oferta que le interesan y luego las de mayor compatibilidad, con el porcentaje y las habilidades que coinciden.
- Indicadores en el panel de la empresa: ofertas activas, vacantes, estudiantes compatibles y ofertas que cierran esta semana.

**Postulaciones**
- El estudiante se postula con un mensaje opcional y puede retirarse mientras siga en proceso.
- Estados: Pendiente → En revisión → Entrevista → Seleccionado o Rechazado. La entrevista lleva enlace, fecha y nota; el rechazo, un motivo opcional.
- Al seleccionar se ocupa un cupo, y la oferta se cierra sola al llenarse.
- Correos al estudiante cuando lo invitan a entrevista, lo seleccionan o lo rechazan.
- Pantallas "Mis postulaciones" (estudiante) y "Candidatos" (empresa).

**Datos de demostración**
- 5 empresas, 11 estudiantes, 12 ofertas y 22 postulaciones en todos los estados, para recorrer cada rol en la presentación.

### 3.2 Semana del 8 al 14 de diciembre

**Ajustes de la revisión del 9 de diciembre**
- Menú lateral que se puede ocultar (solo iconos) en los tres roles.
- Validación de fechas en ofertas y entrevistas, también en el backend.
- Opción para duplicar una oferta. Una oferta cerrada y vencida ya no se reabre, para no mezclar candidatos de dos convocatorias.
- El menú "Documentos SS" solo aparece al estudiante interesado en servicio social.

**Seguridad: sesión con cookie segura**
- La sesión ya no se guarda en el navegador como un token visible: ahora vive en una cookie `httpOnly`, que el código JavaScript no puede leer. Así, un script malicioso no puede robarla.
- Protección contra falsificación de peticiones (CSRF).
- Al cambiar la contraseña o suspender una cuenta, se cierran sus sesiones en todos los dispositivos.

**Roles y permisos dentro de cada empresa**
- Cada empresa tiene dos roles fijos, **Propietario** (todo) y **Miembro** (solo ve el Dashboard y el perfil), y puede crear **roles propios**. Por ejemplo, un "Reclutador Jr." que guarda ofertas como borrador para que otro rol las publique.
- Los permisos van por pantalla y acción: ofertas, candidatos, documentos de servicio social, mensajes, perfil de empresa y equipo.
- Nadie puede dar permisos que él mismo no tiene.
- Pantalla **"Equipo"** con tres pestañas:
  - **Miembros:** asignar rol, desactivar o reactivar.
  - **Roles:** una lista de roles y, al lado, una matriz de permisos editable.
  - **Invitaciones:** al invitar se puede elegir el rol con el que entra la persona.
- Los menús y botones se muestran según los permisos de cada persona, y el backend los vuelve a verificar en cada petición.
- El administrador tiene un **detalle por empresa** con sus datos, sus miembros y sus roles. Desde ahí puede crear y editar roles, cambiar el rol de los miembros, activarlos o desactivarlos y transferir la propiedad de la empresa.

**Edición de perfiles**
- **Todos los usuarios** pueden editar sus nombres, su correo y su contraseña. El correo y la contraseña piden la contraseña actual.
- El estudiante edita además su "Sobre mí", sus intereses y sus habilidades (ahora hasta **20**, con un buscador y sugerencias según su carrera).
- Quien tiene el permiso correspondiente edita los datos de la empresa: nombre, sector, sitio web, teléfono, descripción y ubicación. Los estudiantes ven la descripción y la ubicación en el detalle de cada oferta.

**Pantalla de inicio del estudiante**
- Nueva pantalla **"Inicio"**, a la que llega el estudiante al iniciar sesión. Reúne:
  - sus próximas entrevistas, con botón para unirse;
  - las ofertas recomendadas y las compatibles que cierran en los próximos 7 días;
  - el resumen de sus postulaciones;
  - lo que le falta para completar su perfil.

**Calidad**
- **82 pruebas automáticas nuevas** en el backend (de 47 a 129).
- Cada funcionalidad se probó también en el navegador con cuentas temporales, que se borran al terminar.

---

## 4. Próximos pasos

1. Pestaña **"Entrevistas"** para la empresa: entrevistas ordenadas por la más próxima y apuntes del entrevistador en cada postulación (cada función nueva de empresa llevará sus permisos de rol).
2. **Seguimiento de seleccionados** en prácticas y servicio social: bitácora y evidencias.
3. **Documentos de servicio social** generados con los datos de la plataforma.
4. **Notificaciones** y un calendario de entrevistas y fechas límite.

---

## 5. Observaciones

- Cambios en la base de datos que se reflejarán en el diagrama: estados de revisión de empresa, ofertas y sus tags, postulaciones y sus estados, roles internos de empresa y sus permisos, sesiones, descripción y ubicación de la empresa, y "Sobre mí" del estudiante.
- Las pantallas **Documentos SS** y **Mensajes** de la empresa siguen con datos de ejemplo; sus permisos de rol ya existen para cuando se conecten al backend.
