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
- **Compatibilidad:** % de los tags de la oferta que tiene el estudiante.
- **Cupos:** ver Postulaciones.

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
- **Entrevista:** enlace y fecha obligatorios, nota opcional. El estudiante solo la ve.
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
