---
name: cierre
description: Cierre de sesión de ConectaSV. Actualiza reportes/docs/contexto (estado y decisiones), verifica, ofrece commit y push para que el otro equipo tenga todo, y apaga backend y frontend. Úsalo cuando el usuario escriba /cierre o diga que termina la sesión.
---

# Cierre de sesión

El usuario abre un chat nuevo en cada sesión y trabaja en dos equipos (PC de escritorio y laptop).
Lo que no se sube a GitHub no llega al otro equipo. Responder en español.

## 1. Revisar qué pasó

- `git status --short` y `git log --oneline -5` desde la raíz del repo.
- Repasar la conversación: lo terminado, las decisiones de producto que tomó el usuario, los problemas
  que costaron tiempo y lo que quedó a medias.
- Si hubo cambios de código que no se verificaron en esta sesión, correr `php artisan test`
  (en `ConectaSV_BE`) y `pnpm lint` + `pnpm build` (en `ConectaSV_FE`). Anotar el resultado real;
  nunca decir que algo pasa sin haberlo visto.

## 2. Actualizar `reportes/docs/contexto/`

**`ESTADO.md`** (reescribir, no solo agregar):
- "Última actualización": fecha AAAA-MM-DD y equipo. Si no sabes en qué equipo estás, pregunta.
- Mover a "Hecho y en commit" lo que ya tenga commit (con su hash corto).
- "Hecho, pendiente de commit": lo terminado sin commit y cómo se verificó.
- "Siguientes pasos": la lista en orden, quitando lo terminado y agregando lo nuevo.
- "Trabajo a medias": si algo quedó sin terminar, decir exactamente dónde quedó, qué archivos toca
  y cuál es el siguiente paso concreto. Si no, "Nada".

**`DECISIONES.md`**: agregar con fecha las decisiones de producto nuevas en su sección (o una
sección nueva) y corregir las que cambiaron. No poner detalles de implementación que ya dice el código.

## 3. `CLAUDE.md` (solo si hace falta)

Solo lo estable y útil para todas las sesiones: una convención nueva, una trampa que costó tiempo,
un comando nuevo. El estado del trabajo NO va ahí.

## 4. Memoria local

Si el usuario mostró una preferencia nueva sobre **cómo** trabajar, guardarla en la memoria local
(nota `forma-de-trabajo`). Lo del proyecto va en `reportes/docs/contexto/`, no en la memoria.

## 5. Commit y push

- Mostrar qué se subiría (código + `reportes/docs/contexto/`) y proponer un mensaje en español al estilo del
  historial. **Esperar el sí del usuario** antes de hacer commit y antes de hacer push.
- Si el usuario no quiere commitear el código todavía, avisarle que el otro equipo no tendrá ni el
  código ni el contexto actualizado hasta que lo suba.
- No subir `.env` ni archivos con secretos.

## 6. Apagar los servidores

El usuario quiere que se apaguen al cerrar (después del commit y push, o de que diga que no).

1. `preview_list`: detener con `preview_stop` el backend, Reverb y el frontend que aparezcan ahí (los
   levantó `/inicio` o Claude durante la sesión).
2. Si `curl` a `http://127.0.0.1:8000/api/ping` o `http://localhost:5173/` todavía responde, es un
   servidor que el usuario abrió por su cuenta (p. ej. en su terminal): no matar procesos ajenos,
   solo avisarle que sigue corriendo.

## 7. Responder

Un resumen corto: qué se hizo y cómo se verificó, qué quedó subido y qué no, que los servidores
quedaron apagados (o cuál sigue corriendo), y con qué conviene empezar la próxima sesión. Recordar que en el otro equipo basta con escribir `/inicio`.
