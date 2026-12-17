# TRASPASO · chat B (calificación, Katrin, resultados, empresa) · rama `boris/calificacion`

Encargo: hacer que la calificación, Katrin, `#results` y `#employer`/`#candidate-live` funcionen con IA real.
Plazo: todo probado el 18-dic a las 12:00 Berlín. Sin push ni PR: la planificación junta ramas.
Base del método: `investigacion-hyperbound-2026-12-17.md`, sección 08 (resultado por código, ficha sí/no, alertas aparte).

## Cómo probar
- Servidor local con la API: `node tools/serve-trial.js` → http://localhost:8792/app/trial/ (lee `.env.local`; recoge la clave sin reiniciar).
- Sin voz: en la consola del navegador `MAYBE_HOUR.simulate('good')` (o `'average'`, `'bad'`, o `['jonas-good','aylin-average','tom-bad']`)
  dispara `call:ended` con las transcripciones de `app/trial/data/test-calls.js`. Luego `#results`, `#employer`, `#candidate-live`.
- Pruebas sin gasto: `node --test api/_grade/grade.test.js` (26 en verde).
- Prueba con IA real (gasta): `node api/_grade/live-check.js` (9 llamadas × 3; pasa si resultado, alertas y coachability coinciden y se repiten).

## Hecho (commits)
- 113591e Motor de calificación `api/_grade/` + `api/grade-call.js`.
- f7acc01 `js/hour.js` (escucha `call:ended`), Katrin con IA en `#debrief`, `#results` con datos reales; consejo unificado en `data/results.js`.
- 4d4e63d `#employer`/`#candidate-live` reales: llamada a llamada, alertas, coachability con citas, notas vs transcripción, mercado (`api/market-review.js`).
- 7bd9312, 76b1105, f1bf0df: frases sin IA en 2.ª persona, columna coach en vivo, servidor con clave en caliente, respaldo sin red.

## Contrato con el chat A
`document.dispatchEvent(new CustomEvent('call:ended', { detail: { prospect, mode, startedAt, durationMs, endedBy, turns, whispers, notes, disposition } }))`
y `track('call.ended', detail)`. `hour.js` lo escucha y también lo relee de `TRIAL_LOG` al recargar.
Si el registro en el CRM (`call.disposition`, con `prospect` si no es Jonas) llega después, la llamada se recalifica sola al abrir una pantalla.

## Archivos tocados fuera de mi carril (cambio mínimo)
- `app/trial/index.html`: una línea `<script src="js/hour.js?v=1217b"></script>` antes de `js/router.js`.
- `tools/serve-trial.js` (nuevo, solo para probar en local).

## Falta
- [ ] Prueba con IA real: espera a que Boris ponga `OPENAI_API_KEY` en `.env.local`.
- [ ] Revisión independiente del código (en curso) y corregir lo que salga.
- [ ] Recorrido final en navegador 1440/375, claro/oscuro, con IA real.

## Decisiones
- Consejo de Katrin único: «When a buyer pushes back, ask one question before you answer it.» (brief, 09). Unificado en
  `data/results.js` y en el texto de coachability de `js/employer.js`.
- Modelo: `OPENAI_GRADE_MODEL` o `OPENAI_REVIEW_MODEL` o `gpt-6.1-terra`, temperatura 0 si el modelo la acepta.
- Plazo por petición 9 s (cabe en los 10 s por defecto de Vercel); a los 4,5 s sale una petición gemela.
- Resultado = código (Booked si hay día y hora dichos en la llamada; Advanced si salió el dolor o se acordó email/prueba/llamada sin hora).
- «How they work» del candidato en vivo: no se puntúa (no hay datos); se dice así en pantalla.
- La nota de Katrin para la empresa del candidato en vivo la escribe el código con los hechos de la hora, sin veredicto.
