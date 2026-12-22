# Registro de horas — ConectaSV

**Estudiante:** Allan Augusto Anduray Portillo
**Periodo:** martes 8 al miércoles 16 de diciembre de 2026
**Total:** 38 horas

| Día | Horas |
|---|---|
| Martes 8 de diciembre | 5 |
| Jueves 10 de diciembre | 6 |
| Viernes 11 de diciembre | 6 |
| Lunes 14 de diciembre | 9 |
| Martes 15 de diciembre | 10 |
| Miércoles 16 de diciembre | 2 |
| **Total** | **38** |

---

## Martes 8 de diciembre — 5 horas

**Preparación de la presentación a los revisores**

| Actividad | Horas |
|---|---|
| Recorrido completo de la plataforma con las cuentas de demostración de los tres roles (estudiante, empresa y administrador) para revisar cada flujo antes de presentarlo. | 1.5 |
| Corrección de detalles encontrados en el recorrido; entre ellos, el aviso de empresas pendientes de aprobación del panel de administración quedó alineado con su botón "Revisar". | 1 |
| Preparación de la presentación: orden de la demostración, cuentas a usar en cada parte y puntos a explicar de cada módulo. | 1.5 |
| Pruebas automáticas (104 en total, todas aprobadas) y revisión final en el navegador. | 1 |

## Jueves 10 de diciembre — 6 horas

**Plan de trabajo a partir de la revisión y menú lateral**

| Actividad | Horas |
|---|---|
| Análisis de las observaciones de la revisión (cambios en ofertas, fechas, menú lateral, seguridad de la sesión, roles dentro de la empresa, entrevistas y calendario). | 1.5 |
| Orden de trabajo por fases (ajustes rápidos, cimientos, proceso de selección, servicio social y funciones transversales) y documentación de las decisiones tomadas. | 1.5 |
| Menú lateral que se puede ocultar en los tres roles: queda solo con iconos, muestra el nombre al pasar el cursor y recuerda la preferencia en el navegador. | 2 |
| Pruebas manuales del menú en los tres roles y en pantallas pequeñas. | 1 |

## Viernes 11 de diciembre — 6 horas

**Fechas de ofertas, duplicar ofertas y plan de la sesión segura**

| Actividad | Horas |
|---|---|
| Validación de fechas en las ofertas (fecha límite, inicio y fin relacionadas entre sí y con límites razonables) y en las entrevistas, tanto en los formularios como en el servidor. | 2 |
| Opción para duplicar una oferta; una oferta cerrada y vencida ya no se edita ni se reabre, para no mezclar candidatos de dos convocatorias. | 1.5 |
| Ajuste de la prueba de los datos de demostración para que no dependa de la configuración del equipo. | 0.5 |
| Investigación y plan para pasar la sesión a una cookie segura: funcionamiento con el frontend, protección contra falsificación de peticiones (CSRF) y cambios necesarios en el servidor. | 1.5 |
| Pruebas automáticas (106 en total, todas aprobadas) y pruebas manuales. | 0.5 |

## Lunes 14 de diciembre — 9 horas

**Sesión segura, roles y permisos, perfiles e Inicio del estudiante**

| Actividad | Horas |
|---|---|
| La sesión deja de guardarse en el navegador como un token visible y pasa a una cookie `httpOnly`, que el código de la página no puede leer, con protección CSRF. Al cambiar la contraseña o suspender una cuenta se cierran sus sesiones en todos los dispositivos. | 2 |
| Roles dentro de cada empresa: roles fijos (Propietario y Miembro), roles propios y permisos por pantalla y acción, verificados por el servidor en cada acción. | 1.5 |
| Pantalla "Equipo" de la empresa con tres pestañas: miembros (asignar rol, desactivar), roles (lista y matriz de permisos editable) e invitaciones (elegir el rol con el que entra la persona). Nadie da permisos que él mismo no tiene. | 1.5 |
| Detalle de empresa en el panel de administración: datos, miembros y roles; crear y editar roles, cambiar el rol de un miembro, activarlo o desactivarlo y transferir la propiedad. | 1 |
| Edición de perfiles para todos los usuarios (nombres, correo y contraseña); el estudiante edita su "Sobre mí", intereses y hasta 20 habilidades, y la empresa su descripción y ubicación. | 1 |
| Nueva pantalla "Inicio" del estudiante: próximas entrevistas, ofertas recomendadas, las que cierran en 7 días, resumen de postulaciones y lo que le falta a su perfil. | 1 |
| Reporte semanal de avance #2. | 0.5 |
| Pruebas automáticas (129 en total, todas aprobadas) y pruebas manuales en el navegador. | 0.5 |

## Martes 15 de diciembre — 10 horas

**Entrevistas, filtros y nuevo diseño de la plataforma**

| Actividad | Horas |
|---|---|
| Pestaña "Entrevistas" de la empresa: varias entrevistas por candidato (virtual o presencial), reprogramar y cancelar con motivo, estado "En proceso" cuando ya pasó la última entrevista, apuntes de los entrevistadores con puntuación y permisos propios en los roles. Correo al estudiante al agendar, reprogramar o cancelar. | 3 |
| Barra de filtros común (buscador, filtros con conteos y "Filtros activos") en las listas de los tres roles, y paginación que se adapta al alto de la pantalla. | 1.5 |
| Nuevo diseño a partir de las plantillas: ventanas emergentes centradas con un formato único, listas unificadas en las que cada fila abre su detalle, y títulos sin repetir. El formulario de ofertas quedó en dos columnas para no tener que desplazarse. | 2.5 |
| Calendario en los tres roles (vista de mes y de año, con la agenda del día) y una versión pequeña en cada pantalla de inicio. Muestra entrevistas, cierres de postulación e inicio y fin de ofertas. | 1.5 |
| Ajustes pedidos durante la revisión del diseño: entrevistas agrupadas en acordeón (primero las por realizar), filtro para ocultar candidatos con proceso terminado y corrección de detalles visuales. | 1 |
| Pruebas automáticas (148 en total, todas aprobadas) y pruebas manuales en el navegador con los tres roles. | 0.5 |

## Miércoles 16 de diciembre — 2 horas

**Revisión de avances #9**

| Actividad | Horas |
|---|---|
| Presentación del avance a los revisores: entrevistas, filtros y paginación de las listas, nuevo diseño de ventanas y listas, y calendario (con la propuesta provisional del calendario del administrador para recibir comentarios). | 1.5 |
| Registro de las observaciones de los revisores para planificar los siguientes cambios. | 0.5 |
