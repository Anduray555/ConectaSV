# Guía técnica de ConectaSV

Esta guía explica cómo está construido ConectaSV por dentro, para que puedas entenderlo y responder
cuando te pregunten. Está escrita a partir del código y de la base de datos del **28 de diciembre de 2026**.

**Cómo usarla**

- **Si tienes una presentación pronto:** lee las secciones 1, 3, 4, 5.2 y 13 (preguntas y respuestas).
- **Si quieres aprender de verdad:** léela en orden con el proyecto abierto y haz los ejercicios de la sección 14.
- Las palabras técnicas que no conozcas están en el [glosario](#15-glosario).
- Los diagramas se ven en GitHub y en Obsidian.

**Contenido**

1. [El proyecto en un minuto](#1-el-proyecto-en-un-minuto)
2. [Tecnologías y para qué sirve cada una](#2-tecnologías-y-para-qué-sirve-cada-una)
3. [Arquitectura](#3-arquitectura)
4. [El viaje de una petición: postular a una oferta](#4-el-viaje-de-una-petición-postular-a-una-oferta)
5. [La base de datos](#5-la-base-de-datos)
6. [Historia de los cambios a la base de datos](#6-historia-de-los-cambios-a-la-base-de-datos)
7. [El backend por piezas](#7-el-backend-por-piezas)
8. [Sesión, seguridad y permisos](#8-sesión-seguridad-y-permisos)
9. [Las reglas de negocio](#9-las-reglas-de-negocio)
10. [El frontend](#10-el-frontend)
11. [Correos, tareas automáticas, archivos y pruebas](#11-correos-tareas-automáticas-archivos-y-pruebas)
12. [Qué falta y qué limitaciones tiene](#12-qué-falta-y-qué-limitaciones-tiene)
13. [Preguntas que te pueden hacer](#13-preguntas-que-te-pueden-hacer)
14. [Aprende tocando el proyecto](#14-aprende-tocando-el-proyecto)
15. [Glosario](#15-glosario)

---

## 1. El proyecto en un minuto

> ConectaSV es una aplicación web que conecta estudiantes universitarios con empresas de El Salvador para
> empleos, prácticas y servicio social. Tiene un **frontend en React** y un **backend en Laravel** que
> se comunican por una **API REST** con JSON. Los datos viven en **PostgreSQL**. Hay tres roles: estudiante, empresa y administrador. La sesión usa una **cookie httpOnly**, y los permisos se revisan siempre en el backend.

Si solo memorizas un párrafo, que sea ese. En números:

| Qué | Cuánto |
|---|---|
| Tablas | 38: 34 del negocio y 4 técnicas de Laravel |
| Migraciones (cambios a la base) | 44 |
| Rutas de la API | 143 (63 de empresa, 32 de admin, 26 de estudiante y 22 comunes o públicas) |
| Modelos | 30 |
| Pruebas automáticas del backend | 200, todas pasan |

---

## 2. Tecnologías y para qué sirve cada una

| Tecnología | Dónde | Para qué |
|---|---|---|
| **PHP 8.2 + Laravel 12** | Backend | Recibe peticiones, valida, aplica las reglas y habla con la base |
| **PostgreSQL** | Base de datos | Guarda la información |
| **Eloquent** | Backend (viene con Laravel) | Es el ORM: trabajas con objetos PHP en vez de escribir SQL |
| **Sanctum** | Backend | Autenticación de la aplicación web con cookie |
| **dompdf** | Backend | Genera los reportes en PDF |
| **Reverb** | Backend | Servidor de WebSockets: avisa al instante de un mensaje nuevo |
| **PHPUnit** | Backend | Pruebas automáticas |
| **React 19** | Frontend | Construye la interfaz con componentes |
| **Vite 8** | Frontend | Servidor de desarrollo y empaquetador para producción |
| **React Router 7** | Frontend | Decide qué pantalla mostrar según la URL |
| **Ant Design 6** | Frontend | Componentes listos: formularios, modales, avisos |
| **axios** | Frontend | Hace las peticiones a la API |
| **Laravel Echo + pusher-js** | Frontend | Escuchan los avisos de Reverb en el navegador |
| **Mailpit** | Solo desarrollo | Atrapa los correos para verlos sin enviarlos de verdad |

### 2.1 Librerías por módulo

Hay una base que usan **todos** los módulos, así que no se repite en la tabla:

- **Frontend:** React, React Router (navegación) y axios (peticiones, siempre a través de `src/api/`).
- **Backend:** Laravel con Eloquent, y Sanctum para revisar la sesión en las rutas privadas.

La tabla muestra lo **adicional** de cada módulo. La columna de Laravel no son librerías aparte: son herramientas que ya vienen con el framework.

| Módulo | Frontend | Backend: librería aparte | Backend: herramientas de Laravel |
|---|---|---|---|
| **Página de inicio pública** | Ninguna: CSS propio | – | – |
| **Login y registro** | Ninguna: formularios y CSS propios | Sanctum (cookie y CSRF) | `Auth`, `Hash`, `DB` |
| **Recuperar contraseña** | Ninguna: CSS propio | – | `Password` (enlaces), `Notification` (correo) |
| **Perfiles y fotos** | Ant Design: `Form`, `Select`, `Progress` | – | `Storage` (imágenes) |
| **Equipo, roles e invitaciones** | Ant Design: `Table`, `Checkbox`, `Tabs`, `Select` | – | `Mail` (correo de invitación) |
| **Ofertas** | Ant Design: `Form`, `InputNumber`, `Segmented`, `Select` | – | `Carbon` (límites de fechas), `DB` |
| **Explorar y postulaciones** | Ant Design: `Avatar`, `Form`, `Descriptions`, `Collapse` | – | `DB`, `Notification` |
| **Entrevistas y apuntes** | Ant Design: `Form`, `Radio`, `Collapse`, `Rate` (estrellas) | – | `DB`, `Notification` |
| **Calendario** | Ant Design: `Calendar`; **dayjs** (fechas) | – | `Carbon` |
| **Seguimiento: bitácora** | Ant Design: `DatePicker`, `Upload`, `Progress`; **dayjs** | **dompdf** (PDF mensual) | `Storage` (evidencias), `Carbon` |
| **Seguimiento: entregables y Gantt** | Ant Design: `DatePicker`, `Upload`, `Tooltip`; **dayjs** | **dompdf** (PDF por tarea) | `Storage` (entregas), `DB` |
| **Mensajes** | Ant Design: `Input`, `Avatar`, `Skeleton`; **laravel-echo** y **pusher-js** (tiempo real) | **Reverb** (WebSockets) | `Broadcast` (canales y avisos), `DB` |
| **Administración** | Ant Design: `Form`, `Tabs`, `Popconfirm`, `Descriptions` | – | `Password` y `Notification` (cuenta nueva), `DB` |
| **Asistente (simulado)** | Ninguna: solo React | – | – |

> **Carbon** (fechas) y **Symfony** (respuestas y descargas) son librerías de terceros que Laravel instala y usa por
> dentro. Por eso aparecen en el código aunque no estén en `composer.json`.

### 2.2 Lo que está hecho a mano, sin librería

Es fácil suponer que esto usa una librería, y no es así:

- **El diagrama de Gantt:** cada tarea es una barra colocada por porcentajes con CSS
  ([Gantt.jsx](../../ConectaSV_FE/src/components/seguimiento/Gantt.jsx)). Ant Design solo pone el texto al pasar el mouse.
- **Las gráficas del admin:** barras hechas con HTML y CSS
  ([GraficaBarras.jsx](../../ConectaSV_FE/src/components/dashboard/GraficaBarras.jsx)).
- **Los íconos:** componentes SVG propios.
- **Los permisos de empresa:** código propio, sin paquetes de roles.
- **La compatibilidad:** un cálculo propio.
- **El estado global:** solo el contexto de React, sin Redux ni similares.

### 2.3 Librerías que solo se usan al desarrollar

| Librería | Para qué |
|---|---|
| **Vite** y **React Compiler** | Empaquetar el frontend y optimizar los componentes automáticamente |
| **ESLint** | Señala errores y malas prácticas en el JavaScript (`pnpm lint`) |
| **PHPUnit** | Ejecuta las pruebas del backend |
| **laravel-lang** | Mensajes de Laravel en español |
| **Tinker** | Consola para probar código de Laravel |
| **Collision** | Muestra más claros los errores en la terminal |

Pint, Pail, Sail, Mockery y Faker también figuran en `composer.json`: vienen en la plantilla inicial de Laravel.

### 2.4 Dónde verlas tú mismo

- **Frontend:** [package.json](../../ConectaSV_FE/package.json). `dependencies` es lo que usa la aplicación y
  `devDependencies`, lo que solo se usa al desarrollar.
- **Backend:** [composer.json](../../ConectaSV_BE/composer.json), con `require` y `require-dev`.
- **En un archivo concreto:** mira las primeras líneas. `import ... from 'antd'` es una librería;
  `import ... from '../...'` es código del proyecto. En PHP, `use App\...` es del proyecto y lo demás viene de fuera.

---

## 3. Arquitectura

El proyecto son **dos aplicaciones separadas** en un mismo repositorio: `ConectaSV_FE` y `ConectaSV_BE`.

```mermaid
flowchart LR
    U["Navegador<br/>React"] -->|"/api/..."| V["Vite<br/>localhost:5173"]
    V -->|reenvía| L["Laravel<br/>127.0.0.1:8000"]
    L -->|SQL| P[("PostgreSQL")]
    V <-->|"WebSocket /app"| R["Reverb<br/>127.0.0.1:8080"]
    L -->|avisos| R
    L -->|correo| M["Servidor de correo<br/>(Mailpit)"]
    L -->|archivos| D["Disco<br/>storage/app"]
```

- **El frontend** muestra pantallas y recoge datos. No toca la base de datos.
- **El backend** decide. Toda regla importante se revisa aquí, aunque el frontend también la muestre.
- **Vite hace de intermediario** en desarrollo: el navegador solo habla con `localhost:5173`, y Vite reenvía lo
  que empieza con `/api` o `/sanctum` a Laravel ([vite.config.js](../../ConectaSV_FE/vite.config.js)). Así el navegador
  ve un solo origen y la cookie de sesión funciona sin complicaciones. En producción, eso lo haría el
  servidor web.

Este estilo se llama **SPA + API REST**. SPA (*Single Page Application*) significa que el navegador carga la
página una sola vez y después React cambia el contenido sin recargar.

**¿Es MVC?** En parte. Laravel sigue Modelo-Vista-Controlador, pero aquí la "vista" no es HTML: es JSON que
React convierte en pantalla. Los modelos y controladores sí son los de siempre. Las únicas vistas HTML propias
del backend son la del correo de invitación y las dos plantillas de los PDF.

---

## 4. El viaje de una petición: postular a una oferta

Es la sección más útil para entender el proyecto, porque **casi todas las funciones siguen este camino**.
Una estudiante pulsa "Enviar postulación":

```mermaid
sequenceDiagram
    participant R as React
    participant M as Middlewares
    participant F as FormRequest
    participant C as Controlador
    participant DB as PostgreSQL
    R->>M: POST /api/student/applications
    M->>M: ¿Tiene sesión? ¿Es estudiante?
    M->>F: Pasa
    F->>F: ¿Los datos son válidos?
    F->>C: Pasa
    C->>DB: ¿Oferta abierta? ¿Ya postuló?
    C->>DB: INSERT en applications
    C-->>R: 201 + JSON
```

1. **La pantalla.** [ModalPostular.jsx](../../ConectaSV_FE/src/components/dashboard/ModalPostular.jsx) llama a
   `studentApplicationsApi.apply(oferta.id, mensaje)`.
2. **La capa de API.** [applications.js](../../ConectaSV_FE/src/api/applications.js) lo convierte en
   `POST /student/applications`. El [cliente de axios](../../ConectaSV_FE/src/api/client.js) agrega `/api` y la
   protección CSRF. El navegador manda solo la cookie de sesión.
3. **La ruta.** [routes/api.php](../../ConectaSV_BE/routes/api.php) dice qué controlador atiende esa dirección.
4. **Los middlewares**, que son filtros antes del controlador:
   - `auth:sanctum`: ¿hay sesión? Si no, 401.
   - `role:student`: ¿es estudiante? Si no, 403.
   - `throttle:30,1`: máximo 30 por minuto. Si se pasa, 429.
5. **La validación.** [StoreApplicationRequest](../../ConectaSV_BE/app/Http/Requests/Student/StoreApplicationRequest.php)
   revisa que `offer_id` exista y que el mensaje no pase de 1000 caracteres. Si falla, 422.
6. **El controlador.** [ApplicationController::store](../../ConectaSV_BE/app/Http/Controllers/Student/ApplicationController.php)
   revisa las reglas: que la oferta siga abierta y que no haya postulado antes. Si no se cumple, 409.
7. **El modelo.** Eloquent hace el `INSERT` en la tabla `applications` con el estado "Pendiente".
8. **La respuesta.** `StudentApplicationResource` decide qué campos salen en el JSON. Responde 201.
9. **De vuelta en React**, sale el aviso de éxito y la oferta desaparece de Explorar.

**Los códigos de respuesta** que usa la API:

| Código | Significa | Ejemplo |
|---|---|---|
| 200 / 201 / 204 | Bien / creado / bien y sin contenido | Listar / postular / borrar un borrador |
| 401 | No has iniciado sesión | La sesión se cerró |
| 403 | Tienes sesión, pero no permiso | Un miembro sin rol quiere ver ofertas |
| 404 | No existe **o no es tuyo** | Abrir la oferta de otra empresa |
| 409 | Choca con el estado actual | Postular dos veces |
| 410 | Existió, pero ya no sirve | Invitación vencida |
| 419 | Falló la protección CSRF | El frontend pide otro token y reintenta |
| 422 | Datos inválidos | Falta el título |
| 429 | Demasiados intentos | Más de 5 logins por minuto |

---

## 5. La base de datos

### 5.1 Conceptos que necesitas

- **Llave primaria (PK):** identifica una fila. Casi siempre es `id`.
- **Llave foránea (FK):** una columna que apunta a otra tabla. `offers.company_id` apunta a `companies.id`.
- **1:1:** un usuario tiene un perfil de estudiante.
- **1:N:** una empresa tiene muchas ofertas. La FK va del lado "muchos".
- **N:M:** una oferta pide muchos tags y un tag está en muchas ofertas. Necesita una **tabla pivote** (`offer_tag`).
- **Catálogo:** tabla pequeña con opciones, como los estados o los sectores.
- **Índice único:** la base rechaza repetidos, aunque el código falle.

### 5.2 El mapa general

La idea central en una frase: **un usuario es estudiante o miembro de una empresa; la empresa publica ofertas;
el estudiante crea postulaciones; y todo lo que pasa después cuelga de la postulación.**

```mermaid
erDiagram
    users ||--o| student_profiles : "es estudiante"
    users ||--o| company_members : "es de una empresa"
    companies ||--|{ company_members : tiene
    companies ||--o{ team_roles : define
    team_roles |o--o{ company_members : "se asigna a"
    companies ||--o{ offers : publica
    student_profiles ||--o{ applications : envia
    offers ||--o{ applications : recibe
    applications ||--o{ interviews : tiene
    applications ||--o| conversations : "chat"
    conversations ||--o{ messages : tiene
    applications ||--o{ time_logs : "bitacora"
    offers ||--o{ project_tasks : "entregables"
    project_tasks ||--o{ task_submissions : recibe
    applications ||--o{ task_submissions : entrega
    project_tasks ||--o{ task_reports : "reporte"
    applications ||--o{ task_reports : "reporte"
```

Si te piden dibujar la base en una pizarra, dibuja esto: `users`, `companies`, `offers`, `applications`.
Desde ahí puedes explicar lo demás. **`applications` es la tabla más importante**: une al estudiante con la oferta.

### 5.3 Las tablas, módulo por módulo

**Personas y perfiles**

| Tabla | Qué guarda | Detalles |
|---|---|---|
| `users` | Todas las cuentas: nombres, correo, contraseña cifrada, `is_active`, foto | El correo es único. `role_id` dice si es student, company o admin |
| `user_roles` | Los 3 roles globales | Catálogo |
| `student_profiles` | Universidad, carrera, carné, "Sobre mí" | Una por usuario. El carné no se repite dentro de una universidad |
| `student_interests` | Qué busca: Trabajo, Práctica, Servicio Social | Pivote |
| `student_profile_tag` | Habilidades del estudiante | Pivote |

> **¿Por qué no está todo en `users`?** Porque un estudiante tiene carné y una empresa no. Con todo junto
> habría muchas columnas vacías. `users` guarda lo común y cada perfil lo suyo.

**Universidades y habilidades**

| Tabla | Qué guarda |
|---|---|
| `universities` | Universidades |
| `careers` | Carreras; cada una es de una universidad y de un área de estudio |
| `study_areas` | Áreas: Tecnología, Salud, Derecho... |
| `tag_categories` | Categorías de habilidades: Frontend, Contabilidad... |
| `tags` | Las habilidades. Se usan en estudiantes **y** en ofertas |
| `study_area_tag_category` | Qué categorías le sirven a cada área (pivote) |

> Las áreas existen para sugerir habilidades relevantes: a alguien de Medicina no le salen las de
> programación. Una categoría sin área se considera general y le sale a todos.

**Empresas y equipo**

| Tabla | Qué guarda | Detalles |
|---|---|---|
| `companies` | Datos, logo, ubicación | `status`: pending, approved o rejected. También quién la revisó y el motivo de rechazo |
| `sectors` | Tecnología, Salud, Finanzas... | Catálogo |
| `company_members` | Qué usuario está en qué empresa | `user_id` es único: una persona solo está en una empresa |
| `company_roles` | owner o member | Catálogo |
| `team_roles` | Roles que inventa cada empresa ("Reclutador Jr.") | `permissions` es una lista en JSON |
| `company_invitations` | Invitaciones por enlace | Vencen en 24 horas y sirven una vez |

**Ofertas**

| Tabla | Qué guarda |
|---|---|
| `offers` | Título, descripción, modalidad, ubicación, salario, horas, fechas, cupos, `tracking_type` |
| `offer_types` | Trabajo, Práctica, Servicio Social |
| `offer_statuses` | Borrador, Publicada, Cerrada, Suspendida |
| `offer_tag` | Habilidades que pide la oferta (pivote) |

**Selección**

| Tabla | Qué guarda | Detalles |
|---|---|---|
| `applications` | La postulación: mensaje, estado, quién decidió y cuándo | Única por oferta y estudiante |
| `application_states` | Los 8 estados | Catálogo |
| `interviews` | Cada entrevista: virtual o presencial, fecha, enlace o lugar | Varias por postulación |
| `candidate_notes` | Apuntes internos de la empresa, con 1 a 5 estrellas | El estudiante nunca los ve |

**Seguimiento del servicio social**

| Tabla | Qué guarda | Detalles |
|---|---|---|
| `time_logs` | Bitácora: fecha, horas, actividad, evidencia, estado | Una por fecha en cada servicio social |
| `project_tasks` | Tareas del proyecto con sus horas | Son de la **oferta**: iguales para todos los seleccionados |
| `task_submissions` | Entregas del estudiante | Con `version`, para conservar el historial |
| `task_reports` | Reporte que sube la empresa | Uno por tarea y estudiante |

**Mensajes** (cómo funciona, en la [sección 9.5](#95-mensajes))

| Tabla | Qué guarda | Detalles |
|---|---|---|
| `conversations` | El chat de una postulación | `application_id` es único: un chat por postulación. `last_message_at` ordena la bandeja |
| `messages` | Cada mensaje: texto, quién lo escribió y de qué lado salió | No se editan ni se borran |
| `conversation_reads` | Hasta qué mensaje leyó cada persona | De aquí salen el contador y el "Visto" |

**Preparadas para después:** `social_service_document_types` y `social_service_document_sources`. Son catálogos ya
cargados para el módulo de Documentos SS, que todavía no existe.

**Técnicas de Laravel:** `migrations` (qué migraciones ya corrieron), `sessions` (sesiones abiertas),
`password_reset_tokens` (recuperar contraseña) y `personal_access_tokens` (sistema de tokens anterior, hoy vacía).

### 5.4 Qué pasa cuando se borra algo

Cada FK define qué ocurre al borrar la fila a la que apunta. Es una decisión de diseño, y es buena pregunta de examen:

| Regla | Qué hace | Ejemplo |
|---|---|---|
| `CASCADE` | Borra también lo que dependía | Se borra una empresa → se borran sus ofertas y las postulaciones de esas ofertas |
| `RESTRICT` | No deja borrar si está en uso | No se borra un tag que alguien usa |
| `SET NULL` | Conserva la fila y vacía la referencia | Se borra quien creó una oferta → la oferta se queda, con `created_by` vacío |

La lógica es: **cascada** para lo que no tiene sentido solo, **restrict** para los catálogos y **set null** para los
datos de "quién lo hizo".

### 5.5 La base también protege las reglas

El código valida, pero dos peticiones pueden llegar en el mismo instante. Estos índices únicos son la última defensa:

| Tabla | No se puede repetir | Evita |
|---|---|---|
| `applications` | oferta + estudiante | Postular dos veces |
| `time_logs` | postulación + fecha | Dos registros el mismo día |
| `task_submissions` | tarea + postulación + versión | Duplicar una entrega con doble clic |
| `conversations` | postulación | Dos chats para el mismo candidato |
| `team_roles` | empresa + nombre | Dos roles iguales en una empresa |
| `student_profiles` | universidad + carné | Dos cuentas con el mismo carné |

### 5.6 ¿Está normalizada?

En general sí, hasta la tercera forma normal: catálogos aparte, tablas pivote para las relaciones N:M y sin datos
repetidos. Hay dos excepciones que conviene saber explicar:

- **`student_profiles.university_id`** se podría deducir de la carrera. Se guarda para poder exigir que el carné sea
  único *por universidad*. Al registrarse se valida que la carrera pertenezca a esa universidad.
- **`team_roles.permissions`** es una lista en JSON y no una tabla aparte. La lista de permisos válidos vive en el
  código, siempre se lee completa y nunca se busca "por permiso", así que una tabla extra no aportaría.

También verás **dos formas de guardar estados**. Los de ofertas y postulaciones son tablas de catálogo; los de
empresas, bitácora y entregas son texto en la misma tabla (`pending`, `draft`...). Ambas son válidas. El
catálogo garantiza los valores desde la base; el texto es más simple, y ahí los valores los controla el código.

### 5.7 Lo que se calcula y no se guarda

- **La compatibilidad** entre estudiante y oferta.
- **Los cupos libres:** cupos menos seleccionados.
- **Si una entrevista está por venir o ya pasó:** se compara su fecha con la hora actual.
- **Las horas acumuladas** del servicio social: se suman las validadas.

La razón es que un dato calculado nunca queda desactualizado.

---

## 6. Historia de los cambios a la base de datos

Una **migración** es un archivo PHP que describe un cambio a la base: crear una tabla, agregar una columna. Están en
[database/migrations](../../ConectaSV_BE/database/migrations) y son como el "git" de la base de datos. Al correr
`php artisan migrate`, Laravel ejecuta solo las que faltan. Así tu PC y tu laptop quedan con la misma estructura.

Esto es lo que se hizo, en orden (la fecha es la del commit):

| Fecha | Qué cambió | Para qué |
|---|---|---|
| 29 oct | Catálogos: roles, tipos y estados de oferta, estados de postulación, sectores, universidades, categorías de tags | Base sobre la que se apoya lo demás |
| 31 oct | `users`, `careers`, `student_profiles`, `companies`, `company_members` | Cuentas y perfiles |
| 19 nov | `student_interests` | Qué busca el estudiante al registrarse |
| 25 nov | `tags`, `student_profile_tag`, `study_areas`, `study_area_tag_category` | Habilidades y sugerencias por carrera |
| 25 nov | `company_invitations`, foto, logo y `onboarded_at` | Invitar reclutadores, imágenes y pantallas de bienvenida |
| 5 dic | `password_reset_tokens` | Recuperar contraseña |
| 6 dic | `status`, `reviewed_at`, `reviewed_by`, `rejection_reason` en `companies` | Un revisor pidió que el admin aprobara las empresas |
| 6 dic | `offers`, `offer_tag` | Módulo de ofertas |
| 7 dic | `applications` | Módulo de postulaciones |
| 14 dic | `sessions`; se borraron los tokens | Pasar de token a cookie segura |
| 14 dic | `team_roles`, `team_role_id`; el rol "recruiter" pasó a "member" | Roles con permisos por empresa |
| 14 dic | "Sobre mí", descripción y ubicación de empresa | Edición de perfiles |
| 15 dic | `interviews`, `candidate_notes`, estado "En proceso" | Varias entrevistas por candidato |
| 18 dic | `offers.tracking_type`, estado "Finalizado" | Elegir bitácora o entregables |
| 21 dic | `time_logs`, `project_tasks`, `task_submissions`, `task_reports` | Seguimiento del servicio social |
| 28 dic | `conversations`, `messages`, `conversation_reads` | Mensajes entre empresa y estudiante |

**Tres cambios que vale la pena saber contar:**

1. **Las entrevistas cambiaron de lugar.** Al inicio eran tres columnas dentro de `applications`, así que solo cabía
   una por postulación. Cuando se necesitaron varias, la migración creó la tabla `interviews`, **copió las que ya
   existían** y borró las columnas viejas. Es un ejemplo real de pasar a una relación 1:N sin perder datos.
2. **Las empresas que ya existían quedaron aprobadas** cuando se agregó la revisión. De lo contrario habrían
   quedado bloqueadas.
3. **Las ofertas de servicio social que ya existían** quedaron con bitácora al agregar `tracking_type`.

> El nombre de algunos archivos lleva una fecha uno o dos días posterior al commit. No importa: ese
> prefijo solo define **el orden** en que corren.

**Los seeders** son otra cosa: las migraciones crean la *estructura* y los seeders meten *datos iniciales*, como los
catálogos, las universidades y el administrador. `DemoSeeder` es aparte y crea las cuentas de demostración.

---

## 7. El backend por piezas

```
ConectaSV_BE/
  routes/api.php              Las direcciones de la API
  routes/console.php          Tareas automáticas
  app/Http/Middleware/        Filtros antes del controlador
  app/Http/Requests/          Validación de datos
  app/Http/Controllers/       Atienden cada petición (carpetas por rol)
  app/Http/Resources/         Forma del JSON que sale
  app/Models/                 Una clase por tabla, con relaciones y reglas
  app/Support/                Lógica compartida
  app/Notifications/          Correos
  database/migrations/        Estructura de la base
  tests/Feature/              Pruebas
```

| Pieza | Su única responsabilidad | Ejemplo |
|---|---|---|
| **Ruta** | Dirección → controlador | `POST /student/applications` |
| **Middleware** | ¿Puede pasar? | `EnsureCompanyPermission` |
| **FormRequest** | ¿Los datos son válidos? | `SaveOfferRequest` |
| **Controlador** | Coordina la operación | `OfferController` |
| **Modelo** | Representa una tabla | `Offer` |
| **Support** | Lógica que usan varios | `ApplicationFlow` |
| **Resource** | Qué sale en el JSON | `OfferResource` |

**Las clases de `Support` que debes conocer:**

- [ApplicationFlow](../../ConectaSV_BE/app/Support/ApplicationFlow.php): seleccionar, rechazar y agendar. La usan Candidatos
  y Entrevistas, para que la regla exista en un solo lugar.
- [CompanyPermission](../../ConectaSV_BE/app/Support/CompanyPermission.php): la lista de permisos de empresa.
- [AuthSession](../../ConectaSV_BE/app/Support/AuthSession.php): iniciar y cerrar sesiones.
- [TimeLogBook](../../ConectaSV_BE/app/Support/TimeLogBook.php) y [DeliveryBook](../../ConectaSV_BE/app/Support/DeliveryBook.php):
  arman la bitácora y los entregables para el estudiante y para la empresa.
- [Inbox](../../ConectaSV_BE/app/Support/Inbox.php): la bandeja de mensajes de los dos lados.

**Tres técnicas que aparecen mucho:**

- **Transacción** (`DB::transaction`): varias operaciones que se guardan todas o ninguna. Al registrar una
  empresa se crean el usuario, la empresa y el miembro. Si falla la última, no queda nada a medias.
- **Bloqueo** (`lockForUpdate`): si dos reclutadores seleccionan a la vez para el último cupo, el segundo espera
  a que termine el primero, y entonces ve que ya no quedan cupos.
- **Carga anticipada** (`with`): trae las relaciones en pocas consultas. Sin esto, 50 ofertas harían 50 consultas
  extra para saber su empresa. Ese error se llama **problema N+1**.

---

## 8. Sesión, seguridad y permisos

### 8.1 Cómo funciona el login

1. React envía el correo y la contraseña.
2. Laravel compara la contraseña con el **hash** guardado. La contraseña real no está en ningún lado.
3. Revisa que la cuenta esté activa.
4. Crea una sesión en la tabla `sessions` y manda una **cookie httpOnly**.
5. El navegador envía esa cookie solo en cada petición siguiente.

Al recargar la página, React no sabe si hay sesión, porque no puede leer la cookie. Por eso pregunta a
`GET /api/auth/me` ([AuthProvider.jsx](../../ConectaSV_FE/src/context/AuthProvider.jsx)).

**¿Por qué cookie y no token en `localStorage`?** Antes era un token. El problema es que cualquier JavaScript de la
página puede leer `localStorage`; si alguien lograra inyectar un script (ataque **XSS**), se llevaría la sesión.
Una cookie httpOnly no se puede leer desde JavaScript.

### 8.2 Las protecciones que tiene

| Riesgo | Protección |
|---|---|
| Robo de contraseñas | Se guardan con hash (bcrypt) |
| Robo de sesión con un script | Cookie httpOnly |
| Otro sitio hace peticiones en tu nombre (**CSRF**) | Token `XSRF-TOKEN` que un sitio ajeno no puede leer |
| Inyección SQL | Eloquent envía los valores separados de la consulta |
| Probar contraseñas al azar | 5 intentos de login por minuto |
| Averiguar quién está registrado | "Olvidé mi contraseña" responde siempre lo mismo |
| Ver datos de otra empresa cambiando el id | Se revisa que sea tuyo; si no, 404 |
| Robo de enlaces de invitación desde la base | Solo se guarda el hash del token |
| Archivos peligrosos | Se revisan tipo y tamaño, y se guardan con nombre aleatorio |
| Evidencias y entregas privadas | Van en un disco privado y solo se descargan por la API |
| Cuenta suspendida que sigue dentro | Al suspender se borran todas sus sesiones |

### 8.3 Autenticación y autorización

Suenan igual y te pueden preguntar la diferencia:

- **Autenticación:** ¿quién eres? Es el login.
- **Autorización:** ¿qué puedes hacer? Son los roles y permisos.

### 8.4 Los permisos tienen tres niveles

1. **Rol global** (`user_roles`): estudiante, empresa o admin. Lo revisa `role:...`.
2. **Rol en la empresa** (`company_roles`): el *owner* puede todo; el *member* depende de su rol interno.
3. **Rol interno** (`team_roles`): lo crea cada empresa eligiendo permisos como `offers.view` u `offers.publish`.
   Lo revisa `company.can:...`.

Ejemplo real de una ruta, que se lee como una frase:

```php
Route::delete('/{offer}', 'destroy')->middleware('company.can:offers.delete');
```

**Regla de delegación:** nadie puede dar un permiso que no tiene, ni modificar al owner, ni cambiar su propio rol. Sin
ella, un reclutador podría crear un rol con todo y ascenderse.

El frontend también oculta los menús y botones sin permiso ([permisos.js](../../ConectaSV_FE/src/utils/permisos.js)). Eso es
comodidad, **no seguridad**: la protección real está en la API.

---

## 9. Las reglas de negocio

El detalle completo, con fechas, está en [DECISIONES.md](contexto/DECISIONES.md). Aquí va lo esencial.

### 9.1 Oferta

```mermaid
stateDiagram-v2
    [*] --> Borrador
    Borrador --> Publicada : publicar
    Publicada --> Cerrada : cerrar, vencer o llenar cupos
    Cerrada --> Publicada : reabrir (si no ha vencido)
    Borrador --> [*] : eliminar
```

- Solo una empresa **aprobada** publica. Las pendientes pueden guardar borradores.
- Se cierra sola si pasa la fecha límite o se ocupa el último cupo.
- Si está cerrada **y vencida**, ya no se edita ni se reabre: se **duplica**. Así no se mezclan candidatos de dos
  convocatorias.
- "Suspendida" existe como estado, pero todavía no hay pantalla para ponerla.

### 9.2 Postulación

```mermaid
stateDiagram-v2
    [*] --> Pendiente
    Pendiente --> EnRevision : la empresa la abre
    EnRevision --> Entrevista : agenda entrevista
    Entrevista --> EnProceso : pasa la hora
    EnProceso --> Entrevista : agenda otra
    EnProceso --> Seleccionado
    EnProceso --> Rechazado
    Seleccionado --> Finalizado : completa sus horas
```

- El diagrama muestra el camino normal. La empresa **puede saltar pasos**, por ejemplo rechazar desde Pendiente.
- El estudiante puede **retirarse** mientras no haya decisión, y no puede volver a postular a esa oferta.
- Rechazado y Retirado son definitivos. Seleccionado solo puede pasar a Finalizado, y solo en servicio social.
- La empresa ve el correo del estudiante **solo desde la entrevista** (o si lo selecciona directamente).
- Si cancela la única entrevista, la postulación vuelve a "En revisión".

### 9.3 Compatibilidad

```
compatibilidad = habilidades de la oferta que tiene el estudiante ÷ habilidades que pide la oferta × 100
```

Si la oferta pide React, SQL, Git e Inglés, y el estudiante tiene React, SQL y Git: 3 ÷ 4 = **75 %**. Que tenga otras
habilidades no suma ni resta. **No es inteligencia artificial**, es una comparación de conjuntos, en `matchFor` de
[Offer.php](../../ConectaSV_BE/app/Models/Offer.php).

Explorar ordena así: primero los tipos que le interesan, luego la compatibilidad y luego lo más reciente.

### 9.4 Servicio social

La empresa elige el tipo de control al crear la oferta, y queda fijo cuando hay seleccionados:

| | **Bitácora** | **Entregables** |
|---|---|---|
| Quién define el trabajo | El estudiante registra lo que hizo | La empresa crea las tareas |
| Cómo suma horas | Al validar cada registro | Al aceptar la entrega de una tarea |
| Estados | Borrador → Enviado → Validado o Devuelto | Pendiente → Enviada → Aceptada o Devuelta |
| Límites | 12 h por día y un registro por fecha | Las tareas no suman más que las horas de la oferta |
| Reporte | PDF mensual | PDF por tarea o archivo subido |

En ambos casos solo cuentan las horas **aprobadas por la empresa**. Al llegar al total, la empresa confirma y la
postulación pasa a "Finalizado".

### 9.5 Mensajes

**Las reglas**

- El chat lo abre **siempre la empresa**, desde el detalle de un candidato. El estudiante responde.
- Hay **un chat por postulación**. Si postula a dos ofertas de la misma empresa, son dos chats.
- En la empresa la bandeja es **compartida**: la ve todo miembro con "Ver conversaciones", y escribe quien tenga
  "Enviar mensajes". El estudiante ve el nombre de quien le escribió.
- Si la postulación queda rechazada, retirada o finalizada, el chat pasa a **solo lectura**.
- Al **agendar, reprogramar o cancelar una entrevista** se envía solo un mensaje con sus datos, además del correo.
- Solo texto, de hasta 2000 caracteres. Los mensajes no se editan ni se borran.

**El viaje de un mensaje**

```mermaid
sequenceDiagram
    participant E as Empresa (React)
    participant L as Laravel
    participant P as PostgreSQL
    participant R as Reverb
    participant S as Estudiante (React)
    S->>R: Al entrar a su panel, se conecta y escucha su canal privado
    E->>L: POST /api/company/conversations/5/messages
    L->>L: ¿Sesión, permiso, es de su empresa, sigue abierto?
    L->>P: Guarda el mensaje
    L-->>E: 201, el mensaje guardado
    L->>R: Aviso: "cambió la conversación 5"
    R-->>S: Reenvía el aviso
    S->>L: GET /api/student/conversations/5
    L-->>S: Los mensajes (tras revisar permisos)
```

**¿Qué es un WebSocket?** En HTTP el navegador pregunta y el servidor responde; el servidor no puede hablar primero.
Un WebSocket es una conexión que se queda abierta, y por ella el servidor avisa cuando quiera.

**Qué hace cada librería**

| Librería | Dónde | Su papel |
|---|---|---|
| **Laravel Reverb** | Backend | El servidor que mantiene abiertas las conexiones. Es un proceso aparte: `php artisan reverb:start` |
| **pusher-js** | Navegador | Abre el WebSocket y se reconecta solo. Reverb usa el protocolo de Pusher, pero **no** el servicio de esa empresa: nada sale de tu equipo |
| **laravel-echo** | Navegador | Capa cómoda sobre pusher-js: "escucha este canal y avísame de este evento" |

**Dónde está cada parte**

| Archivo | Qué hace |
|---|---|
| [ConversationController](../../ConectaSV_BE/app/Http/Controllers/ConversationController.php) | Atiende las peticiones de los dos lados |
| [Inbox](../../ConectaSV_BE/app/Support/Inbox.php) | Las reglas: qué ve cada quien, sin leer, "Visto", enviar |
| [ConversationUpdated](../../ConectaSV_BE/app/Events/ConversationUpdated.php) | El aviso que se manda a Reverb |
| [channels.php](../../ConectaSV_BE/routes/channels.php) | Quién puede escuchar cada canal |
| [tiempoReal.js](../../ConectaSV_FE/src/api/tiempoReal.js) | La conexión del navegador |
| [useMensajeria.js](../../ConectaSV_FE/src/hooks/useMensajeria.js) | Una sola conexión por panel; mantiene el contador |
| [Bandeja.jsx](../../ConectaSV_FE/src/components/mensajes/Bandeja.jsx) y [Chat.jsx](../../ConectaSV_FE/src/components/mensajes/Chat.jsx) | La pantalla, la misma para estudiante y empresa |

**Tres decisiones que vale la pena saber explicar**

1. **El aviso no lleva el texto del mensaje.** Solo dice qué conversación cambió, y el navegador pide el contenido a
   la API. Un canal se autoriza una sola vez, al conectarse. Si a alguien le quitan el rol con la pantalla abierta,
   seguiría recibiendo avisos, pero la API ya no le entrega los mensajes.
2. **Primero se guarda y después se avisa.** Si Reverb está apagado, el mensaje no se pierde: sin conexión en vivo, el
   navegador consulta cada 10 segundos (`useMensajeria.js`) y deja de hacerlo al reconectarse.
3. **"Sin leer" funciona distinto en cada lado.** Para el estudiante, es lo que no ha abierto. En la empresa cada
   miembro tiene su contador, y se limpia cuando lo abre **o cuando un compañero responde**. Así nadie da por
   atendido un mensaje que otro solo miró.

---

## 10. El frontend

```
ConectaSV_FE/src/
  main.jsx       Arranque: tema, idioma, router y sesión
  App.jsx        Todas las rutas de pantallas
  api/           Un archivo por recurso; aquí están las llamadas al backend
  context/       La sesión, compartida con toda la app
  hooks/         Lógica reutilizable (useAuth, usePaginacion...)
  layouts/       El marco común: menú lateral y barra superior
  pages/         Pantallas (estudiante, empresa, admin)
  components/    Piezas reutilizables
  utils/         Funciones de apoyo (textos, permisos, fechas)
  styles/        CSS
```

**Conceptos de React que usa el proyecto:**

- **Componente:** función que devuelve interfaz. `ModalPostular` es uno.
- **Props:** datos que un componente recibe de su padre.
- **Estado (`useState`):** datos que cambian y redibujan la pantalla.
- **Efecto (`useEffect`):** código que corre al aparecer la pantalla, por ejemplo pedir las ofertas.
- **Contexto:** datos disponibles en toda la app. Aquí es la sesión, con `useAuth()`.

**Cómo se protege una pantalla** ([App.jsx](../../ConectaSV_FE/src/App.jsx)). Las rutas van envueltas en guardias:

1. `ProtectedRoute`: sin sesión, va al login; con otro rol, va a su propio inicio.
2. `OnboardingGate`: si falta la pantalla de bienvenida, lo lleva allí.
3. `DashboardLayout`: dibuja el menú según el rol y los permisos.

**Piezas que se repiten en casi todas las pantallas:** `ListaUnificada` y `FilaLista` (listas), `BarraFiltros`
(filtros) y `ModalApp` (ventanas). Por eso las pantallas se ven iguales, y un cambio en una pieza llega a todas.

**Los errores** pasan por [errors.js](../../ConectaSV_FE/src/api/errors.js). Si es un 422, el mensaje se pone junto al
campo que falló; si no, sale como aviso.

---

## 11. Correos, tareas automáticas, archivos y pruebas

**Correos.** Se envían al recuperar la contraseña, al invitar a alguien, cuando el admin crea una cuenta o revisa una
empresa, y al estudiante por sus entrevistas y decisiones. Los de postulaciones se envían **después de responder**, para
que la empresa no espere. Si el correo falla, el cambio se guarda igual y el error queda en el log.

**Tareas automáticas** ([console.php](../../ConectaSV_BE/routes/console.php)):

| Cada cuánto | Qué hace |
|---|---|
| Cada minuto | Pasa a "En proceso" las postulaciones cuya entrevista ya ocurrió |
| Todos los días, 00:05 UTC | Cierra las ofertas vencidas |
| Cada hora | Borra empresas que se quedaron sin miembros |

Solo corren si está activo `php artisan schedule:work`. Las dos primeras también se revisan al cargar algunas
pantallas, para no depender solo de eso.

**Archivos.** En la base se guarda **la ruta**, nunca el archivo. Hay dos lugares:

- **Disco público:** fotos de perfil y logos.
- **Disco privado:** evidencias, entregas y reportes. Se descargan por la API, que revisa quién los pide.

**Fechas.** La base guarda las horas en **UTC** y se muestran en hora de El Salvador.

**Pruebas.** Hay 200 en [tests/Feature](../../ConectaSV_BE/tests/Feature). Simulan peticiones reales y revisan la respuesta;
por ejemplo, que no se pueda postular dos veces. Usan **SQLite en memoria**, así que no tocan tus datos.

---

## 12. Qué falta y qué limitaciones tiene

Conocerlas te da credibilidad: si te preguntan, dilo tú primero.

**Todavía no es real**

- **Documentos SS:** existe la pantalla y sus permisos, pero no hay backend.
- **Soporte** del administrador: solo la pantalla.
- **Asistente de IA:** es una **simulación** con respuestas fijas por palabras clave. No usa ningún modelo. No lo
  presentes como IA real.
- **Notificaciones dentro de la app:** por ahora solo hay correos.

**Limitaciones técnicas**

- Explorar trae un máximo de 200 ofertas y la mayoría de listas se paginan en el navegador. Con muchos datos habría
  que paginar en el servidor, como ya hacen Usuarios y Empresas del admin.
- Los correos no usan una cola real. Con mucho tráfico convendría una.
- Las sesiones no se cierran por inactividad: duran un año.
- Si dos postulaciones iguales llegan en el mismo instante, la base rechaza la segunda (no se duplica), pero la API
  respondería un error genérico en vez de "Ya postulaste".
- No se guarda el historial de estados de una postulación, solo el actual y la última decisión.
- El frontend no tiene una suite de pruebas automáticas integrada.
- Los mensajes no admiten archivos ni avisan por correo todavía.
- La bitácora acepta **fechas futuras** de forma temporal, para poder probar. Hay que quitarlo.
- Todavía no está publicado en internet: corre en tu equipo.

---

## 13. Preguntas que te pueden hacer

Intenta responder antes de leer. Dilo con tus palabras, sin memorizar.

**¿Qué arquitectura usa?**
Dos aplicaciones separadas: una SPA en React y una API REST en Laravel, que se comunican con JSON. La base es PostgreSQL.

**¿Por qué separaste frontend y backend?**
Cada parte tiene una responsabilidad y se puede cambiar sin tocar la otra. Si mañana se hace una app móvil, puede
usar la misma API, ajustando la autenticación.

**¿Por qué Laravel?**
Trae resuelto lo que todo sistema necesita: rutas, validación, ORM, migraciones, autenticación, correos y pruebas.

**¿Por qué PostgreSQL y no una base NoSQL?**
Los datos están muy relacionados: empresas, ofertas, postulaciones, entrevistas. Una base relacional garantiza esas
relaciones con llaves foráneas y transacciones.

**¿Qué librerías usaste?**
En el frontend: React, React Router, axios, Ant Design, dayjs y Laravel Echo. En el backend: Laravel, Sanctum para la
sesión, dompdf para los reportes y Reverb para los mensajes en vivo. El Gantt y las gráficas no usan librería. El detalle por módulo está en la sección 2.1.

**¿Cuántas tablas tiene y cuál es la principal?**
38, de las que 34 son del negocio. La central es `applications`, que une al estudiante con la oferta. De ella cuelgan las
entrevistas, la bitácora, las entregas y el chat.

**¿Cómo llegan los mensajes al instante?**
Con WebSockets. El navegador mantiene una conexión abierta con Laravel Reverb. Al guardar un mensaje, Laravel manda un
aviso y el navegador del otro lado pide el contenido a la API.

**¿Alguien puede espiar un chat ajeno?**
No. Los canales son privados y se autorizan con la sesión, y el aviso ni siquiera lleva el texto. La API revisa en cada
petición que la conversación sea suya; si no, responde 404. Tampoco los lee el administrador desde la app.

**¿Cómo se calcula la compatibilidad?**
Es el porcentaje de habilidades de la oferta que tiene el estudiante. Se calcula al momento y no se guarda, así
nunca queda desactualizada.

**¿Cómo manejas la seguridad?**
Contraseñas con hash, sesión en cookie httpOnly, protección CSRF, límite de intentos, validación en el servidor y
permisos revisados en cada ruta.

**¿Qué pasa si alguien cambia el id en la URL para ver datos de otra empresa?**
El backend revisa que el registro sea de su empresa. Si no lo es, responde 404, para no revelar que existe.

**¿Qué pasa si dos reclutadores seleccionan a la vez al último candidato?**
La oferta se bloquea dentro de una transacción. El segundo espera, y al continuar ve que ya no hay cupos.

**¿Qué pasa si oculto un botón, pero alguien llama a la API directamente?**
El permiso se revisa también en el backend, así que recibe un 403.

**¿Cómo agregas un permiso nuevo?**
En `CompanyPermission`, en la ruta con `company.can` y en `permisos.js` del frontend.

**¿Qué es una migración?**
Un archivo que describe un cambio a la base. Permite que todos los equipos tengan la misma estructura y deja historial.

**¿Cómo sabes que funciona?**
Hay 200 pruebas automáticas del backend, y los módulos recientes también se probaron en el navegador.

**¿Usa inteligencia artificial?**
El asistente que se ve es una demostración con respuestas fijas. La compatibilidad es un cálculo, no IA.

**¿Qué mejorarías?**
Paginar en el servidor, poner los correos en cola, agregar pruebas al frontend y guardar el historial de estados.

**¿Tú programaste todo esto?**
Responde con la verdad; lo que sigue es una propuesta que puedes ajustar: *"Usé un asistente de IA para escribir el
código. Yo definí los requisitos, las reglas, los permisos y las prioridades con los revisores, y probé las
funciones. También estudié cómo está construido y puedo explicarlo."* Esta guía es para que la última frase sea cierta.

> **Si no sabes algo**, no inventes. Funciona mejor: *"No lo recuerdo con exactitud, pero sé dónde está; se lo
> muestro."* Y abres el archivo.

---

## 14. Aprende tocando el proyecto

### Comandos para mirar sin romper nada

Desde `ConectaSV_BE`:

```powershell
php artisan db:show --counts
```
```powershell
php artisan db:table applications
```
```powershell
php artisan migrate:status
```
```powershell
php artisan route:list --path=api/student
```
```powershell
php artisan test --filter=ApplicationTest
```

En orden: tablas con su cantidad de filas, columnas y llaves de una tabla, migraciones aplicadas, rutas del
estudiante y pruebas de postulaciones.

> **Cuidado:** no ejecutes `migrate:fresh`, `migrate:reset` ni `db:wipe`. **Borran toda tu base de datos.**

### Plan de estudio

**Día 1. El recorrido completo.** Repite la sección 4 con el código abierto. En el navegador, pulsa F12, ve a *Red*
y postula con una cuenta demo. Busca la petición y mira qué envió y qué respondió.

**Día 2. La base de datos.** Dibuja de memoria `users`, `companies`, `offers` y `applications` con sus relaciones. Compáralo
con 5.2. Luego abre la tabla `applications` en pgAdmin y sigue una fila hasta su estudiante y su oferta.

**Día 3. Seguridad.** Abre [routes/api.php](../../ConectaSV_BE/routes/api.php), elige cinco rutas y di en voz alta quién puede
usarlas. En el navegador, busca la cookie de sesión y comprueba que dice *HttpOnly*.

**Día 4. Reglas.** Lee [ApplicationFlow.php](../../ConectaSV_BE/app/Support/ApplicationFlow.php), que tiene menos de 100
líneas, y explica cada `if`.

**Día 5. Ensayo.** Pide a alguien que te haga las preguntas de la sección 13.

### Tu primer cambio

1. En `StoreApplicationRequest.php`, cambia `max:1000` por `max:500`.
2. Haz lo mismo con `maxLength` en `ModalPostular.jsx`.
3. Pruébalo en el navegador y corre `php artisan test --filter=ApplicationTest`.
4. Revisa con `git diff` qué cambiaste y deshazlo si no lo quieres conservar.

Con eso habrás tocado validación, interfaz y pruebas. También verás por qué una regla está en dos lados: el frontend
ayuda al usuario y el backend protege.

### Para seguir aprendiendo mientras avanza

Cuando se programe un módulo nuevo, pide también: *"explícame qué tablas agregaste, por qué, y cómo viaja la
petición"*. Es mucho más fácil entenderlo por partes que todo al final.

---

## 15. Glosario

| Término | En palabras simples |
|---|---|
| **API** | Las direcciones que ofrece el backend para que otros programas le pidan cosas |
| **REST** | Estilo de API: la dirección dice *qué* (`/offers`) y el método dice *qué hacer* (GET, POST...) |
| **GET / POST / PUT / PATCH / DELETE** | Leer / crear / reemplazar / cambiar una parte / borrar |
| **JSON** | Formato de texto para intercambiar datos |
| **Endpoint** | Una dirección concreta de la API |
| **ORM** | Herramienta que convierte filas de la base en objetos del lenguaje |
| **Middleware** | Filtro que revisa la petición antes del controlador |
| **Migración** | Archivo que describe un cambio a la estructura de la base |
| **Seeder** | Archivo que carga datos iniciales |
| **Hash** | Transformación de un solo sentido: se puede comparar, pero no revertir |
| **Cookie httpOnly** | Dato que guarda el navegador y que JavaScript no puede leer |
| **CSRF** | Ataque en el que otro sitio usa tu sesión para actuar en tu nombre |
| **XSS** | Ataque que mete JavaScript ajeno en tu página |
| **CORS** | Regla del navegador sobre qué sitios pueden llamar a una API |
| **Proxy** | Intermediario que reenvía peticiones |
| **WebSocket** | Conexión que queda abierta para que el servidor pueda avisar sin que le pregunten |
| **Canal privado** | Tema al que solo se suscribe quien el backend autoriza |
| **Transacción** | Grupo de cambios que se guardan todos o ninguno |
| **Condición de carrera** | Error cuando dos operaciones simultáneas se estorban |
| **N+1** | Hacer una consulta extra por cada fila en vez de una sola |
| **SPA** | Aplicación web que no recarga la página al navegar |
| **`.env`** | Archivo con contraseñas y configuración de cada equipo. No se sube a git |
| **Commit** | Punto guardado en la historia del código |

---

**Documentos relacionados:** [ESTADO.md](contexto/ESTADO.md) dice en qué va el proyecto y qué sigue.
[DECISIONES.md](contexto/DECISIONES.md) dice por qué cada regla es como es. Si el proyecto cambia, los números y las
tablas de esta guía hay que actualizarlos.
