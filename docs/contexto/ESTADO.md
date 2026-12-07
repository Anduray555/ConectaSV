# Estado del proyecto

> Este archivo es el punto de partida de cada sesión. Lo lee `/inicio` y lo actualiza `/cierre`.
> Viaja con git: al terminar en un equipo, commit + push; al empezar en otro, `git pull`.

**Última actualización:** 2026-12-06, noche (PC de escritorio)
**Próxima presentación a revisores:** martes 2026-12-08

## Hecho y en commit

- Auth completo: registro, login/logout, `me`, recuperación de contraseña (0809efb).
- Perfiles de estudiante y empresa, tags del estudiante, invitaciones de reclutadores.
- Aprobación de empresas por el admin, con reenvío a revisión tras un rechazo (8f221ff).
- Admin: CRUD de usuarios (el usuario nuevo recibe un enlace para crear su contraseña) y
  catálogos (universidades → carreras, sectores, tags; solo se borra lo que nadie usa) (8f221ff).
- Asistente IA simulado en los tres dashboards, gráficas del admin, "Primeros pasos" de empresa.
- Si se elimina al owner de una empresa, hereda otro miembro; las empresas sin miembros se borran
  cada hora con `model:prune` (solo si corre `schedule:work`) y, mientras tanto, sus ofertas no
  se muestran a los estudiantes.
- **Ofertas** (1e7e6f9; reglas en [DECISIONES.md](DECISIONES.md#ofertas)):
  - API de empresa `company/offers`: CRUD y `PATCH /{id}/status` (publicar, cerrar, reabrir).
  - API de estudiante `GET /student/offers`, con % de compatibilidad.
  - Comando `offers:close-expired`, programado a diario a las 00:05 (en local: `php artisan schedule:work`).
  - Pantalla "Mis Ofertas" con Ant Design (formulario en panel lateral).
  - Explorar del estudiante con ofertas reales.
- **KPIs del dashboard de empresa** (1e7e6f9), en `GET /company/summary`:
  - ofertas activas, vacantes abiertas, estudiantes compatibles (≥50 %), cierran en 7 días;
  - gráfica de estudiantes compatibles por oferta;
  - las tarjetas de aplicantes, entrevistas y mensajes se quitaron hasta que existan las postulaciones.
- **Contexto entre sesiones** (1e7e6f9): `CLAUDE.md`, `docs/contexto/` y los comandos `/inicio` y `/cierre`.
- Registro de horas del 30-nov al 3-dic en `reportes/` (1e7e6f9).

Verificado el 2026-12-06: 93 tests pasan; `pnpm lint` y `pnpm build` OK; ofertas, Explorar y KPIs
probados en el navegador. Todo está subido a GitHub (`main` = `origin/main`).

## Hecho, pendiente de commit

Nada.

## Siguientes pasos (en orden)

1. Datos de demo para la presentación del martes, en el equipo con el que se vaya a presentar
   (cada equipo tiene su propia BD). En la PC de escritorio se borraron los usuarios en su momento;
   el admin se restauró con `AdminSeeder`, y hay datos reales del usuario (p. ej. la empresa
   "Cerbero's Empire" con una oferta) que no se deben tocar.
2. Postulaciones: el estudiante postula y la empresa aprueba; el cupo baja solo al aprobar.
   Agregar los KPIs de aplicantes al dashboard de empresa.
3. Seguimiento de candidatos (bitácoras y evidencias) para práctica y servicio social.
4. Auth con cookies httpOnly en vez de `localStorage`.
5. Lazy-load del panel admin (el bundle de Ant Design pesa ~1.3 MB).
6. Correo asíncrono (revisar una empresa tarda ~6 s por el envío del correo).
7. Pantalla de admin para suspender ofertas (el estado "Suspendida" ya existe en el backend).

## Trabajo a medias

Nada.

## Referencias

- Cambios pedidos por los revisores: [`Detalles que debo de cambiar para e.md`](../../Detalles%20que%20debo%20de%20cambiar%20para%20e.md)
  y la nota de Obsidian "Apuntes Darunay/ConectaSV/Revisión 4-12-2026.md".
- Diagramas de flujo por rol y BD preliminar: Claude Doc "Diagramas de flujo por rol — ConectaSV".
- Reportes de avance y registros de horas: [`reportes/`](../../reportes/).
