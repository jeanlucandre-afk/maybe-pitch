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

## Falta

- Pruebas con Realtime, micrófono y red falsos (`api/_voice/buyers.test.js`).
- Revisión en navegador 1440/375, claro/oscuro, con el motor en vivo simulado.
- Guion de prueba para Boris y `app/trial/VOICE.md`.

## Sin comprobar

- Nada se ha probado contra OpenAI de verdad (no hay `.env.local` todavía).
