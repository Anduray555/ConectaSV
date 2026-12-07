# Registro de horas — ConectaSV

**Estudiante:** Allan Augusto Anduray Portillo
**Periodo:** lunes 30 de noviembre al jueves 3 de diciembre de 2026
**Total:** 32 horas

| Día | Horas |
|---|---|
| Lunes 30 de noviembre | 8 |
| Martes 1 de diciembre | 8 |
| Miércoles 2 de diciembre | 8 |
| Jueves 3 de diciembre | 8 |
| **Total** | **32** |

---

## Lunes 30 de noviembre — 8 horas

**Aprobación de empresas por el administrador**

| Actividad | Horas |
|---|---|
| Estados de revisión de la empresa (pendiente, aprobada, rechazada) en la base de datos y en la API; una empresa nueva queda pendiente hasta que un administrador la revisa. | 2 |
| Pantalla "Revisión de Empresas" en el panel de administración: listado con filtros, aprobar o rechazar con motivo, y contador de empresas pendientes en el menú. | 2.5 |
| Aviso en el panel de la empresa mientras está en revisión o si fue rechazada; la empresa rechazada corrige sus datos y solicita una nueva revisión. | 2 |
| Pruebas automáticas del flujo de aprobación y pruebas manuales en el navegador. | 1.5 |

## Martes 1 de diciembre — 8 horas

**Gestión de usuarios del administrador y limpieza de empresas**

| Actividad | Horas |
|---|---|
| Crear y editar usuarios desde el panel de administración (estudiantes, empresas y administradores), con validaciones por tipo de cuenta. | 3 |
| Correo de bienvenida con un enlace para que el usuario nuevo cree su propia contraseña. | 1.5 |
| Vista de detalle del usuario y resumen del panel (usuarios y empresas por estado). | 1 |
| Si se elimina al propietario de una empresa, otro miembro hereda la propiedad; las empresas sin miembros se eliminan automáticamente cada día. | 1.5 |
| Pruebas automáticas y manuales. | 1 |

## Miércoles 2 de diciembre — 8 horas

**Catálogos del administrador y mejoras visuales**

| Actividad | Horas |
|---|---|
| Catálogo de universidades y sus carreras (selección en cascada universidad → carrera), con alta, edición y eliminación. | 2.5 |
| Catálogos de sectores de empresa y de tags; un registro solo se puede eliminar si nadie lo usa, y se explica por qué cuando no se puede. | 2 |
| Asistente de IA (ícono y panel) en los tres paneles; gráficas en el panel de administración. | 1.5 |
| Sección "Primeros pasos" en el panel de la empresa, encabezado de "Explorar" del estudiante y mensajes para pantallas sin datos. | 1 |
| Pruebas automáticas y manuales. | 1 |

## Jueves 3 de diciembre — 8 horas

**Módulo de ofertas e indicadores de la empresa**

| Actividad | Horas |
|---|---|
| Ofertas en el backend: tipo (empleo, práctica, servicio social), modalidad, ubicación, salario o ayuda, horas según el tipo (por semana o en total), periodo, fecha límite, vacantes y habilidades requeridas. Estados borrador → publicada → cerrada, con cierre automático al vencer la fecha límite. Solo las empresas aprobadas publican. | 3 |
| Pantalla "Mis Ofertas" de la empresa: crear, editar, publicar, cerrar, reabrir y eliminar borradores, con un formulario que cambia según el tipo de oferta. | 2 |
| "Explorar" del estudiante con ofertas reales: primero los tipos que le interesan, luego por compatibilidad; muestra el porcentaje de compatibilidad y las habilidades que coinciden. | 1.5 |
| Indicadores del panel de la empresa: ofertas activas, vacantes abiertas, estudiantes compatibles, ofertas que cierran esta semana y gráfica de estudiantes compatibles por oferta. | 1 |
| Pruebas automáticas (93 en total, todas aprobadas) y pruebas manuales en el navegador. | 0.5 |
