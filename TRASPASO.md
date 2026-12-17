# TRASPASO · chat A (voz de la hora de prueba)

Rama `boris/voz` (sale de `design/trial`). Sin push ni PR: la planificación junta las ramas.
Encargo: llamadas de la hora de prueba con voz real (Jonas, Aylin, Tom), susurros a Katrin, respaldo guionizado,
contrato `call:ended` para el chat B. Lista de terminado: puntos 1, 2, 3 y 10.

## Hecho

- `api/_voice/buyers.js`: las tres personas del brief (apertura, escalera de revelación, cuándo dicen sí, cuándo se
  resisten, fin de llamada, reglas comunes: dicen que son IA, nunca ayudan, mismos hechos).
- `api/realtime-session.js`: `?prospect=jonas|aylin|tom` da la sesión del comprador; sin parámetro, Mara igual que antes.
- `api/katrin-whisper.js`: Katrin contesta un susurro en una línea (texto). Solo sabe lo del CRM.
- `assets/voice/buyer-call.js`: motor de voz (el de Mara, sin la diapositiva). Lo carga `app/trial/js/call.js`.
- `app/trial/js/call.js`: `#call`, `#call-jonas|aylin|tom`, voz en vivo, respaldo guionizado, `call:ended`.
- `app/trial/data/call.js`: guiones de respaldo de Aylin y Tom.
- `app/trial/js/crm.js`: se marca a Aylin tras registrar a Jonas, y a Tom tras Aylin; ficha y calendario de cada llamada.
- `api/_voice/dev-server.js`: servidor local (`node api/_voice/dev-server.js` → http://localhost:3010/app/trial/).
- `api/_voice/buyers.test.js`: 48 pruebas sin gastar créditos (Realtime, micrófono, red y reloj falsos). Mara sigue con 139 en verde.
- Navegador: recorrido completo sin clave (guion) y con un motor de voz simulado (burbujas en vivo, silenciar, espera,
  línea caída con «Try again», susurro, colgar, registro, `call:ended`), a 1440 y 375, claro y oscuro.
- `app/trial/VOICE.md` (técnico) y `PRUEBA-VOZ.md` (guion de prueba para Boris, en español).

- Paquete 2 del chat C aplicado (`da62d86`): prompts con sus apartados, fecha del mundo, voz y `eagerness` por comprador
  (Tom pasa a `ash`), silencio 8/20 s, corte por comprador (Aylin cuelga), segunda objeción y otros añadidos en `extras`
  (se quitan con `BUYER_EXTRAS=off`). Los saludos siguen siendo los del brief de Luc, no los del paquete.
- `call:ended` añade `buyerVersion`, `endReason`, `recording`, y en cada turno `endMs` y `latencyMs`. Nada se quitó.
- Grabación de cada llamada en vivo en IndexedDB del navegador; `window.TRIAL_AUDIO.url(id)` para B.
- `api/_voice/simulate-buyers.js`: comercial simulado en texto (gasta créditos; lo ejecuta Boris).

- Revisión independiente (un agente, sin la conversación): 10 fallos, todos arreglados en `55cee0c`. El más grave: si el
  saludo del comprador fallaba, la llamada quedaba muerta en vez de pasar al guion. Ahora «descuelga» con el primer sonido.
- Pruebas: 75 de los compradores y 139 de Mara, en verde.

- Barrera de calidad de voz (encargo de la planificación, 17-dic tarde): banco de pruebas con estudiante TTS por WebRTC
  (`api/_voice/quality/`), llamadas reales con OpenAI, arreglos de lo que fallaba (atascos del detector de turnos, cuelgue
  sin voz, turnos fantasma con línea inventada, respuestas dobles), red de seguridad (guion si la línea no vuelve, botón
  Push to talk, avisos de micrófono). Informe y tabla: `CALIDAD-VOZ.md`.

## Falta

- La prueba hablando de verdad (Boris, con `PRUEBA-VOZ.md`) cuando ponga la clave en `.env.local`.

## Sin comprobar

- Nada se ha probado contra OpenAI de verdad (no hay `.env.local` todavía).

## Commits

Ver `A-voz-estado.md` en la carpeta de notas compartidas de la planificación (lista de SHA y avisos para juntar ramas).
