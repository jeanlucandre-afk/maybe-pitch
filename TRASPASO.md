# TRASPASO · chat B (calificación, Katrin, resultados, empresa) · rama `boris/calificacion`

Encargo: hacer que la calificación, Katrin, `#results` y `#employer`/`#candidate-live` funcionen con IA real.
Plazo: todo probado el 18-dic a las 12:00 Berlín. Sin push ni PR: la planificación junta ramas.
Base del método: `investigacion-hyperbound-2026-12-17.md`, sección 08 (resultado por código, ficha sí/no, alertas aparte).

## Hecho
- [x] Pieza 1 · Motor de calificación (`api/_grade/`, `api/grade-call.js`): resultado Booked/Advanced/Not advanced
  calculado por código con los datos que extrae la IA (día, hora, quién va); ficha sí/no por etapa con cita literal
  y `atMs`; alertas rojas aparte; cifras por código (`stats.js`); respaldo por reglas con la misma forma.
  Pruebas sin gasto: `node --test api/_grade/grade.test.js` (23 en verde). Transcripciones de prueba (9):
  `app/trial/data/test-calls.js`. Servidor local con la API: `node tools/serve-trial.js` → http://localhost:8792/app/trial/

## Falta
- [ ] Prueba con IA real (necesita `.env.local` con OPENAI_API_KEY): `node api/_grade/live-check.js` (×3, mismo resultado).
- [ ] `js/hour.js`: escucha `call:ended`, califica, guarda en sessionStorage.
- [ ] Katrin con IA en `#debrief` (un solo consejo, el del brief).
- [ ] `#results` con datos reales. `#employer`/`#candidate-live` reales + revisión del mercado.
- [ ] Navegador 1440/375, claro/oscuro, sin errores.

## Decisiones
- Consejo de Katrin único: «When a buyer pushes back, ask one question before you answer it.» (brief, 09).
- Modelo: `OPENAI_GRADE_MODEL` o `OPENAI_REVIEW_MODEL` o `gpt-6.1-terra`, temperatura 0 si el modelo la acepta.
- Plazo por petición 9 s (cabe en los 10 s por defecto de Vercel); a los 4,5 s sale una petición gemela.
