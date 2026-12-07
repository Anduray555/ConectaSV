# Estado del proyecto

> Este archivo es el punto de partida de cada sesión. Lo lee `/inicio` y lo actualiza `/cierre`.
> Viaja con git: al terminar en un equipo, commit + push; al empezar en otro, `git pull`.

**Última actualización:** 2026-12-07, tarde (PC de escritorio)
**Próxima presentación a revisores:** martes 2026-12-08, en la **laptop**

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
- Contexto entre sesiones: `CLAUDE.md`, `docs/contexto/`, `/inicio` y `/cierre` (1e7e6f9).

Verificado el 2026-12-07: 104 tests pasan; `pnpm lint` y `pnpm build` OK; postulaciones, Explorar,
Candidatos, KPIs y los datos demo probados en el navegador. Todo está subido a GitHub.

## Hecho, pendiente de commit

Nada. (El registro de horas del 2026-12-07 va en el commit de cierre; sus horas son una
propuesta: revisarlas antes de entregarlo.)

## Siguientes pasos (en orden)

1. **Preparar la laptop para la presentación del martes:** `git pull`, `php artisan migrate`
   (tabla `applications` nueva), agregar `DEMO_PASSWORD` al `.env` y correr
   `php artisan db:seed --class=DemoSeeder`. Levantar Mailpit si se van a mostrar los correos.
   En la PC de escritorio los datos demo están creados con una contraseña al azar: si se usan aquí,
   poner `DEMO_PASSWORD` y volver a correr el seeder.
2. Proyectos y documentos de horas sociales (lo principal que pidieron los revisores): solo la
   empresa edita el proyecto, sube adjuntos para el estudiante, modelo de documentos de la
   plataforma y formato propio del estudiante si la universidad no acepta el modelo. Hoy
   "Documentos SS" es solo frontend. Requiere preguntas de producto antes.
3. Seguimiento de candidatos seleccionados (bitácoras y evidencias) para práctica y servicio social.
4. Mensajes entre empresa y estudiante (hoy la pantalla existe sin backend).
5. Correo asíncrono con cola (los correos de postulaciones y de revisión de empresas hacen esperar
   unos segundos; con Mailpit apagado, ~5 s).
6. Auth con cookies httpOnly en vez de `localStorage`.
7. Lazy-load del panel admin (el bundle de Ant Design pesa ~1.3 MB).
8. Pantalla de admin para suspender ofertas (el estado "Suspendida" ya existe en el backend).
9. Rediseñar los filtros para que ocupen menos espacio (idea de UX de los revisores).

## Trabajo a medias

Nada.

## Referencias

- Cambios pedidos por los revisores: [`Detalles que debo de cambiar para e.md`](../../Detalles%20que%20debo%20de%20cambiar%20para%20e.md)
  y la nota de Obsidian "Apuntes Darunay/ConectaSV/Revisión 4-12-2026.md". Ya resueltos: enlace de
  entrevista, intereses al registrarse, Explorar ordenado por intereses y compatibilidad, ocultar
  "Documentos SS" a quien no busca horas sociales.
- Diagramas de flujo por rol y BD preliminar: Claude Doc "Diagramas de flujo por rol — ConectaSV".
- Reportes de avance y registros de horas: [`reportes/`](../../reportes/).
