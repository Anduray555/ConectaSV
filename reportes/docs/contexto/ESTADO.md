# Estado del proyecto

> Este archivo es el punto de partida de cada sesión. Lo lee `/inicio` y lo actualiza `/cierre`.
> Viaja con git: al terminar en un equipo, commit + push; al empezar en otro, `git pull`.

**Última actualización:** 2026-12-29 (PC de escritorio)
**Próxima presentación a revisores:** por definir (la anterior era el martes 2026-12-08)

## Hecho y en commit

- Auth completo: registro, login/logout, `me`, recuperación de contraseña (0809efb).
- Perfiles de estudiante y empresa, tags del estudiante, invitaciones de reclutadores.
- Aprobación de empresas por el admin, con reenvío a revisión tras un rechazo (8f221ff).
- Admin: CRUD de usuarios (el usuario nuevo recibe un enlace para crear su contraseña) y
  catálogos (universidades → carreras, sectores, tags; solo se borra lo que nadie usa) (8f221ff).
- Asistente IA simulado en los tres dashboards, gráficas del admin, "Primeros pasos" de empresa.
- **Ofertas** (1e7e6f9): API de empresa y de estudiante, cierre automático al vencer
  (`offers:close-expired`), "Mis Ofertas" y Explorar con % de compatibilidad.
- **Postulaciones** (d5fc755; reglas en [DECISIONES.md](DECISIONES.md#postulaciones)):
  - API `student/applications` (listar, postular, retirarse) y `company/applications`
    (listar con conteos por estado, ver —pasa a En revisión—, cambiar estado).
  - Estudiante: botón Postular, panel lateral con el detalle de la oferta, "Mis postulaciones"
    (filtro inicial "Todas"). Las ofertas a las que ya postuló no salen en Explorar.
  - Empresa: "Candidatos" con datos reales y panel del candidato (entrevista, seleccionar, rechazar);
    KPIs de aplicantes y entrevistas; cupos libres en "Mis Ofertas".
  - Correos al estudiante (entrevista, seleccionado, rechazado), enviados después de la respuesta.
  - Empresas sin miembros: sus ofertas no se muestran a estudiantes y `model:prune` las borra
    cada hora (solo si corre `schedule:work`).
- **Documentos SS** solo aparece en el menú del estudiante con interés en Servicio Social (ed7898f).
- **Datos demo** (ed7898f): `php artisan db:seed --class=DemoSeeder` con `DEMO_PASSWORD` en el `.env`.
  Cuentas protagonistas y detalle en el docblock de `database/seeders/DemoSeeder.php`
  (sofia.ramirez@ues.demo, diego.hernandez@udb.demo, carlos.mendez@novatech.demo...).
- Contexto entre sesiones: `CLAUDE.md`, `reportes/docs/contexto/`, `/inicio` y `/cierre` (1e7e6f9).
- **Fase 0 de la revisión del 2026-12-09** (commit del cierre del 2026-12-14):
  - Barra lateral colapsable en los 3 roles: botón "Ocultar menú", solo iconos centrados con
    Tooltip, preferencia en `localStorage.sidebarColapsada`. En móvil no aplica.
  - Fechas de oferta validadas de forma cruzada y con límites (también en el backend); fecha de
    entrevista en el futuro y a más tardar en 6 meses.
  - Duplicar oferta; una cerrada y vencida ya no se edita ni se reabre (ver
    [DECISIONES.md](DECISIONES.md#ofertas)).
  - `DemoSeederTest` ya no depende de si el `.env` del equipo tiene `DEMO_PASSWORD`.

- **Auth con cookie httpOnly** (e996e5a, [DECISIONES.md](DECISIONES.md#sesión-y-autenticación)):
  Sanctum en modo SPA, proxy de Vite para `/api` y `/sanctum`, CSRF, sesiones en la tabla
  `sessions`, sin cierre por inactividad ni "Recordarme".

Verificado el 2026-12-12/14: 106 tests pasan; `pnpm lint` y `pnpm build` OK; la fase 0 probada en
el navegador por Claude (usuario temporal, ya borrado) y revisada completa por el usuario.

## Sesión 2026-12-14, PC de escritorio (en commit dccc117)

Verificado al final: **129 tests** pasan, `pnpm lint` y `pnpm build` OK. Cada parte se probó en el
navegador con cuentas temporales `tmp-*` (ya borradas). Reglas en [DECISIONES.md](DECISIONES.md).

- **Roles y permisos por empresa** (paso 5, [DECISIONES.md](DECISIONES.md#roles-de-empresa)):
  - Tabla `team_roles` (nombre, descripción, permisos) y `company_members.team_role_id`
    (null = Miembro). "recruiter" pasó a "member". Middleware `company.can:<permiso>`.
  - Permisos en `app/Support/CompanyPermission.php` y `src/utils/permisos.js`, incluidos
    Documentos SS y Mensajes (los roles existentes los recibieron por migración).
  - Pantalla "Equipo" (Miembros / Roles / Invitaciones); la de Roles es lista + detalle con matriz
    de permisos (`components/empresa/GestorRoles.jsx`). Aviso de rol solo en el Dashboard.
  - Admin: detalle de empresa `/admin/empresas/:id` con pestañas "Información y miembros" / "Roles"
    (CRUD de roles, cambiar rol, activar/desactivar, transferir propietario). Empresas abre en "Todas".
- **Edición de perfiles:** `PUT /api/me/profile|email|password` (los tres roles) y
  `PUT /api/company/profile` (permiso `company.edit`). Estudiante: "Sobre mí", intereses y hasta
  20 habilidades (editor nuevo con Ant Design). Empresa: descripción y ubicación nuevas.
- **Inicio del estudiante** (`/dashboard/inicio`, a donde entra al iniciar sesión): entrevistas,
  recomendadas, las que cierran en 7 días, resumen de postulaciones y "Completa tu perfil".
  Explorar ya no tiene el banner de saludo.
- **Reporte semanal #2** (30 nov al 14 dic) en `reportes/`.
- **Al llegar a la laptop:** `git pull`, `php artisan migrate` (sessions, team_roles y sus dos
  migraciones de datos, campos de perfil), `SESSION_DRIVER=database` en `ConectaSV_BE/.env` (quitar
  `SESSION_LIFETIME` / `SESSION_ENCRYPT` si están), reiniciar Vite y volver a correr el
  `DemoSeeder` si se quieren los roles de demo (Gabriela = "Reclutador", Lucía = sin rol).

## Sesión 2026-12-15, PC de escritorio (en commit 8941754)

Verificado al cierre: **141 tests** pasan, `pnpm lint` y `pnpm build` OK.

Pestaña **Entrevistas** (paso 6), reglas en [DECISIONES.md](DECISIONES.md#entrevistas). Verificado:
140 tests pasaban, `pnpm lint` y `pnpm build` OK, probado en el navegador con cuentas `tmp-*` (ya
borradas): lista y filtros, panel con apuntes, agendar otra (presencial), reprogramar, cancelar
(pasa a En proceso), Candidatos, matriz de roles, vista del estudiante y miembro de solo lectura.

- Backend: tablas `interviews` y `candidate_notes`, estado "En proceso", `App\Support\ApplicationFlow`
  (seleccionar/rechazar/agendar, compartido por Candidatos y Entrevistas), `InterviewController`,
  `CandidateNoteController`, `InterviewNotification`, comando `interviews:mark-in-process`.
  `InterviewTest` (11 tests). DemoSeeder: Sofía con una entrevista hecha y otra presencial por
  venir (con apuntes); Kevin "En proceso" en Soporte; el rol "Reclutador" tiene los permisos nuevos.
- Frontend: `/empresa/entrevistas` (`EntrevistasEmpresa`, `PanelEntrevista`), componentes
  `FormEntrevista`, `ApuntesCandidato` y `DatosEntrevista`; Candidatos solo da la primera entrevista;
  Mis postulaciones e Inicio muestran todas las entrevistas. KPI "Entrevistas próximas" enlaza aquí.
- **En la laptop:** `git pull`, `php artisan migrate` (3 migraciones nuevas; mueven las entrevistas
  existentes a la tabla nueva) y volver a correr el `DemoSeeder` si se quieren los datos de demo nuevos.
- Ajustes posteriores de la misma sesión (probados en el navegador con cuentas `tmp-*`, ya borradas):
  - Entrevistas: el panel cambia la vista de lista a detalle a todo el ancho ("← Volver a la lista").
    Cancelar la única entrevista devuelve al candidato a "En revisión" (la postulación demo de
    Valeria, id 74, se movió así con permiso del usuario).
  - El filtro de oferta en Candidatos y Entrevistas solo lista ofertas activas. Candidatos se ordena
    por compatibilidad descendente.
  - **Filtros nuevos** (`BarraFiltros` + `useFiltrosUrl`) en empresa, estudiante y admin, y
    **paginación adaptada al alto de la pantalla** en todas las listas (`usePorPagina`,
    `usePaginacion`, `Paginacion`, `TablaPaginada`). Ver [DECISIONES.md](DECISIONES.md#frontend).
  - El botón del chatbot ya no tapa la paginación.
  - Mis postulaciones: tarjeta compacta con entrevistas en una línea (`EntrevistasCompactas`).
  - `/inicio` levanta backend y frontend; `/cierre` los apaga.

## Sesión 2026-12-15 (noche), PC de escritorio: cambios estéticos y Calendario (en commit a478b12)

Pedido en la nota de Obsidian "Apuntes Darunay/ConectaSV/Cambios a realizar/15-12-2026.md" con tres
plantillas HTML. Reglas en [DECISIONES.md](DECISIONES.md#frontend) y [Calendario](DECISIONES.md#calendario).
Verificado al cierre: **148 tests** pasan (7 nuevos en `CalendarTest`), `pnpm lint` y `pnpm build` OK.
Cada parte se probó en el navegador con cuentas `tmp-*` en los tres roles (ya borradas).

- **Títulos repetidos** quitados en todas las pantallas.
- **Modales:** `components/dashboard/ModalApp.jsx` (+ `SeccionModal`) reemplaza todos los Drawer y
  Modal. Se montan en `#modales-dashboard` (dentro de `.dashboard`, fuera de su cuadrícula: ver el
  comentario en `DashboardLayout`). Formulario de oferta en dos columnas con íconos y
  `components/empresa/SelectorHabilidades.jsx`.
- **Lista unificada:** `components/dashboard/ListaUnificada.jsx` (`ListaUnificada` + `FilaLista`,
  también con paginación del servidor). Borrados `TablaPaginada`, `TarjetaOferta` y
  `EntrevistasCompactas`. Detalles nuevos en modal: postulación (estudiante), oferta (empresa),
  miembro (Equipo y detalle de empresa del admin), empresa (admin).
- **Entrevistas:** acordeón `components/dashboard/AcordeonEntrevistas.jsx` y filtro "Candidato".
- **Calendario:** `GET /api/calendar` (`CalendarController`), `pages/Calendario.jsx`,
  `components/dashboard/MiniCalendario.jsx`, `hooks/useEventosCalendario.js`, `utils/calendario.js`.
- **dayjs** agregado como dependencia directa (la misma versión que trae Ant Design) para el
  calendario en español y con la semana desde el lunes: **en la laptop, `pnpm install`**.
- Arreglos: el modal descuadraba la barra lateral; textos ocultos para lectores de pantalla (tabla de
  `GraficaBarras`) estiraban la página y daban scroll del navegador (`.contenido` ahora es
  `position: relative`); fila vacía en el detalle de ofertas de servicio social.

## Sesión 2026-12-16, laptop (en commit 51bb533)

Verificado: **149 tests** pasan (1 nuevo en `ApplicationTest`), `pnpm lint` y `pnpm build` OK tras
cada cambio. Cada ajuste se probó en el navegador con cuentas `tmp-*` (ya borradas).

- **Laptop al día:** 8 migraciones corridas (respaldo previo en el scratchpad de la sesión),
  `SESSION_DRIVER=database` en el `.env`, Vite reiniciado (faltaba dayjs) y DemoSeeder vuelto a correr.
- **Lentitud:** el código no tiene N+1 (20–60 ms dentro de Laravel). El costo viene de abrir conexión
  con PostgreSQL en Windows (~110 ms), de `artisan serve` (una petición a la vez) y del modo dev.
  Nuevo `DB_PERSISTENT` (opcional, `config/database.php`): con `true` en el `.env` de la laptop el SQL
  por petición bajó de 170–290 ms a 15–40 ms. **En la PC de escritorio, agregar `DB_PERSISTENT=true`
  al `.env`** si también va lenta.
- **Ajustes de diseño** (reglas en [DECISIONES.md](DECISIONES.md#frontend)):
  - Mensajes como icono en la barra superior (estudiante y empresa); Perfil Empresa en el menú del
    selector de perfil.
  - Entrevistas › detalle: entrevistas y debajo apuntes en la columna derecha.
  - Candidatos › detalle: sin entrevistas; mensaje del estudiante (y los formularios) a la derecha.
  - Mis postulaciones › detalle: dos columnas, estado junto al tipo, habilidades coincidentes en
    verde (el backend manda `matched_tag_ids` en `student/applications`).

## Sesión 2026-12-16/18, laptop: Seguimiento, parte 1 (base) (en commit fbfd911)

Especificación: nota de Obsidian "Especificaciones de funciones/Seguimientos y Bitácoras.md" más las
respuestas del usuario, todo en [DECISIONES.md › Seguimiento](DECISIONES.md#seguimiento).
Verificado: **159 tests** pasan (10 nuevos en `TrackingTest`), `pnpm lint` y `pnpm build` OK, probado
en el navegador con una empresa y una estudiante `tmp-*` (ya borradas): lista y detalle de proyectos,
tipo bloqueado al editar una oferta con seleccionada, campo obligatorio en una oferta nueva y la vista
del estudiante.

- Backend: `offers.tracking_type` (`time_log` | `deliverables`, obligatorio en servicio social y fijo
  cuando hay seleccionados), estado "Finalizado" (ocupa cupo; todavía nada lo asigna), permisos
  `tracking.view|tasks|validate|reports`, `GET /api/company/tracking(/{offer})` y
  `GET /api/student/tracking`. DemoSeeder: tipos en las ofertas de SS y "Ver seguimientos" al Reclutador.
- Frontend: campo en el formulario de oferta (columna derecha), fila "Seguimiento" en los detalles de
  oferta, `pages/empresa/SeguimientoEmpresa.jsx` y `pages/estudiante/Seguimiento.jsx`, `api/tracking.js`,
  `IconSeguimiento`, "Finalizado" en los filtros de estado.
- **En la PC de escritorio:** `git pull` y `php artisan migrate` (1 migración: las ofertas de SS que
  ya existan quedan con bitácora). Volver a correr el `DemoSeeder` si se quieren los tipos de demo.

## Sesión 2026-12-21, PC de escritorio: Seguimiento, partes 2 y 3 (en commit c0fe300)

Reglas en [DECISIONES.md › Seguimiento](DECISIONES.md#seguimiento). Verificado: **183 tests** pasan
(`TimeLogTest` y `DeliveryTest` nuevos), `pnpm lint` y `pnpm build` OK, y probado en el navegador en los
dos roles con cuentas `tmp-*` (ya borradas).

- **Bitácora (parte 2):** tabla `time_logs` (una fecha por registro), envío de un registro o del mes,
  validar o devolver, reporte mensual en PDF y Finalizar. `App\Support\TimeLogBook`, `TimeLogController`
  (Student y Company), `components/seguimiento/Bitacora.jsx` y `FormRegistro.jsx`.
- **Entregables (parte 3):** tablas `project_tasks`, `task_submissions` y `task_reports`; tareas, entregas
  con historial, reporte por tarea (subido o PDF) y Gantt. `App\Support\DeliveryBook`,
  `ProjectTaskController`, `DeliveryController` (Student y Company), `components/seguimiento/`.
- Dependencia nueva del backend: `barryvdh/laravel-dompdf`.
- Se borraron, con permiso del usuario, los 4 registros de bitácora de prueba que había en esta PC.
- **En la laptop:** `git pull`, `composer install` (dompdf) y `php artisan migrate` (3 migraciones).

## Sesión 2026-12-27, PC de escritorio: pantallas de empresa (en commit 63d5c6a)

Reglas en [DECISIONES.md › Frontend](DECISIONES.md#frontend) y [Calendario](DECISIONES.md#calendario).
Verificado: **183 tests** pasan, `pnpm lint` y `pnpm build` OK, y probado en el navegador con cuentas
`tmp-*` (ya borradas).

- **`docs/` se movió a `reportes/docs/`** (el usuario lo lee en Obsidian): contexto y la nueva
  `GUIA_TECNICA.md`. `CLAUDE.md`, `/inicio` y `/cierre` ya usan esa ruta.
- **Candidatos por oferta:** la pantalla lista las ofertas y cada una abre su panel de candidatos
  (`CandidatosEmpresa.jsx` y `CandidatosOferta.jsx`). Las cerradas no salen por defecto. El backend manda
  `offer.status` en cada postulación y cierra las vencidas al listar. `useFiltrosUrl().poner` acepta
  `{ historial: true }` para que Atrás deshaga el cambio.
- **Equipo › Roles** (también en el admin): el scroll va dentro de "Permisos por pantalla", con el
  encabezado de la tabla fijo.
- **Calendario** (los tres roles): ocupa el alto de la pantalla, sin scroll de la página.
- **En la laptop:** solo `git pull` (sin migraciones ni dependencias nuevas).

## Sesión 2026-12-28, PC de escritorio: Mensajes (pendiente de commit)

Reglas en [DECISIONES.md › Mensajes](DECISIONES.md#mensajes); explicación completa en
[GUIA_TECNICA.md › 9.5](../GUIA_TECNICA.md#95-mensajes). Verificado: **200 tests** pasan (`ConversationTest` nuevo),
`pnpm lint` y `pnpm build` OK, y probado en el navegador en los dos roles con cuentas `tmp-*` (ya borradas): mensaje en
vivo, contador, "Visto", historial largo, chat cerrado, celular y Reverb apagado.

- Backend: tablas `conversations`, `messages` y `conversation_reads`; `App\Support\Inbox`, `ConversationController`,
  evento `ConversationUpdated` y `routes/channels.php`. DemoSeeder: un chat entre Gabriela y Sofía.
- Frontend: `components/mensajes/`, `hooks/useMensajeria.js`, `api/messages.js`, `api/tiempoReal.js`.
- Al agendar una entrevista se envía también un mensaje en el chat (`Interview::invitationMessage`, desde
  `ApplicationFlow::scheduleInterview`), y otro al reprogramarla o cancelarla (`rescheduledMessage` y
  `cancelledMessage`, desde `InterviewController`). Los enlaces de los mensajes se pueden abrir con un clic.
- **Entrevistas de la empresa rediseñada** (solo frontend): `EntrevistasEmpresa`, `components/empresa/{FilaEntrevista,
  AgendarEntrevista,CalendarioEntrevistas}`, `utils/entrevistas.js`, `hooks/useAhora.js`, y `ListaUnificada` acepta
  `grupo`. Reglas en [DECISIONES.md › Entrevistas](DECISIONES.md#entrevistas). Probado en 1366, 1024 y celular.
- Dependencias nuevas: `laravel/reverb` (backend), `laravel-echo` y `pusher-js` (frontend).
- **En la laptop:** `git pull`, `composer install`, `pnpm install`, `php artisan migrate` (1 migración) y agregar al
  `.env` del backend `BROADCAST_CONNECTION=reverb` y las líneas `REVERB_*` de `.env.example` (el secreto, cualquier texto
  largo al azar). Luego levantar `reverb` junto con los otros servidores.

## Sesión 2026-12-29, PC de escritorio (pendiente de commit)

Verificado al cierre: **200 tests** pasan, `pnpm lint` y `pnpm build` OK, y probado en el navegador con cuentas `tmp-*`
(ya borradas), también en celular y con un rol de solo lectura.

- **Mensajes sin Reverb:** si no hay conexión en vivo, el navegador consulta cada 10 s (`hooks/useMensajeria.js`).
- **Modal del candidato en Entrevistas** con pestañas y submodales ([DECISIONES.md](DECISIONES.md#entrevistas)):
  `PanelEntrevista`, `SubmodalCandidato`, `EntrevistasCandidato`, `ApuntesCandidato`, `PerfilCandidato`, `FormApunte`,
  `useApuntes`. `ModalApp` acepta `avatar` y `etiqueta`. El scroll va solo en la lista de cada pestaña.
- **Sin probar en el modal nuevo:** pulsar "Seleccionar" y "Borrar" apunte.
- `Iniciar ConectaSV.bat` (en el escritorio de esta PC, fuera del repo) no abre Reverb: se ofreció agregarlo; sin respuesta.

## Sesión 2026-12-09/12 (laptop)

- Laptop preparada: migraciones al día, `DEMO_PASSWORD` en su `.env` y DemoSeeder cargado
  (18 cuentas, 12 ofertas, 22 postulaciones). Probado en el navegador con Sofía (postulaciones,
  entrevista, Explorar) y Carlos (Candidatos). En la laptop **no hay Mailpit**: descargarlo si se
  quieren mostrar correos.
- Panel admin: el aviso "N empresas esperan tu aprobación" ahora centra en vertical el icono y el
  botón "Revisar" (clase `admin-alerta-pendientes` en `dashboard.css`). `pnpm lint` y `pnpm build`
  OK, medido en el navegador.
- En la PC de escritorio los datos demo siguen con una contraseña al azar: si se van a usar ahí,
  poner `DEMO_PASSWORD` y volver a correr el seeder.

## Siguientes pasos (en orden)

**Primero:** el usuario está pidiendo cambios en las pantallas de empresa, una por una (desde el
2026-12-27; van Candidatos, Equipo › Roles, Calendario, Mensajes y Entrevistas). Preguntar si sigue con otra pantalla antes de
pasar al paso 8.

Orden acordado el 2026-12-12 a partir de la revisión del 2026-12-09 (nota de Obsidian
"Apuntes Darunay/ConectaSV/Revisiones/Revisión 9-12-2026.md").

**Fase 1, cimientos:**
4. ~~Auth con cookies httpOnly~~ hecho (e996e5a).
5. ~~Roles y permisos por empresa + módulo del admin~~ hecho (dccc117).
   Extra de la misma sesión: edición de perfiles e Inicio del estudiante.

**Fase 2, proceso de selección:**
6. ~~Pestaña "Entrevistas"~~ hecho (8941754).
7. ~~Seguimiento del servicio social~~ hecho: base (fbfd911), bitácora y entregables (2026-12-21).
   Falta, cuando el usuario termine sus pruebas: **quitar las fechas futuras en la bitácora** (ver
   Trabajo a medias).

**Fase 3, servicio social:**
8. **Siguiente bloque.** Proyecto y documentos SS: solo la empresa edita el proyecto y sube adjuntos; documentos
   generados desde plantillas HTML con los datos de la plataforma, avisando qué campo falta;
   formato propio del estudiante si la universidad no acepta el modelo. Requiere respuestas antes
   (preguntado el 2026-12-27, sin contestar): qué documentos generar y ejemplos reales; qué datos lleva el
   proyecto además de los de la oferta; quién genera cada documento y cuáles llevan firma o aprobación; y
   si el estudiante sube su formato vacío o ya lleno.

**Fase 4, transversal:**
9. Notificaciones (entrevistas pendientes, cambios de estado), junto con el correo en cola.
   Incluir el correo por mensaje nuevo (decidido el 2026-12-28) y la notificación en la app al **reprogramar una entrevista** (pedida el 2026-12-15; ver
   el comentario PENDIENTE en `app/Notifications/InterviewNotification.php`).
10. ~~Calendario~~ hecho el 2026-12-15 (falta definir el del admin con los revisores y sumar las
    fechas de las tareas de Seguimiento, que ya existen).
11. Ordenamiento en todos los CRUDs (p. ej. por % de compatibilidad).

**Continuo:** framer motion + skeletons/loaders en cada pantalla que se toque.
La migración completa a Ant Design espera a que el usuario la pida.

**Después:** adjuntos en Mensajes, lazy-load del panel admin, pantalla de admin
para suspender ofertas.

## Trabajo a medias

Nada a medio programar. Un cambio temporal que hay que revertir:
- **Bitácora, fechas futuras:** para poder probar, el estudiante puede registrar cualquier fecha del
  periodo del servicio, también futura (pedido del usuario el 2026-12-21, "de momento"). La regla
  original es hasta hoy. Buscar "fechas futuras" en `SaveTimeLogRequest`; el rango lo revisa
  `Student/TimeLogController` y lo bloquea en pantalla `FormRegistro.jsx`. Preguntar antes de quitarlo.

Detalles sin decidir (no bloquean):
- El `DemoSeeder` todavía no crea registros de bitácora ni tareas de entregables.
- Al duplicar una oferta con entregables no se copian sus tareas.
- Seguimiento parte 1: revisar los detalles que eligió Claude (DECISIONES.md › Seguimiento): ofertas
  de SS existentes con bitácora y Finalizado ocupa cupo.
- Admin: Usuarios y Empresas piden la lista dos veces al abrir (`usePorPagina` empieza en 10 y luego
  ajusta). Se ofreció arreglarlo el 2026-12-16; sin respuesta.
- Calendario del admin: es provisional; llevarlo a la próxima revisión para pedir feedback.
- La pantalla Documentos SS sigue con datos de ejemplo (se rehace en la fase 3).
- Queda CSS que ya no se usa en `dashboard.css` (tarjetas viejas de postulación, `entrevistas-compactas`,
  `empresa-candidato`...). Limpiarlo cuando se toque ese archivo.
- La vista Roles del admin ya no cabe completa en 1400×900 (el usuario dijo "así está bien").

De la fase 0, sin respuesta del usuario:
- Confirmar los límites de fechas elegidos por Claude (1 año, 3 años, 6 meses).
- Al guardar una copia en "Duplicar oferta", el título del modal cambia a "Nueva oferta" durante la
  animación de cierre (solo visual). ¿Corregirlo?

## Referencias

- Cambios pedidos por los revisores: [`Detalles que debo de cambiar para e.md`](../../../Detalles%20que%20debo%20de%20cambiar%20para%20e.md)
  y la nota de Obsidian "Apuntes Darunay/ConectaSV/Revisión 4-12-2026.md". Ya resueltos: enlace de
  entrevista, intereses al registrarse, Explorar ordenado por intereses y compatibilidad, ocultar
  "Documentos SS" a quien no busca horas sociales.
- Diagramas de flujo por rol y BD preliminar: Claude Doc "Diagramas de flujo por rol — ConectaSV".
- Reportes de avance y registros de horas: [`reportes/`](../../).
