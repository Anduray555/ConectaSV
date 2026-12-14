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

## Postulaciones

Decididas el 2026-12-07.

- **Postular:** con el perfil más un mensaje opcional (máx. 1000 caracteres). Cualquier tipo de
  oferta, sin compatibilidad mínima. Una postulación por oferta; quien se retira no vuelve a postular.
- **Flujo:** Pendiente → En revisión (automático al abrirla la empresa) → Entrevista →
  Seleccionado / Rechazado. Se pueden saltar pasos. Seleccionado y Rechazado son definitivos.
  Retirado lo pone el estudiante mientras siga en proceso. En la UI se dice "Seleccionado".
- **Cupos:** seleccionar usa un cupo; al llegar a 0 la oferta se cierra sola y los demás candidatos
  quedan como están. No se selecciona sin cupos libres. Una oferta cerrada o vencida no recibe
  postulaciones nuevas, pero las existentes se siguen gestionando.
- **Entrevista:** enlace y fecha obligatorios, nota opcional. El estudiante solo la ve. La fecha,
  en el futuro y a más tardar en 6 meses (desde el 2026-12-12).
- **Visibilidad:** la empresa ve el correo del estudiante solo desde la entrevista. El motivo de
  rechazo es opcional y lo ve el estudiante. Quién puede cambiar el estado lo decide su rol ("Cambiar estado" en Candidatos).
- **Correos:** al estudiante en entrevista, seleccionado y rechazado. A la empresa, ninguno.

## Estudiante

- **2026-12-07:** "Documentos SS" solo aparece en el menú si el estudiante marcó interés en
  Servicio Social (pedido de los revisores).
- **2026-12-07:** "Mis postulaciones" abre con el filtro "Todas".
- **Inicio** (2026-12-15): pantalla principal del estudiante y a donde llega al iniciar sesión.
  Tarjetas: próximas entrevistas, recomendadas (4 de mayor interés/compatibilidad), las compatibles
  que cierran en 7 días, conteo de postulaciones por estado con últimas novedades, y "Completa tu
  perfil" (foto, "Sobre mí", 5+ habilidades; desaparece cuando está todo). Explorar ya no tiene el
  banner de saludo.

## KPIs de empresa

- **2026-12-06:** el dashboard solo muestra datos reales. Estudiante compatible = estudiante activo
  con ≥50 % de los tags de alguna oferta publicada.
- **2026-12-07:** con las postulaciones se agregaron aplicantes (activos, por revisar, seleccionados)
  y entrevistas próximas; "vacantes abiertas" cuenta los cupos libres.

## Datos de demo

- **2026-12-07:** `DemoSeeder` aparte de `db:seed`, con cuentas `*.demo` y contraseña
  `DEMO_PASSWORD` del `.env` (no va en git). Tamaño mediano: 4 empresas aprobadas + 1 pendiente,
  11 estudiantes, 12 ofertas y 22 postulaciones, con una cuenta protagonista por rol.
