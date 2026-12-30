# ConectaSV

Plataforma que conecta estudiantes universitarios de El Salvador con empresas: empleos, prácticas
profesionales y servicio social (horas sociales). Proyecto académico con revisiones periódicas.

- **Idioma:** el usuario escribe en español; responder en español. Textos de la UI en español.
- **Estado del trabajo y decisiones de producto:** en [`reportes/docs/contexto/ESTADO.md`](reportes/docs/contexto/ESTADO.md)
  y [`reportes/docs/contexto/DECISIONES.md`](reportes/docs/contexto/DECISIONES.md). Leerlos antes de proponer trabajo.
- **Sesiones:** el usuario abre un chat nuevo por sesión y trabaja en dos equipos (PC de escritorio y
  laptop). Empieza con `/inicio` (git pull + leer el contexto) y termina con `/cierre` (actualizar
  `reportes/docs/contexto/` + commit y push). Lo que no está en GitHub no llega al otro equipo.

## Estructura

```
ConectaSV_BE/   Laravel 12 (API REST, Sanctum, PostgreSQL en desarrollo, SQLite en memoria en tests)
ConectaSV_FE/   React 19 + Vite 8 + Ant Design 6 + axios + react-router 7 (pnpm, Node 24)
reportes/       Reportes de avance que entrega el usuario (es su bóveda de Obsidian)
reportes/docs/  Contexto entre sesiones (contexto/) y GUIA_TECNICA.md
"Detalles que debo de cambiar para e.md"   Lista de cambios pedidos por los revisores
```

### Backend (`ConectaSV_BE`)
- Rutas en `routes/api.php`, agrupadas por rol: `student`, `company` (owner y reclutadores),
  `company` + `company.owner` (solo owner), `admin`. Middlewares propios: `role:<rol>`, `company.owner`.
- Cada bloque se arma así: migración → modelo → FormRequest → API Resource → controlador → rutas →
  test de feature en `tests/Feature/`. Los mensajes de validación van en español.
- Tareas programadas en `routes/console.php` (`model:prune`, `offers:close-expired`).
  En local: `php artisan schedule:work`.
- Catálogos con seeders (`CatalogSeeder`, `UniversitySeeder`, `TagSeeder`...). El admin se crea con
  `AdminSeeder` usando `ADMIN_PASSWORD` del `.env`: **nunca mostrar ni copiar ese valor**.
- Mensajes en vivo: Laravel Reverb (`php artisan reverb:start`, puerto 8080; `reverb` en `.claude/launch.json`).
  Vite reenvía `/app` a Reverb. Los avisos no llevan contenido: el navegador lo pide a la API. Si está
  apagado, los mensajes se guardan igual y el navegador los consulta cada 10 s (`hooks/useMensajeria.js`).
- Correo en desarrollo: Mailpit (SMTP 1025, web 8025). Ejecutable:
  `C:\Users\allan\Desktop\Code Cosas\Mailpit\mailpit.exe`.

### Frontend (`ConectaSV_FE/src`)
- `api/*.js`: un objeto por recurso (`companyOffersApi`, `adminApi`...) que devuelve `r.data.data`.
  Errores con `parseApiError` (`api/errors.js`): 422 → `fieldErrors` para `form.setFields`.
- `layouts/DashboardLayout.jsx`: layout único de los 3 roles, configurado en `DASHBOARDS`
  (menú, título, datos del `<Outlet>`). Páginas en `pages/estudiante`, `pages/empresa`, `pages/admin`.
- La sesión viene de `useAuth()` (`user`, `refreshUser`). Es una cookie httpOnly de Laravel (Sanctum SPA):
  el frontend no guarda token. `api/client.js` usa `baseURL: '/api'` y Vite la reenvía al backend.
- Utilidades compartidas: `utils/ofertas.js` (textos de ofertas), `utils/telefono.js`.

## Convenciones

- **Permisos de empresa:** cada pantalla o función nueva de empresa trae sus permisos de rol
  (`app/Support/CompanyPermission.php`, middleware `company.can` en la ruta, `src/utils/permisos.js`
  y el menú/botones). Sin eso no se puede dar en los roles. Ver DECISIONES.md › Roles de empresa.
- **Ant Design solo en pantallas nuevas o que se toquen**; no migrar pantallas viejas por gusto.
  Usar las props de **v6**: Alert `title` (no `message`), Space `orientation` (no `direction`),
  Drawer `size` (no `width`), `destroyOnHidden`, Divider `titlePlacement`.
- **Modales:** siempre `components/dashboard/ModalApp` (centrado, plantilla del 2026-12-15; no usar
  Drawer). Con formulario: `<button type="submit" hidden />` para que Enter envíe, `autoFocus` en el
  primer campo y el botón del pie con `htmlType="submit" form="<id>"` o `form.submit()`.
  Grupos de campos con `SeccionModal`.
- Fechas en formularios: `<Input type="date">` con strings `YYYY-MM-DD`. `dayjs` está instalado solo
  porque lo pide Ant Design (locale `es` en `main.jsx`); no usarlo en formularios. Excepción: si hay que
  bloquear días o elegir el mes en que abre, `DatePicker` guardando el string (`FormRegistro`, `FormTarea`).
- **Listas:** `components/dashboard/ListaUnificada` + `FilaLista` (filas de alto fijo, paginación
  según el alto de la pantalla, clic en la fila = detalle en `ModalApp`), con
  `components/dashboard/BarraFiltros` en `filtros`. Nada de `Table`. Toda lista nueva va así
  (DECISIONES.md › Frontend).
- Comentarios del código en español, explicando el porqué de las reglas de negocio.
- Lint: `react-hooks/set-state-in-effect` (derivar en vez de copiar estado en efectos) y
  `react-refresh/only-export-components` (hooks en su propio archivo).

## Comandos

```powershell
# Backend (desde ConectaSV_BE)
php artisan test                      # toda la suite; --filter=NombreTest para una
php artisan migrate
php artisan route:list --path=api/company

# Frontend (desde ConectaSV_FE)
pnpm lint
pnpm build
```

El usuario suele tener ya corriendo el backend en `127.0.0.1:8000` y Vite en `localhost:5173` (y Reverb en `127.0.0.1:8080`).
Antes de levantar servidores, revisar si ya están arriba y usar esos (`.claude/launch.json` existe
para cuando no lo están).

## Preparar un equipo nuevo

Lo que git no trae y hay que hacer en cada equipo:

1. `ConectaSV_BE/.env` a partir de `.env.example`: datos de PostgreSQL, `ADMIN_PASSWORD`, `DEMO_PASSWORD`, Mailpit
   (`MAIL_HOST=127.0.0.1`, `MAIL_PORT=1025`), `SESSION_DRIVER=database`, y `DB_PERSISTENT=true` (en Windows abrir cada conexión a PostgreSQL cuesta
   ~110 ms), y las `REVERB_*` con `BROADCAST_CONNECTION=reverb`. Luego `php artisan key:generate` si es un `.env` nuevo.
2. `composer install`, `php artisan migrate --seed` y `php artisan storage:link` en `ConectaSV_BE`.
3. `pnpm install` en `ConectaSV_FE`.
4. Datos de demo (opcional): `php artisan db:seed --class=DemoSeeder` en `ConectaSV_BE`. Crea cuentas
   `*.demo` con la contraseña `DEMO_PASSWORD` (nunca mostrarla); al repetirlo, reemplaza solo esas cuentas.
5. Mailpit descargado aparte (en la PC de escritorio está en `C:\Users\allan\Desktop\Code Cosas\Mailpit`).

Cada equipo tiene su propia base de datos: los usuarios, empresas y ofertas creados en uno no aparecen
en el otro.

## Trampas conocidas

- `php artisan tinker archivo.php` se queda colgado. Usar `php artisan tinker --execute '...'` o un
  script PHP aparte que haga `require 'vendor/autoload.php'`, cargue `bootstrap/app.php` y llame
  `->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap()`.
- Los tests corren en SQLite y desarrollo en PostgreSQL: SQL crudo puede pasar los tests y fallar en
  Postgres (p. ej. alias de `count(*)`). Siempre dar alias explícitos y probar el endpoint real.
  En `LIKE`, escapar con `escape '!'`, nunca con `'\'`: en Postgres da "Invalid parameter number" (`Inbox::search`).
- Tests: `TestCase` manda `Referer` del frontend en todas las peticiones (sin él, login y registro
  responden 400) y su `withToken` olvida guards y sesión al cambiar de usuario. Los tests todavía
  usan tokens Bearer (`createToken`) para cambiar rápido de usuario, aunque la API ya no los emite.
- `env()` lee `$_SERVER`/`$_ENV` (donde se carga el `.env`) antes que `getenv()`: en tests, un
  `putenv()` solo no pisa lo que tenga el `.env` del equipo (ver `DemoSeederTest`).
- Vite usa **React Compiler**: puede leer `estado.campo` al renderizar aunque solo se use en un callback.
  Con estado que puede ser `null`, usar `estado?.campo` (si no, página en blanco).
- Tests en procesos paralelos: los que usan `Storage::fake` comparten carpeta y fallan entre sí; van
  todos en un mismo proceso (`grep -l 'Storage::fake' tests/Feature/*Test.php`).
- La app corre en UTC: para "hoy" o vencimientos de cara al usuario, usar `America/El_Salvador`.
- En la PC de escritorio no está instalado `gh`: un PR se abre desde la web de GitHub. Se trabaja
  directo en `main` salvo que el usuario pida una rama.
- Editar `use App\...` de PHP con la herramienta Edit, no con sed/Python (se comen las `\`).
- Después de `pnpm add`/`pnpm install` con Vite corriendo, reiniciar el frontend: pnpm puede mover
  carpetas de `node_modules/.pnpm` y Vite queda en blanco ("Outdated Optimize Dep" / ENOENT).
- Dentro de `.contenido` (el área con scroll) usar textos ocultos con `.admin-solo-lector` y nunca
  sobre una `<table>` directo (envolverla en un div): una tabla no respeta el alto de 1px.
- Probar en el navegador: crear usuarios temporales (`tmp-*@prueba.test`) con una contraseña al azar
  generada en el momento (guardada en el scratchpad, nunca en el repo), iniciar sesión en el formulario
  y **borrarlos al terminar**. No tocar los datos reales del
  usuario (hay empresas, ofertas y usuarios suyos en la base).

## Reglas de trabajo

- Commits solo cuando el usuario lo pida; uno por bloque, mensajes en español al estilo del historial
  ("Sistema de invitaciones de reclutadores", "Opción de recuperación de contraseña").
- Antes de empezar un bloque grande, hacer las preguntas de producto necesarias (el usuario prefiere
  decidir campos, estados y permisos antes de que se programe).
- Confirmar antes de borrar datos reales.
- Al terminar un cambio: tests del backend, `pnpm lint` y `pnpm build`, y prueba en el navegador.
