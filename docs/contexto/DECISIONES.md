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
- **Permisos:** el owner y los reclutadores activos editan cualquier oferta de su empresa. Se guarda
  quién la creó.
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
  - Equipo: invitar y desactivar miembros · asignar roles · crear, editar y borrar roles.
  - Documentos SS y Mensajes se agregan cuando existan esas pantallas.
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
- **Admin:** página de detalle de empresa (datos a un lado; roles y miembros al otro), CRUD de
  roles de esa empresa, cambiar el rol de un miembro, transferir el owner a otro miembro y
  activar/desactivar miembros.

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
  rechazo es opcional y lo ve el estudiante. Los reclutadores tienen los mismos permisos que el owner.
- **Correos:** al estudiante en entrevista, seleccionado y rechazado. A la empresa, ninguno.

## Estudiante

- **2026-12-07:** "Documentos SS" solo aparece en el menú si el estudiante marcó interés en
  Servicio Social (pedido de los revisores).
- **2026-12-07:** "Mis postulaciones" abre con el filtro "Todas".

## KPIs de empresa

- **2026-12-06:** el dashboard solo muestra datos reales. Estudiante compatible = estudiante activo
  con ≥50 % de los tags de alguna oferta publicada.
- **2026-12-07:** con las postulaciones se agregaron aplicantes (activos, por revisar, seleccionados)
  y entrevistas próximas; "vacantes abiertas" cuenta los cupos libres.

## Datos de demo

- **2026-12-07:** `DemoSeeder` aparte de `db:seed`, con cuentas `*.demo` y contraseña
  `DEMO_PASSWORD` del `.env` (no va en git). Tamaño mediano: 4 empresas aprobadas + 1 pendiente,
  11 estudiantes, 12 ofertas y 22 postulaciones, con una cuenta protagonista por rol.
