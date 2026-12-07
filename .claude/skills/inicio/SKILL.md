---
name: inicio
description: Inicio de sesión de ConectaSV. Trae lo último de GitHub, lee el estado del proyecto (docs/contexto) y propone con qué seguir. Úsalo cuando el usuario escriba /inicio o abra un chat nuevo preguntando en qué íbamos.
---

# Inicio de sesión

El usuario abre un chat nuevo en cada sesión y trabaja en dos equipos (PC de escritorio y laptop).
El contexto viaja con git en `docs/contexto/`. Responder en español.

## 1. Traer lo último

Desde la raíz del repo:

1. `git status --short` y `git branch --show-current`.
2. Si hay cambios locales sin commit, **no hacer pull todavía**: avisar al usuario qué archivos son
   (pueden ser trabajo de una sesión anterior en este mismo equipo) y preguntar qué hacer.
3. Si está limpio: `git pull`. Si falla (sin internet, conflicto), decirlo y seguir con lo local,
   avisando que el contexto podría no ser el último.
4. `git log --oneline -5`.

## 2. Leer el contexto

- `docs/contexto/ESTADO.md`: dónde quedamos, qué falta y el orden de los siguientes pasos.
- `docs/contexto/DECISIONES.md`: solo las secciones del tema que toque hoy.
- Fíjate en el equipo de "Última actualización". Si fue en el otro equipo y el trabajo siguiente
  depende de la base de datos, recordar que la BD de este equipo es otra (puede faltar
  `php artisan migrate` o datos de demo).

## 3. Revisar el entorno (rápido)

- Si el pull trajo migraciones nuevas (`ConectaSV_BE/database/migrations`) o cambios en
  `composer.json` / `package.json`, avisar que hay que correr `php artisan migrate`,
  `composer install` o `pnpm install`, y ofrecer hacerlo.
- No levantar servidores todavía; el usuario suele tenerlos corriendo.

## 4. Responder

En pocas líneas:
- Dónde quedamos: lo último hecho y en qué equipo.
- Qué sigue según `ESTADO.md`, con la recomendación primero.
- Si `ESTADO.md` tiene "Trabajo a medias", empezar por ahí.
- Si lo siguiente es un bloque nuevo, hacer las preguntas de producto antes de programar.
