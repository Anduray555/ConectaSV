# Decisiones de producto

> Reglas que decidió el equipo. Antes de cambiar una, preguntar. `/cierre` agrega las nuevas.

## Empresas

- **2026-12-06:** una empresa nueva queda *pendiente* hasta que un admin la aprueba. Lo pidió el
  revisor Marcos el 2026-12-04, y reemplaza la decisión del 2026-11-18 de publicar sin verificación.
- Una empresa rechazada corrige sus datos y vuelve a quedar pendiente.
- Si se elimina al owner, el miembro más antiguo (activo primero) pasa a ser owner. Si no queda
  nadie, la empresa se borra.
- **2026-12-07:** una empresa que se queda sin miembros (p. ej. usuarios borrados directo en la
  base) deja de mostrar sus ofertas a los estudiantes al momento, y la limpieza la borra cada hora.

## Ofertas

Decididas el 2026-12-06.

- **Campos extra:** modalidad (presencial / híbrido / remoto), ubicación (departamento + municipio;
  remoto no lleva) y salario o ayuda económica (servicio social no lleva pago). No hay campo de
  requisitos: las habilidades son tags.
- **Horas:** empleo lleva horas por semana. Práctica y servicio social llevan total de horas
  (horas por semana opcional) y fecha de fin obligatoria.
- **Fechas:** periodo (inicio y fin) más una fecha límite de postulación, que debe ser ≤ inicio.
  Al vencer la fecha límite, la oferta se cierra sola.
- **Estados:** Borrador → Publicada → Cerrada, y se puede reabrir. "Suspendida" solo la pone un
  admin (todavía no hay pantalla de admin para suspender). Solo se eliminan los borradores.
- **Empresa pendiente:** puede crear borradores; solo una empresa aprobada publica.
- **Permisos:** desde el 2026-12-14 dependen del rol interno (ver [Roles de empresa](#roles-de-empresa)):
  ver, borradores, publicar y eliminar por separado. Se guarda quién creó la oferta.
- **Explorar:** muestra las ofertas publicadas a las que el estudiante aún no postuló (desde el
  2026-12-07; las postuladas, incluso retiradas, solo se ven en "Mis postulaciones"). Orden: primero los tipos que le interesan al
  estudiante, luego por compatibilidad, luego las más recientes. No se filtra por carrera, solo
  por tags.
- **2026-12-12, límites de fechas** (revisión del 2026-12-09, "validar fechas y horas"): fecha
  límite e inicio a más tardar en un año; el periodo dura como máximo 3 años; año de 4 cifras.
  Valores elegidos por Claude para atajar errores de dedo: se pueden ajustar.
- **Compatibilidad:** % de los tags de la oferta que tiene el estudiante.
- **2026-12-12, reabrir vs. duplicar** (revisión del 2026-12-09: reabrir mezclaba candidatos de
  convocatorias distintas):
  - **Reabrir** solo mientras no haya vencido la fecha límite: es la misma convocatoria.
  - Una cerrada y vencida es una convocatoria terminada: **no se edita ni se reabre**.
  - **Duplicar** abre el formulario de "Nueva oferta" con los datos copiados y las fechas vacías
    (periodo y fecha límite), con un aviso para revisar la información. La copia se crea al
    guardarla (borrador o publicada), sin candidatos. Está en cualquier oferta no suspendida,
    para usarla también como plantilla.
  - La oferta original no se oculta: queda Cerrada con sus candidatos (y luego su seguimiento y
    documentos SS), visible en el filtro de cerradas de "Mis Ofertas".
- **Cupos:** ver Postulaciones.

## Roles de empresa

Especificación del usuario: nota de Obsidian "Apuntes Darunay/ConectaSV/Especificaciones de
funciones/Roles.md" (entregada el 2026-12-14). Decisiones tomadas con él ese día:

- **Rol global** de la cuenta: owner (quien registró la empresa) o miembro. **Roles internos:** cada
  empresa nace con "Owner" (todo) y "Miembro" (sin rol asignado: solo ver Dashboard y Perfil de
  empresa, no crea ni modifica nada). Ambos son fijos, no se editan ni se borran.
- **Permisos por pantalla** (lista aprobada):
  - Dashboard y Perfil de empresa (ver): todos.
  - Perfil de empresa: editar datos y logo.
  - Mis Ofertas: ver · crear y editar borradores · publicar, cerrar y reabrir · eliminar borradores.
  - Candidatos: ver · cambiar estado (entrevista, seleccionar, rechazar).
  - Documentos SS: ver documentos · generar y cargar documentos.
  - Mensajes: ver conversaciones · enviar mensajes.
  - Equipo: invitar y desactivar miembros · asignar roles · crear, editar y borrar roles.
  - Los roles que ya existían recibieron los permisos de Documentos SS y Mensajes (antes los veía
    todo miembro con rol), para que nadie perdiera acceso.
- **Regla (pedida el 2026-12-15):** toda pantalla o función nueva de empresa se agrega con sus
  permisos para los roles: `CompanyPermission` (constantes, `GROUPS`, `REQUIRES`), la ruta con
  `company.can`, `utils/permisos.js` (y su `REQUIERE`) y el menú o los botones que dependan de ellos.
- **Borrador → publicar:** solo con permisos separados (el Jr. guarda borradores; quien tenga
  "publicar" los ve en Mis Ofertas › Borradores y los publica). Sin estado "En revisión".
- **Alcance:** con permiso de ver, se ve todo lo de la empresa (no solo lo propio).
- **Equipo delegable:** los permisos de Equipo se pueden dar a otros roles. Regla de seguridad:
  nadie da permisos que él mismo no tiene, ni toca al owner ni su propio rol.
- **Invitar:** se puede elegir el rol al invitar (opcional; si no, entra como Miembro).
- **Miembro sin rol:** aviso al owner (y a quien asigne roles) de que hay miembros sin rol, y aviso
  al miembro de que espere su rol. Por ahora como avisos en el dashboard; pasan a Notificaciones
  cuando exista ese módulo.
- **Borrar un rol** que tiene miembros: no se permite hasta reasignarlos.
- **Reclutadores existentes** (rol "recruiter" de antes): pasan a Miembro y el owner les asigna rol.
- **Admin:** página de detalle de empresa con pestañas "Información y miembros" y "Roles" (para que
  cada vista quepa sin desplazarse), CRUD de roles de esa empresa, cambiar el rol de un miembro,
  transferir el owner a otro miembro y activar/desactivar miembros. La lista "Revisión de Empresas"
  abre con el filtro "Todas"; el aviso de pendientes del panel enlaza con el filtro "Pendientes".
- **Pantalla de roles** (empresa y admin, 2026-12-14): lista de roles a la izquierda (con buscador;
  Propietario y Miembro aparecen como fijos, solo lectura) y el rol elegido a la derecha, editable en
  el lugar con una matriz de permisos por pantalla (casilla "Todo" por fila). Sin modales. Rol con
  descripción opcional, Duplicar, y al crear se puede partir de una plantilla.
- **Aviso de rol** (esperar rol / hay miembros sin rol): solo en el Dashboard de empresa.

## Edición de perfiles (2026-12-15)

- **Cualquier usuario** (estudiante, miembro de empresa, admin) edita en su perfil: nombres y
  apellidos, correo y contraseña. El miembro de empresa también su teléfono.
- **Correo y contraseña** piden la contraseña actual y cierran las sesiones en otros dispositivos
  (la del navegador actual sigue abierta).
- **Estudiante:** edita "Sobre mí" (nuevo, opcional, 500 caracteres), intereses (al menos uno) y
  habilidades (hasta **20**; antes 10). Universidad, carrera y carné **no** se editan desde el perfil.
- **Empresa** (permiso "Editar datos y logo"): nombre, sector, sitio web, teléfono, "Sobre la
  empresa" (nuevo, opcional, 1000 caracteres, lo ve el estudiante en el detalle de la oferta) y
  ubicación (departamento del catálogo de ofertas + municipio). Se quitaron del formulario los
  campos que no existían (correo RRHH, tamaño, varios sectores).
- Una empresa aprobada **sigue aprobada** aunque cambie su nombre o sector.

## Sesión y autenticación

- **2026-12-14:** sesión con cookie httpOnly (Sanctum en modo SPA), no token en `localStorage`.
  El usuario pidió "la opción más segura":
  - Mismo origen: Vite reenvía `/api` y `/sanctum` al backend (`vite.config.js`). En producción el
    servidor web debe servir frontend y `/api` en el mismo dominio, con `SESSION_SECURE_COOKIE=true`.
  - Solo el origen de `FRONTEND_URL` recibe sesión (`sanctum.stateful`). Login, registro y aceptar
    invitación desde otro origen responden 400 (middleware `spa.session`).
  - CSRF: cookie `XSRF-TOKEN` + cabecera `X-XSRF-TOKEN` (axios lo hace solo).
  - Sesiones en la tabla `sessions` (`SESSION_DRIVER=database`), cifradas. Al suspender una cuenta
    o restablecer la contraseña se borran todas (`AuthSession::endAll`).
  - Ya no se emiten tokens Bearer; la migración borró los que existían (todos iniciaron sesión de nuevo).
- **Sin cierre por inactividad** por ahora (`session.lifetime` = 1 año, fijo en `config/session.php`)
  y **sin "Recordarme"**. Si se cambia, es en ese archivo.

## Frontend

- **2026-12-12:** se sigue igual con Ant Design (solo en pantallas nuevas o que se toquen). La
  migración completa empieza **solo cuando el usuario lo indique con un mensaje**, aunque los
  revisores la pidan.

- **Filtros de empresa** (2026-12-15, inspirados en la "opción 2" de `ideas_de_context_filters_conectasv.html`):
  componente `BarraFiltros` en Candidatos, Entrevistas, Mis Ofertas y
  Documentos SS. Buscador + un botón por faceta que abre su lista con conteos + fila "Filtros
  activos" con ✕ y "Limpiar todo". Facetas en la URL (`useFiltrosUrl`); el buscador no.
  - **Candidatos agrupados por oferta** (2026-12-27): la pantalla lista las ofertas (sin borradores,
    publicadas primero) con su número de candidatos y cuántos están sin revisar; clic en una abre su
    panel de candidatos en la misma pantalla (`?oferta=`, "← Volver a las ofertas" o Atrás). Excepción
    a "clic en la fila = modal": el modal queda para el detalle del candidato. Filtros de la lista:
    buscador por título, estado y tipo; los de abajo van dentro del panel. Sin elegir estado no se
    muestran las cerradas (se ven marcando "Cerrada"). Sin "Ver ofertas" se listan solo las ofertas
    con postulaciones, sin fecha.
  - Candidatos: buscador (nombre o carrera), estado (varios; sin elegir = todos menos
    retirados), universidad (varias; salen todas las registradas, con 0 si no hay candidatos) y
    compatibilidad mínima (50/70/80/100 %).
  - Entrevistas: buscador, oferta y situación (varias). Mis Ofertas: buscador por título, estado,
    tipo y modalidad (varios). Documentos SS: buscador y avance del expediente.
  - Los conteos de cada faceta aplican los demás filtros, no el suyo. Se filtra en el navegador.
  - El componente vive en `components/dashboard/BarraFiltros.jsx` y también se usa en estudiante
    (Explorar: buscador + tipo; Mis postulaciones: buscador + situación + estado) y admin
    (Usuarios: buscador + rol + estado; Empresas: buscador + estado; Soporte: buscador + estado +
    usuario). En admin el buscador consulta al servidor tras 350 ms sin escribir.
  - Sin barra: Mensajes (solo un buscador dentro de la lista de chats) y Catálogos del admin.
- **Roles** (Equipo y detalle de empresa del admin, 2026-12-27): la pantalla ocupa el alto disponible y
  solo se desplaza la matriz "Permisos por pantalla", con su encabezado fijo; el nombre del rol y Guardar
  quedan siempre a la vista. En ventanas de 1000 px o menos (una columna) o muy bajas sigue además el
  scroll de la página; el encabezado de la matriz queda fijo en cualquier ancho.
- **Paginación de todas las listas** (2026-12-15): se adapta al alto de la pantalla (las filas que
  caben sin scroll, contando la paginación), va solo abajo y se oculta si todo cabe en una página.
  Se recalcula al cambiar el tamaño de la ventana; vuelve a la página 1 al cambiar un filtro.
  Aplica a Candidatos, Entrevistas, Mis Ofertas, Documentos SS, Equipo (miembros, invitaciones y
  roles), Explorar, Mis postulaciones, Usuarios y Empresas del admin (el servidor pagina, máx. 50),
  detalle de empresa y Catálogos. Sin paginar: Inicio (resúmenes con tope), Mensajes y Soporte
  (listas con su propio scroll).
  La paginación deja libre la esquina derecha para que el botón del chatbot no la tape.
- **Cambios estéticos del 2026-12-15** (nota de Obsidian "Cambios a realizar/15-12-2026.md" y las
  plantillas `modal_nueva_oferta_mejorado`, `mis_postulaciones_lista_unificada` y `calendario` en HTML):
  - **Títulos:** cada pantalla deja solo el título de la barra superior; no repite título ni
    descripción en el contenido. Los saludos (Inicio, Dashboard) y el nombre en páginas de detalle
    sí se quedan. Conteos y botones ("+ Nueva oferta") pasan a la barra de la lista.
  - **Fuentes y colores:** se copia solo la estructura de las plantillas; siguen Inter y el azul actual.
  - **Modales:** todos centrados con la plantilla `ModalApp` (icono + título + descripción, cuerpo
    con scroll, pie con "Cancelar" a la izquierda y acciones a la derecha). Ya no hay paneles
    laterales (Drawer). Formularios largos por secciones; el de oferta en dos columnas para caber sin
    scroll en 1366×768, con íconos de modalidad y ubicación, y las habilidades elegidas como etiquetas
    debajo del buscador. En Detalle del candidato, invitar a entrevista o rechazar abre el formulario
    a la derecha.
- **Ajustes de diseño del 2026-12-16:**
  - **Barra superior:** Mensajes salió del menú lateral de estudiante y empresa; ahora es un icono
    (con el globo de no leídos) a la izquierda del selector de perfil. En empresa solo lo ve quien
    tiene el permiso de ver mensajes. **Perfil Empresa** salió del menú lateral y va en el menú del
    selector, debajo de "Ver perfil".
  - **Detalle del candidato (Candidatos):** dos columnas fijas; el mensaje del estudiante a la
    derecha y debajo los formularios de invitar o rechazar.
  - **Detalle de la postulación (estudiante):** dos columnas; a la izquierda la oferta, con el estado
    como insignia junto al tipo (sin fila "Estado" ni título "La oferta"); a la derecha las entrevistas
    y su mensaje. Las habilidades de la oferta que el estudiante tiene salen en verde, como en el
    detalle del candidato.
  - **Listas:** todas con la lista unificada (`ListaUnificada` + `FilaLista`): filtros, filas y
    paginación en una sola superficie; **filas de alto fijo**, la misma cantidad por página (según el
    alto de la pantalla) y la última página conserva el alto. **Clic en una fila = detalle en modal.**
    Las tablas también pasaron a filas (Usuarios, Empresas, Catálogos, miembros), y Explorar dejó la
    cuadrícula de tarjetas. Excepciones: Empresas del admin abre un modal rápido (aprobar/rechazar)
    con "Abrir empresa" a su página (roles y miembros no caben en un modal); en Universidades el clic
    elige la universidad y muestra sus carreras; Documentos SS (aún de ejemplo) solo perdió el título.
## Calendario

- **2026-12-15:** pantalla "Calendario" en el menú de los tres roles (mes o año + agenda del día) y
  una versión pequeña en Inicio, Dashboard de empresa y Panel admin.
- **2026-12-27:** el calendario ocupa justo el alto de la pantalla, sin scroll de la página, en los tres
  roles (menos en celular). Los días se achican con la ventana (dos eventos por día o uno, y "+N") y con
  muchos eventos solo se desplaza la agenda del día.
- **Solo eventos automáticos** (sin eventos personales ni "Agendar evento"): entrevistas, cierre de
  postulaciones, inicio y fin de ofertas.
  - Estudiante: sus entrevistas no canceladas; la fecha límite de las ofertas a las que postuló
    mientras siga en proceso; inicio y fin de las ofertas donde lo seleccionaron.
  - Empresa: entrevistas (con "Ver entrevistas") y fecha límite, inicio y fin de sus ofertas
    publicadas o cerradas (con "Ver ofertas"). **Sin permiso propio:** la pantalla se ve con
    cualquiera de esos dos permisos y cada tipo de evento depende del suyo.
  - Admin: **provisional**, para pedir feedback a los revisores: cierres e inicios de las ofertas
    publicadas de la plataforma. Lo dice un aviso en la pantalla.
- Clic en un evento de la agenda: va a la pantalla donde se gestiona (Mis postulaciones, Entrevistas
  o Mis Ofertas).

## Postulaciones

Decididas el 2026-12-07.

- **Postular:** con el perfil más un mensaje opcional (máx. 1000 caracteres). Cualquier tipo de
  oferta, sin compatibilidad mínima. Una postulación por oferta; quien se retira no vuelve a postular.
- **Flujo:** Pendiente → En revisión (automático al abrirla la empresa) → Entrevista → En proceso
  (automático, ver [Entrevistas](#entrevistas)) → Seleccionado / Rechazado. Se pueden saltar pasos.
  Seleccionado y Rechazado son definitivos.
  Retirado lo pone el estudiante mientras siga en proceso. En la UI se dice "Seleccionado".
- **Cupos:** seleccionar usa un cupo; al llegar a 0 la oferta se cierra sola y los demás candidatos
  quedan como están. No se selecciona sin cupos libres. Una oferta cerrada o vencida no recibe
  postulaciones nuevas, pero las existentes se siguen gestionando.
- **Entrevista:** ver [Entrevistas](#entrevistas) (desde el 2026-12-15 tiene su propia pestaña).
- **Visibilidad:** la empresa ve el correo del estudiante solo desde la entrevista. El motivo de
  rechazo es opcional y lo ve el estudiante. Quién puede cambiar el estado lo decide su rol ("Cambiar estado" en Candidatos).
- **Correos:** al estudiante en entrevista, seleccionado y rechazado. A la empresa, ninguno.
- **Orden en Candidatos:** de mayor a menor compatibilidad; a igual compatibilidad, la más reciente
  (2026-12-15). En el filtro de oferta solo salen las publicadas (y la de la URL si viene de Mis Ofertas).

## Entrevistas

Especificación del usuario: nota de Obsidian "Apuntes Darunay/ConectaSV/Especificaciones de
funciones/Entrevista.md" (entregada el 2026-12-15), más estas respuestas del mismo día:

- **Varias entrevistas por postulación** (RR. HH., especialista, jefe...), en la tabla `interviews`.
  Cada una: modalidad **virtual** (enlace obligatorio) o **presencial** (ubicación obligatoria, texto),
  fecha en el futuro y a más tardar en 6 meses, nota opcional para el estudiante. Las que existían
  pasaron como virtuales.
- **Primera entrevista:** solo desde Candidatos, con "Cambiar estado" de Candidatos. Las siguientes,
  desde la pestaña Entrevistas.
- **Pestaña Entrevistas:** primero las por realizar (la más próxima arriba) y después las anteriores
  (la más reciente arriba). Filtros: buscador por nombre, oferta, situación y **Candidato** (estado de
  la postulación). **Sin elegir estado no se muestran las de candidatos seleccionados, rechazados ni
  retirados** (proceso terminado); se ven marcándolos en el filtro (2026-12-15).
  ~~Dos vistas con "Volver a la lista"~~: desde el 2026-12-15 el detalle del candidato es un modal
  ancho; desde el 2026-12-16, con las entrevistas y debajo los apuntes en la columna derecha.
- **Rediseño de la pestaña** (2026-12-28, plantilla `entrevistas_mejorada_conectasv` del usuario):
  - Grupos **Próximas** y **Anteriores**, la próxima con la fecha resaltada, y en cada fila un botón (Unirse, Ver
    apuntes o Ver detalle) y un menú ⋮ (detalle, enviar mensaje, agendar otra, reprogramar, cancelar) según permisos.
  - Botón **"Agendar entrevista"**: solo a candidatos en etapa de entrevistas. La primera sigue dándose desde Candidatos.
  - Selector **Lista | Calendario**: el calendario muestra solo entrevistas y respeta los filtros.
  - Tarjetas **Hoy, Esta semana** (lunes a domingo, solo por realizar) y **Por decidir** (candidatos "En proceso"); al
    hacer clic filtran la lista. Filtro nuevo "Fecha".
  - "En 25 min", "Hoy" y "Mañana" en las cercanas. "Unirse" sigue disponible la primera hora después de empezar
    (elegido por Claude: la entrevista no guarda duración).
- **Detalle del candidato en Entrevistas** (2026-12-29, plantilla `modal_detalle_candidato_submodales` del usuario;
  reemplaza las dos columnas del 2026-12-16):
  - Cabecera con la persona y su estado, franja de datos, pestañas **Entrevistas, Apuntes y Perfil**, y en el pie solo
    Rechazar y Seleccionar.
  - Lo demás abre un **submodal** encima (`SubmodalCandidato`): detalle de una entrevista (con Unirse, Reprogramar y
    Cancelar), agendar otra, motivo del rechazo y apuntes. Al terminar o cerrarlo se vuelve al detalle.
  - La entrevista desde la que se abrió va resaltada. "Ver apuntes" de la lista abre directo esa pestaña.
  - Fecha y hora van en dos campos en todos los formularios de entrevista (`CampoFechaHora`).
  - El scroll va **solo en la lista** de cada pestaña; cabecera, franja, pestañas y botones quedan fijos.
- **Entrevistas en acordeón** (2026-12-15; desde el 2026-12-29 solo en Mis postulaciones) en los detalles de Entrevistas y Mis postulaciones (el
  estudiante, en la columna derecha con su mensaje): sin numerarlas; primero las por realizar (la más
  próxima primero), luego las demás (la más reciente primero); una abierta a la vez. En Entrevistas, al
  abrir una se ocultan las demás hasta cerrarla (todas empiezan cerradas); en Mis postulaciones empieza
  abierta la primera. **El detalle de Candidatos ya no muestra entrevistas** (2026-12-16): sería
  repetir la pestaña Entrevistas.
- **En proceso:** cuando llega la hora de la última entrevista pendiente, la postulación pasa sola a
  "En proceso" y ahí se queda hasta que la empresa decida. Si se agenda otra entrevista, vuelve a
  "Entrevista". El estudiante también ve "En proceso" (sin correo). Lo hace `interviews:mark-in-process`
  cada minuto y también cada pantalla al cargar.
- **Reprogramar y cancelar:** solo una entrevista que todavía no pasa. Cancelar lleva motivo opcional
  (lo ve el estudiante). Si no le queda ninguna otra entrevista (ni realizada ni pendiente), la
  postulación vuelve a **En revisión** y la siguiente se invita otra vez desde Candidatos (cambio del
  2026-12-15); si ya tuvo una realizada, queda En proceso. Una realizada no se toca: para otra, se
  agenda una nueva.
- **Correo y mensaje en el chat al estudiante** al agendar, reprogramar y cancelar. **Pendiente:** al reprogramar, también
  una notificación dentro de la app (pedida por el usuario; va con el módulo de Notificaciones).
- **Apuntes** (`candidate_notes`): varios por candidato, con autor, fecha y puntuación opcional de 1 a 5
  estrellas. Son del estudiante dentro de la empresa (se ven en todas sus postulaciones a ella, con
  la oferta de origen). El estudiante nunca los ve. Cada quien edita y borra solo los suyos; el owner
  puede borrar cualquiera. Se muestran en un Collapse (acordeón) en la pestaña Apuntes del candidato.
- **No se asigna entrevistador:** el autor de cada apunte ya dice quién entrevistó.
- **Permisos** (pantalla "Entrevistas" en la matriz de roles): Ver entrevistas · Agendar otra
  entrevista, reprogramar, cancelar y cambiar estado · Ver apuntes · Crear apuntes · Editar sus
  apuntes · Borrar sus apuntes. Los de apuntes requieren "Ver apuntes", y este "Ver entrevistas".
  Roles que ya existían: con "Ver candidatos" recibieron "Ver entrevistas"; con "Cambiar estado",
  todos los de Entrevistas.

## Seguimiento

Especificación del usuario: nota de Obsidian "Apuntes Darunay/ConectaSV/Especificaciones de
funciones/Seguimientos y Bitácoras.md" (entregada el 2026-12-16), más estas respuestas del mismo día.
Se programa en tres partes: 1) base (2026-12-16), 2) bitácora y 3) entregables y Gantt (2026-12-21). Las tres están hechas.

Parte 1, detalles que eligió Claude (sin confirmar con el usuario):
- `offers.tracking_type` = `time_log` | `deliverables`. Las ofertas de SS que ya existían quedaron
  con bitácora. En el formulario va en la columna derecha (en la izquierda ya no cabía sin scroll);
  con seleccionados se muestra como texto, no como botón deshabilitado.
- "Finalizado" sigue ocupando el cupo (como Seleccionado) y cuenta en el KPI de seleccionados.
- Estudiante: "Seguimiento" sale en el menú si marcó interés en Servicio Social **o si ya lo
  seleccionaron** en uno (ampliado el 2026-12-21; si no, no podría llevar su bitácora).

Decididas el 2026-12-21, al programar las partes 2 y 3 (**mandan sobre la lista de abajo**):
- **Bitácora:**
  - Un solo registro por fecha: una fecha ya registrada sale bloqueada en el calendario.
  - Se puede enviar un registro solo, además de todo el mes.
  - El estudiante edita sus borradores; la empresa no los ve hasta que los envía.
  - La empresa ve cuándo se hizo cada registro (fecha y hora).
  - **Temporal, para pruebas:** se permiten fechas futuras dentro del periodo del servicio.
- **Entregables:**
  - Una entrega se puede devolver con comentario y se conserva el **historial de versiones**.
  - Se entrega en cualquier momento; después de la fecha de fin queda marcada como **"Tardía"** (hora
    de El Salvador).
  - Una tarea con entregas se edita en todo **menos las horas**, y no se puede borrar.
  - El Gantt de la empresa es **general, con filtro por estudiante**.
  - Una oferta con tareas no puede bajar sus horas ni acortar su periodo dejando tareas fuera, ni
    cambiar de tipo de control.
  - Las fechas de dos tareas **sí pueden cruzarse** (una puede empezar mientras se desarrolla otra). Se
    probó bloquear cruces y huecos y el usuario lo deshizo el mismo día: no volver a proponerlo.
  - Una tarea nueva propone el inicio de la última registrada, y el calendario de fin abre en el mes
    del inicio.

- **Solo servicio social.** Empleos y prácticas no tienen Seguimiento por ahora.
- **Tipo de control por oferta:** Bitácora (control de tiempo) o Entregables. Se elige al crear la
  oferta de SS (lo ve el estudiante) y se puede cambiar mientras la oferta no tenga ningún
  seleccionado; después queda fijo. La oferta aparece en Seguimiento desde que se guarda (también
  como borrador), para que la empresa arme las tareas antes de seleccionar.
- **Estudiantes del seguimiento:** los de postulaciones "Seleccionado" de esa oferta.
- **Bitácora:** el estudiante registra en la app cada actividad (fecha, horas, actividad y evidencia
  opcional). Fecha entre el inicio de la oferta y hoy, horas en medios puntos, **máximo 12 h por
  día** sumando registros. Los registros se agrupan por mes y se envían a validar. La empresa valida
  uno a uno o **todos los del mes**; si no acepta uno, lo **devuelve con comentario** para que el
  estudiante lo corrija y reenvíe. Un registro validado ya no se edita.
- **Reporte mensual** (bitácora): PDF generado por la plataforma, solo cuando todos los registros del
  mes están validados. El estudiante lo descarga.
- **Entregables:** la empresa crea las tareas del proyecto (nombre, descripción, fecha inicio/fin
  dentro de las fechas de la oferta, horas equivalentes) en un modal. **La suma de horas no puede
  pasar de las horas totales de la oferta**; se muestra cuántas faltan por asignar. Las tareas son
  del proyecto (iguales para todos los seleccionados). El **estudiante sube su entrega** (archivo o
  enlace y comentario); la empresa la revisa y marca "Terminado", y ahí se suman las horas. Por tarea
  y estudiante: subir un reporte (archivo) o generarlo en PDF.
- **Gantt** en los proyectos con Entregables (empresa y estudiante), con el avance de cada estudiante.
- **Quién valida:** cualquier miembro con el permiso, en cualquier proyecto de la empresa (no hay
  responsable asignado).
- **Finalizar:** al completar las horas totales se avisa a la empresa, que confirma y pasa la
  postulación al estado nuevo **"Finalizado"** (ya no se registran horas ni entregas).
- **Reportes en PDF** con dompdf (dependencia nueva del backend).
- **Permisos** (pantalla "Seguimiento"): Ver seguimientos · Gestionar tareas · Validar horas y
  entregas · Generar y subir reportes. El rol "Reclutador" de demo recibe solo Ver.
- El estudiante tiene su pestaña Seguimiento: ve su avance, registra bitácora o sube entregas, y
  descarga los reportes.

## Mensajes

Decididas el 2026-12-28 (el usuario aceptó todas las recomendaciones):

- **Quién escribe primero:** solo la empresa, desde que existe la postulación, con "Enviar mensaje" en el detalle del
  candidato. El estudiante responde.
- **Una conversación por postulación.** Pasa a **solo lectura** al quedar rechazada, retirada o finalizada; con el
  seleccionado sigue abierta.
- **Empresa:** bandeja compartida, para todo miembro con "Ver conversaciones"; escribir pide "Enviar mensajes". El
  estudiante ve la empresa y el nombre de quien le escribió.
- **Invitación a entrevista** (pedido del 2026-12-28): al agendar cualquier entrevista (la primera o las siguientes) se
  envía también un mensaje en el chat con la oferta, fecha, hora, modalidad, enlace o lugar y nota. Sale a nombre de
  quien agenda, aunque su rol no tenga "Enviar mensajes", y abre el chat si no existía. **Reprogramar y cancelar**
  también envían su mensaje: los datos nuevos con la fecha anterior (si cambió), o la fecha cancelada con el motivo.
- **Solo texto** (2000 caracteres), sin editar ni borrar. Los adjuntos quedan para una segunda parte.
- **Indicadores:** contador de sin leer y "Visto". Sin "en línea" ni "escribiendo...".
- **Sin correo** por mensaje nuevo hasta el módulo de Notificaciones. **El admin no lee los chats.**
- **Respaldo sin Reverb** (2026-12-29): si no hay conexión en vivo, el navegador consulta cada 10 s con la pestaña a la vista.
- **Tiempo real con Laravel Reverb** (WebSockets propios, sin servicio externo). Los avisos no llevan el texto.

Detalles que eligió Claude (sin confirmar con el usuario):
- En la empresa el contador es **por persona** y también se limpia cuando un compañero responde. Al estudiante le sale
  "Visto" cuando lo abre cualquier miembro del equipo.
- Al entrar a Mensajes no se abre ningún chat solo, para no marcarlo como leído sin querer.

## Estudiante

- **2026-12-07:** "Documentos SS" solo aparece en el menú si el estudiante marcó interés en
  Servicio Social (pedido de los revisores).
- **2026-12-07:** "Mis postulaciones" abre con el filtro "Todas".
- **Inicio** (2026-12-15): pantalla principal del estudiante y a donde llega al iniciar sesión.
  Tarjetas: próximas entrevistas, recomendadas (4 de mayor interés/compatibilidad), las compatibles
  que cierran en 7 días, conteo de postulaciones por estado con últimas novedades, y "Completa tu
  perfil" (foto, "Sobre mí", 5+ habilidades; desaparece cuando está todo). Explorar ya no tiene el
  banner de saludo.
- ~~Tarjeta compacta de postulación~~ (2026-12-15): reemplazada el mismo día por la lista unificada
  (Frontend › Listas). La próxima entrevista va resaltada en la línea de datos de la fila; notas,
  historial y mensaje, en el modal de detalle.

## KPIs de empresa

- **2026-12-06:** el dashboard solo muestra datos reales. Estudiante compatible = estudiante activo
  con ≥50 % de los tags de alguna oferta publicada.
- **2026-12-07:** con las postulaciones se agregaron aplicantes (activos, por revisar, seleccionados)
  y entrevistas próximas; "vacantes abiertas" cuenta los cupos libres.

## Datos de demo

- **2026-12-07:** `DemoSeeder` aparte de `db:seed`, con cuentas `*.demo` y contraseña
  `DEMO_PASSWORD` del `.env` (no va en git). Tamaño mediano: 4 empresas aprobadas + 1 pendiente,
  11 estudiantes, 12 ofertas y 22 postulaciones, con una cuenta protagonista por rol.
