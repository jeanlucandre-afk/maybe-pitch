# TRASPASO · DISEÑO 4 (serio) · rama `boris/serio` · carpeta `C:\dev\maybe-serio`

> Al día: 18-dic 02:00 (Berlín). Plazo final 07:30. Servidor: `$env:PORT=3050; node api/_voice/dev-server.js`.
> **SUBIDO (SHA FINAL de esta noche): `origin/boris/serio` = `a76418f`** (18-dic ~01:55; estado del commit en GitHub: Vercel success). Anterior: `8c15832`. Boris autorizó (por la
> planificación, 01:20) subir `boris/serio` cada vez que una pieza funcione (441/441 y recorrido sin errores), sin force-push y sin
> tocar otras ramas, para que Luc vea siempre lo último en Vercel. Nunca subir nada roto.
> El diseño 3 sigue intacto en `boris/rediseno` (no tocar). Si el 4 no llega bien, va el diseño 2 (`boris/final-v3`).

## Qué pidió Boris (por orden)
1. Diseño 4 = el 3 corregido: serio, retratos pequeños, papel y blanco, datos y procedencia. Muestra de 3 pantallas: hecha.
2. Portada nueva para empresas («See the work, not the CV»): se hizo y Boris la RETIRÓ (punto 4). `js/cover-pro.js` borrado; queda en el historial (`5d29366`).
3. 18-dic, tras probarlo en vivo: navegación «súper confusa» → barra SUPERIOR fija igual en todas las pantallas con los nombres de Luc
   (Overview | Candidate: Onboarding · CRM · Live call · 1:1 · Results | Company: Cohort · Candidate | Presenter), acciones dentro de
   cada pantalla, una línea que diga qué es cada pantalla; y dejar EVIDENTE que el resultado llega al final (candado en la barra,
   tarjeta neutra al colgar, estado claro si se abre Results antes). Aplicar a TODAS las pantallas.

4. 18-dic 01:00, corrección: SIN portada ni «Overview». La demo es el software: la raíz abre `#onboarding`, como en Luc. La barra
   queda: Candidate (Onboarding · CRM · Live call · 1:1 · Results) | Company (Cohort · Candidate) | Presenter. La bienvenida de
   Katrin: su mensaje centrado y protagonista, sobrio, con subtítulos y su voz; sin columna lateral (avisado a D).

## Hecho (commits en `boris/serio`)
- `aaa4d29` barra superior (`js/nav-pro.js`, `css/nav-pro.css`), menú Presenter pequeño, `PRO.hour()`, `PRO.next()`, `PRO.head()`,
  `PRO.facts()`; botones dentro de la pantalla (`<div data-acts>` o propios); Results bloqueado con explicación; tarjeta al colgar.
- `465dbe0` `app/trial/PRO.md`: la guía del diseño 4 para quien construya.
- `3ede347` capturas `muestra-serio/NAV-*.png`.
- `c72fc3a` abrir `#call-<pid>` ya no marca solo: pantalla previa con «Call Jonas»; solo marca directo lo que lleve `data-dial`.
- 441/441 pruebas; `git diff --stat HEAD -- api assets` vacío; llamada con motor de voz simulado bien a 1440 y 375.

## Juntado (18-dic 01:20): toda la demo está en diseño 4
- C, CRM: `boris/s-crm` f798cf2 → `4202582`. B, Candidate y sub-vistas de Cohort: `boris/s-empresa` d0a89ab → `3d5f927`.
  D, Onboarding y 1:1 (primera entrega): `boris/s-katrin` bd1f6bb → `51eb16d`. Etiquetas `antes-de-juntar-s-*`.
- Recorrido completo de la hora con clics (motor de voz simulado, micrófono falso) a 1440×900 y 375×812: 36 paradas, sin errores
  de consola, sin desborde lateral, sin barra de reserva abajo, sin data-peep. Guion: `scratchpad/walk.cjs`.
- axe: sin fallos de contraste; arreglados los avisos de estructura de mis pantallas (`fe891df`).
- Tablero de todas las pantallas: `muestra-serio/TODAS-1440.png`. Navegación: `muestra-serio/NAV-1440.png`, `NAV-375.png`.

## Juntado después (01:25)
- C final `12621a9` → `35b3df3` (agenda y tareas bajo la cola, aviso abajo a la izquierda, hora de ejemplo, `data-dial`).
- D segunda entrega `df6deff` → `8c15832` (1:1 terminado como página de lo que te llevas, arreglos de 375 y 1024, accesibilidad).
- Recorrido completo repetido sobre `8c15832` a 1440 y 375: sin errores. 441/441 dos veces.

## Juntado al final (01:50)
- D: Onboarding en una columna centrada, el mensaje de Katrin como reproductor protagonista, los cuatro pasos debajo y el chat
  solo cuando Katrin escribe (`b105aee`), y arreglos de accesibilidad (`811ff42`) → `a76418f`.
- 441/441; recorrido completo de la hora a 1440 y 375 sin errores; tablero nuevo `muestra-serio/TODAS-1440.png`.

## Falta (nada bloquea)
- B se quedó sin cupo: su pulido final (la `dl` de la ficha en Candidate, aviso moderado de axe) no llegó. Lo juntado funciona.
- Limpieza opcional: `peep.js`, `call-room.*`, `review-room.*`, la isla de reserva (nadie las usa).
- Nota del guion de prueba: el micrófono falso de Chromium a veces da «quiet»; `walk.cjs` ahora reintenta. No es un fallo de la app.

## Sin comprobar
- Voz real de OpenAI (no hay clave aquí), calificación y Katrin con IA, Safari, teléfono físico.

---

# CERRADO (17-dic, noche): este diseño NO va al inversor

Decisión de Boris, por la planificación: «muy bonito, pero parece un videojuego; le quita seriedad y credibilidad». Al inversor va la v3 del chat D
con la voz v2. Este diseño queda guardado en `boris/rediseno` y, unido a la voz, en `boris/final`. Nada pendiente ni programado.

## Por qué parece un videojuego (para no repetirlo)

Cada pieza por separado era defendible; lo que falla es la suma:
- Dibujos a pantalla completa en **todas** las salas. En la v3 son retratos pequeños, y ahí sí parecen marca.
- Fondos enteros de color saturado que cambian en cada pantalla (violeta, lima, lila, violeta noche).
- Bocas que se mueven, sombras que se encienden, puntos que laten y salas que se abren en círculo.
- Titulares gigantes y en tono de juego («Day one», «One question got Jonas talking»).

Error de método: enseñé **una** sola dirección y solo a Boris. La próxima vez, dos muestras de la misma pantalla (una sobria y una atrevida) antes de
construir, y la pregunta directa: «¿le darías dinero a la empresa que enseña esto?».

## Qué sirve en un tono serio

Por orden de valor. La idea es lo que se aprovecha, no el aspecto.

1. **La misma frase del comprador y qué contestó cada candidato** (`#employer`). Es el argumento de MAYBE en una pantalla. En serio: la frase arriba, una
   lista con retrato pequeño, respuesta, resultado y origen, sobre blanco. Código: `js/employer.js`.
2. **Portada que explica MAYBE** (`#start`): «One hour of a real sales job» y una frase. En serio: una línea de tiempo de la hora con seis pasos y la
   vista de la empresa al final, sin puertas de colores. Código: `map()` en `js/rooms.js`.
3. **Resultados de uno en uno** (`#results` a `#results-5`): un hallazgo por pantalla, con su cita y su audio. En serio: una página sobria con los cinco
   hallazgos en orden y titulares neutros («Your question at 0:29 led to the real problem»). Código: `rsMoments()` en `js/review-room.js`; elige por regla, sin IA.
4. **La hora del candidato como línea de tiempo**, con cada prueba en el momento en que pasó y su hoja de detalle. Casi no cambia: quitar el dibujo
   grande y pasar a fondo blanco. Código: `js/employer.js`.
5. **Subtítulos grandes en la llamada** y un estado «pensando» mientras llega la respuesta: la espera de la voz deja de parecer un fallo.
   En la v3 cabe junto al retrato, sin mover bocas. Código: `callVoice()` en `js/call-room.js`.
6. **Registrar la llamada con una pregunta** («What came out of it?») y una sola acción principal por pantalla.
7. **La voz grabada de Katrin** (`app/trial/audio/`, siete frases): sirve en el vídeo de bienvenida de la v3 tal como está.

## Utilidades que no dependen del diseño

- «Load a sample hour» y «Start over» (`mapDo()` en `js/rooms.js` y el primer script de `index.html`): llenar o limpiar la demo antes de enseñarla.
- `ROOM.listen(audio)`: el nivel de un audio mientras suena. Sirve para una onda sobria en el reproductor.
- La sala de la llamada se dibuja en un archivo aparte (`js/call-room.js`) sin tocar `js/call.js`: permite cambiar el aspecto sin chocar con la voz.

Si algo de esto se lleva a la v3, va por piezas y copiando la idea. Unir esta rama trae el diseño entero.

---

# TRASPASO · chat E · rediseño radical (rama boris/rediseno, sale de boris/diseno d40ade1)

- FASE 1 hecha (17-dic noche): dirección «Una hora con personas» en `DIRECCION.md`; maqueta real en `direccion/maqueta/`
  (`peep.js` = personaje que habla y puntos de la voz; `rooms.js`/`rooms.css` = salas e isla); capturas en `direccion/capturas/`
  (1440 y 375). Verla: `PORT=3021 node api/_voice/dev-server.js` → http://localhost:3021/direccion/maqueta/
- Boris dijo que sí (17-dic, ~21:40): construir, voz de Katrin en la bienvenida (la graba el chat A) y sin modo oscuro.
- FASE 2, BASE hecha: `app/trial/js/rooms.js` (isla, mapa, personajes que sobreviven a los repintados, transición), `js/peep.js`, `css/rooms.css`,
  `js/call-room.js` + `css/call-room.css` (la llamada; `js/call.js` sin tocar; `css/call.css` ya no se carga). Guía: `app/trial/ROOMS.md`.
  Comprobado: 404/404; llamada guionizada y con motor de voz simulado (hablar, pensar, corte, pulsar para hablar, espera, registrar,
  `call:ended`) a 1440, 1024 y 375; unión con `boris/voz` sin conflictos y probada. SIN comprobar: voz real de OpenAI (no hay clave en esta copia).
- RESULTADOS hechos: `js/review-room.js` + `css/review-room.css` (cinco momentos y `#results-all`); `js/results.js` conserva los datos, el reproductor y las
  pestañas. Los titulares son frases fijas elegidas por regla, no IA. Si nada abrió la conversación, son cuatro momentos.
- Límite conocido: «Load a sample hour» no trae audio (el `TRIAL_AUDIO` real gana al simulado); sin grabación el botón dice «Replay» y no «Hear».
- JUNTADO TODO (17-dic, 23:00), por encargo de la planificación: F (boris/r-katrin ba30950 y 14af9ce), G (boris/r-crm 730bcb5) y H
  (boris/r-empresa d98a6c1 y 22a41c4). Sin conflictos. Para volver atrás: etiquetas `antes-de-juntar-*`.
- Mapa: «Load a sample hour» recarga con una hora de ejemplo completa (llamadas a los 14, 24 y 34 min) y cada sala lleva la etiqueta
  «Sample hour»; «Start over» la borra. Las dos preguntan una vez si hay algo que perder.
- Teclas para quien presenta: `m` abre el mapa, `[` y `]` recorren las salas, flechas en resultados y empresa.
- Unión de prueba con `boris/voz` (ca613ab): sin conflictos, 441/441 pruebas, hora completa recorrida con el guion.
- SIN comprobar: voz real de OpenAI (boca, puntos, subtítulos en vivo), nota y Katrin con IA, Safari, un teléfono físico.

---

# TRASPASO · chat D · rediseño de la hora de prueba (rama boris/diseno, sale de boris/demo 900c5bf)

Encargo: cambio notable de UI y UX. Plazo: 08:30 del 18-dic. Sin push ni PR (la planificación junta).

## Estado
- FINAL (17-dic noche): v3 aprobada por Boris y aplicada a TODO: #onboarding, #crm (portada, buzón, chat, calendario,
  deals, ficha, contactos, llamadas, tareas, secuencias, informes), #call, #debrief, #results, #employer, #candidate-*,
  barra del presentador. Comprobado: 404/404 pruebas; recorrido con clics a 1440 y 375, claro y oscuro, sin errores en
  consola y sin desbordes de página (el único error de red es el 503 de /api/realtime-session: sin clave de OpenAI en
  esta copia, la llamada usa el guion, como antes); contraste AA con axe-core: 0 fallos en 18 vistas, claro y oscuro.
  Capturas en `final/v3/` (1440 y 375, claro y oscuro), antes en `final/antes/`, `final/LADO-A-LADO-*.png` (18).
  `final/` NO está en git (31 MB): queda en disco. Sin tocar: api/, assets/, data/, hour.js, call.js, debrief.js,
  onboarding.js, router.js. Sin push.
- v3 (17-dic, tras «los colores no son de MAYBE»): colores de la web de MAYBE (papel #fbfaf6, tinta #0b0b0f, violeta
  #7c3aed, lima #d4f53c como rotulador, panel violeta con degradado y puntos), Geist como en la web. Empresa y CRM con la
  estructura v2; candidato con tarjetas por llamada y panel de decisión fijo; resultados rehechos como revisión de llamada
  (resumen en 3 tarjetas, llamada elegida, pasos, reproductor, transcripción | pestañas). Capturas y lado a lado en
  `muestra-v3/`. 404/404 pruebas; prueba de clics sin errores. Espero el sí de Boris a la v3.
- v2 (17-dic, tras «solo cambiaste los colores»): cambio de ESTRUCTURA en `#employer`, `#candidate-*`, `#results` y
  `#crm` (portada). Capturas y lado a lado en `muestra-v2/` (`antes/` = 900c5bf). Espero el sí de Boris a la v2.
  Piezas nuevas compartidas: `fold()`/`openFold()` en core.js (secciones plegables que recuerdan si están abiertas),
  `.band`, `.fold`, `.tag`, botones `onband`/`ghostband` en trial.css. 404/404 pruebas en verde; prueba de clics sin errores.
- PARADA DE MUESTRA hecha: dirección nueva aplicada a `#employer` y `#results`. Capturas en `muestra/` (1440 y 375 claro,
  1440 oscuro; `ANTES-*` = cómo estaba). Espero el sí de Boris antes de seguir con el resto de pantallas.
- Dirección: modo claro por defecto (oscuro solo si se elige), fondo gris azulado claro con paneles blancos, tinta azul
  marino (no negro), violeta de marca en botones y selección, verde = cerró/cumplió, ámbar = avanzó/a mejorar,
  rojo = alerta. Tipos: Figtree (texto) + Bricolage Grotesque (títulos); monoespaciada solo en marcas de tiempo.
  Procedencia como etiqueta discreta (punto de color) y una sola línea de fuente por sección.
- Archivos compartidos tocados: `trial.css` (tokens y piezas), `index.html` (fuentes, claro por defecto, ?v=1217d),
  `js/core.js` (claro por defecto, fuente del hexágono). `tools/shots.cjs`: capturas con Playwright (solo para revisar).
- Lógica intacta: mismos ids, clases y data-* que usan los scripts; no se tocó api/, assets/voice/, datos ni MAYBE_HOUR.

## Falta (tras el sí)
- Aplicar a #onboarding, #crm, #call, #debrief, #candidate-*, barra del presentador; candidato con veredicto arriba.
- Pruebas node --test (404), recorrido completo 1440/375 claro y oscuro, capturas en `final/`.

---

# TRASPASO · rama boris/demo (junta boris/voz y boris/calificacion)

## Chat A · voz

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

- Ronda definitiva de la barrera (6 llamadas reales, configuración real): 0 frases cortadas, 0 solapes, 0 atascos, hechos
  correctos, IA cuando se pregunta, no ayuda, 6/6 terminan como su ficha. Latencia percibida mediana 1,29 s (objetivo < 1 s: no
  se cumple; explicado en `CALIDAD-VOZ.md`). Gasto total ≈ 4,4 $ (55 llamadas reales). Katrin probada contra OpenAI (3–4 s).
- Configuración final: `gpt-realtime-2.1`, `reasoning: low`, turnos decididos por el navegador (0,8 s sin voz; si no puede medir,
  el servidor con `server_vad`), voces Jonas `cedar`, Aylin `marin`, Tom `ash`, transcripción `gpt-4o-transcribe`.
- Error de método encontrado y corregido: el servidor local guardaba el código de `api/` en caché; ahora lo recarga en cada
  petición. Las comparaciones `minimal`/`mini`/`1.5` de esa tarde no valen.

- **Voz v2 (encargo urgente de la planificación, 17-dic noche, tras la prueba de Luc)**: informe y tablas en `CALIDAD-VOZ-v2.md`.
  - **GPT-Live** (`gpt-live-1.1`) existe y se midió contra Realtime en los mismos casos: gana (respuesta percibida p50 1,78 s
    frente a 2,39 s; 0 intromisiones en las pausas largas de Luc; interrupción en 0,72 s). **Es el motor por defecto**:
    `assets/voice/buyer-live.js` (misma interfaz que `buyer-call.js`) + `api/live-session.js` (la sesión la crea el servidor).
    `?engine=realtime` vuelve a Realtime; si GPT-Live no arranca, la llamada sigue sola con Realtime.
  - Realtime v2 (reserva): eco (el micrófono se reabre con los altavoces en silencio), interrumpir al comprador, espera
    adaptable (0,8 → 1,7 s), `reasoning: minimal` por defecto (0,3 s menos), prompts más cortos y «pide que lo repita».
  - `call.js` carga los dos motores; `vercel.json` gana `api/live-session.js` con `maxDuration` 20 (una clave, carril de B).
  - Revisión independiente del motor nuevo: 8 fallos, arreglados con prueba. Después: tras un acuerdo el silencio solo pide
    la despedida (no la frase de cierre, que B leería como «sin acuerdo»); las frases dichas a la vez no se parten.
  - Altavoces (Luc probó sin cascos): los dos motores miden el eco en cada llamada; lo que suena mientras habla el comprador no
    se le manda salvo una interrupción clara por encima del eco. GPT-Live solo lo activa si hay eco (con cascos, dúplex completo;
    `?duplex=1` lo quita). Medido con 40 % de eco: de frases cortadas y preguntas sin contestar a llamadas correctas.
  - Pruebas: `live.test.js` 31, `buyers.test.js` 95, `mara.test.js` 139, `quality.test.js` 5, en verde.

- **Voz de Katrin en la bienvenida** (encargo de la planificación, 17-dic noche): 7 mp3 en `C:\dev\maybe-rediseno\app\trial\audio\`
  (`katrin-welcome-1..7.mp3`, carpeta del chat E; los commitea él). `gpt-4o-mini-tts`, voz **`coral`**, con instrucciones de tono.
  Guion: `node api/_voice/quality/katrin-welcome.js` (recorta, normaliza a −16 LUFS, mp3 mono 128 kbps; `--check` solo mide).

## Falta

- La prueba hablando de verdad (Boris, 18-dic 9:00, guion en `CALIDAD-VOZ-v2.md` §8): voces de GPT-Live de oído (`cinder`,
  `marin`, `meridian`; se prueban otras con `?livevoice=`), y comparar con `?engine=realtime`.
- Variables en Vercel: solo `OPENAI_API_KEY` (opcionales `OPENAI_LIVE_VOICE_JONAS|AYLIN|TOM`, `OPENAI_LIVE_MODEL`).
- Desplegar `api/live-session.js` (función nueva) junto con el resto.

## Sin comprobar

- Con voz humana real: nada (todo con estudiante sintético).
- GPT-Live se equivocó 1 vez en una decisión (Tom dijo «Let me think about it.» con sus dos condiciones cumplidas; 1 de 19);
  reforzada la instrucción y medido de nuevo (ver `CALIDAD-VOZ-v2.md` §5).

## Commits

Ver `A-voz-estado.md` en la carpeta de notas compartidas de la planificación (lista de SHA y avisos para juntar ramas).

## Chat B · calificación

# TRASPASO · chat B (calificación, Katrin, resultados, empresa) · rama `boris/calificacion`

Encargo: hacer que la calificación, Katrin, `#results` y `#employer`/`#candidate-live` funcionen con IA real.
Plazo: todo probado el 18-dic a las 12:00 Berlín. Sin push ni PR: la planificación junta ramas.
Base del método: `investigacion-hyperbound-2026-12-17.md`, sección 08 (resultado por código, ficha sí/no, alertas aparte).

## Cómo probar
- Servidor local con la API: `node tools/serve-trial.js` → http://localhost:8792/app/trial/ (lee `.env.local`; recoge la clave sin reiniciar).
- Sin voz: en la consola del navegador `MAYBE_HOUR.simulate('good')` (o `'average'`, `'bad'`, o `['jonas-good','aylin-average','tom-bad']`)
  dispara `call:ended` con las transcripciones de `app/trial/data/test-calls.js`. Luego `#results`, `#employer`, `#candidate-live`.
- Pruebas sin gasto: `node --test api/_grade/grade.test.js` (31 en verde).
- Prueba con IA real (gasta): `node api/_grade/live-check.js` (9 llamadas × 3; pasa si resultado, alertas y coachability coinciden y se repiten).

## Hecho (commits)
- 113591e Motor de calificación `api/_grade/` + `api/grade-call.js`.
- f7acc01 `js/hour.js` (escucha `call:ended`), Katrin con IA en `#debrief`, `#results` con datos reales; consejo unificado en `data/results.js`.
- 4d4e63d `#employer`/`#candidate-live` reales: llamada a llamada, alertas, coachability con citas, notas vs transcripción, mercado (`api/market-review.js`).
- 7bd9312, 76b1105, f1bf0df: frases sin IA en 2.ª persona, columna coach en vivo, servidor con clave en caliente, respaldo sin red.
- d4649be Paquetes 1 y 3 del chat C: rúbrica de Plotline (5 secciones, 18 comprobaciones met/partial/missed/no aplica, mismos ids
  para los 3 compradores), resultado y coachability por código, alertas por regla + IA, CRM contra la llamada, corrección por la
  empresa (lógica), adaptador de resultados con bien/mejorar/practica por regla fija, cifras con rango y fuente, curva de la hora.
  Más 8 de los 9 hallazgos de la revisión independiente (llamadas repetidas, citas de una palabra, día/hora solo donde se acordó…).
- 94c5fcb Paquete 4: orden por nota con el resultado al lado, motivo obligatorio al invitar, cuadrícula candidato × etapa,
  ficha por llamada con Edit (motivo obligatorio, registro `score_override`), dónde intervenir / qué reforzar, integridad.

## Contrato con el chat A
`document.dispatchEvent(new CustomEvent('call:ended', { detail: { prospect, mode, startedAt, durationMs, endedBy, turns, whispers, notes, disposition } }))`
y `track('call.ended', detail)`. `hour.js` lo escucha y también lo relee de `TRIAL_LOG` al recargar.
Si el registro en el CRM (`call.disposition`, con `prospect` si no es Jonas) llega después, la llamada se recalifica sola al abrir una pantalla.
Campos añadidos por A y leídos aquí: `startedAt` en ISO (también acepta milisegundos), `turns[].endMs`/`latencyMs`, `buyerVersion`, `recording`.

## Archivos tocados fuera de mi carril (cambio mínimo)
- `app/trial/index.html`: una línea `<script src="js/hour.js?v=1217b"></script>` antes de `js/router.js`.
- `tools/serve-trial.js` (nuevo, solo para probar en local).
- `vercel.json`: bloque `functions` con `maxDuration` para `api/grade-call.js` (30 s), `api/katrin.js` (15 s) y `api/market-review.js` (30 s).

## Falta
- [x] Prueba con IA real (ver abajo).
- [x] Revisión independiente del código: 9 hallazgos, todos corregidos (d4649be, 94c5fcb).
- [x] Reproductor de audio en `#results` y `#candidate-live` con `recording` + `TRIAL_AUDIO.url(id)` de A (rama `boris/voz`, 18c58ac).
  Sin grabación o sin `TRIAL_AUDIO`: no hay reproductor, queda la transcripción. Prueba: `MAYBE_HOUR.simulate('good', { audio: true })`.
- [ ] Recorrido final en navegador 1440/375, claro/oscuro, con IA real.

## Prueba con IA real (17-dic, tope de gasto 3 $)
- `live-check.js` 9 llamadas × 3: **todas como se espera** (paquete 1, 3.9): buenas 87–95, normales 46–61, malas 5–8,
  distancia buena−mala ≥ 79; resultado y alertas idénticos en las 3 repeticiones; la nota se mueve ≤ 5.
- Ajustes hechos para llegar ahí: las «normales» de prueba eran flojas (rehechas), «send me something short» no es email
  acordado, una duda final anula el acuerdo, el tipo trial/email lo decide el código, el comercial no es asistente,
  la pregunta de precio de Tom no es objeción, y la pregunta tiene que ir antes de la respuesta (reglas).
- Katrin con IA: responde en ~1 s, no da otro consejo, rechaza «dime mi nota» (línea de guion). Mercado: 9/9 en 1,6 s.
- Tiempo por calificación: 4–8 s, a veces 13 s → plazo 20 s y `maxDuration` 30 s en `vercel.json`.
- Gasto acumulado de mis pruebas: ≈ 1,8 $ (cada corrida completa ≈ 0,33 $; Katrin + mercado ≈ 0,06 $).
- Límite conocido: con frases ambiguas («nunca más os pasará») una alerta de promesa falsa puede aparecer 1 de cada 3 veces.

## Decisiones
- «A medias» = 0,5 (paquete 1, 3.1), no 0.
- «Practica esto» en resultados = el tip de la comprobación fallada que más pesa (paquete 3); el consejo de Katrin sigue siendo
  el del brief y es la comprobación `asked_before_answering` (coachability).
- Consejo de Katrin único: «When a buyer pushes back, ask one question before you answer it.» (brief, 09). Unificado en
  `data/results.js` y en el texto de coachability de `js/employer.js`.
- Modelo: `OPENAI_GRADE_MODEL` o `OPENAI_REVIEW_MODEL` o `gpt-6.1-terra`, temperatura 0 si el modelo la acepta.
- Plazo de la calificación 20 s (medido con IA real); sin petición gemela por lentitud (duplicaba el gasto), sí un reintento si falla.
- Resultado = código (paquete 1, 3.6): Booked si se acordó demo o llamada con día y hora dichos donde se acordó; Advanced si se acordó prueba o email, o salió el dolor; si no, Not advanced.
- «How they work» del candidato en vivo: no se puntúa (no hay datos); se dice así en pantalla.
- La nota de Katrin para la empresa del candidato en vivo la escribe el código con los hechos de la hora, sin veredicto.
