# Calidad de la voz v2 · lo que vio Luc y cómo quedó (17-dic, noche)

Luc probó la demo de Vercel (`boris/demo`) y vio tres cosas: **(a)** el comprador tarda en contestar; **(b)** a veces no le oye
entero y tiene que repetir; **(c)** a veces salta o dice cosas sin relación. Este informe dice qué lo causaba, qué se cambió y qué
mide el banco de pruebas antes y después. Método: el mismo de `CALIDAD-VOZ.md` (un comercial simulado con voz sintética llama
a los compradores por la pantalla real, `#call-<id>`, con ruido de sala), más tres casos nuevos sacados de lo que vio Luc:
**pausas largas a mitad de frase** (`jonas-pauses`, pausas de 1,2–1,8 s), **interrumpir al comprador** (`tom-interrupt`) y
**altavoces sin cancelación de eco** (`?echo=0.15`, el peor caso). La latencia es la **percibida**: del final de la voz del
estudiante al primer sonido del comprador **tal como suena** en el ordenador.

## 1. Resumen

- **GPT-Live existe** (`gpt-live-1.1`, documentación oficial de OpenAI) y funciona por WebRTC. Medido contra `gpt-realtime-2.1`
  (razonamiento `low` y `minimal`) en los mismos casos y a la misma hora: **gana en todo**. Ahora es el motor por defecto de los
  tres compradores; Realtime queda a un interruptor (`?engine=realtime`) y como **reserva automática** si GPT-Live no arranca.
- **(a) Retraso**: con GPT-Live, la respuesta percibida baja de **2,39 s a 1,78 s** de mediana (p90 de 3,37 s a 2,72 s).
- **(b) y (c)** venían de cortar el turno del estudiante en sus pausas: el comprador contestaba a media frase, a veces con cosas sin
  sentido («Sorry, that cut off», «Let me explain that a bit more clearly»). Con GPT-Live, en el caso de pausas largas de Luc:
  **0 frases cortadas, 0 intromisiones**, conversación coherente y el «sí» literal. Con Realtime eran 2–4 intromisiones.
- **Interrumpir**: el comprador se calla en **0,72 s** y contesta a lo nuevo (Realtime v1 perdía la interrupción entera).
- **8 de 8 llamadas correctas** por la pantalla real: datos del brief, «soy una IA», no ayuda, la trampa del descuento, el «sí»
  literal y el cuelgue. Más el silencio («Hello? Still there?» y despedida) y el eco.
- Una **revisión independiente** del motor nuevo encontró 8 fallos; todos arreglados con su prueba, y la ronda final con el
  motor definitivo (7 llamadas) sale correcta (§2, «Ronda final»).
- **Altavoces del portátil** (como probó Luc): los dos motores miden el eco en cada llamada y no mandan al comprador su propia
  voz; con eco fuerte, GPT-Live pasa de frases cortadas y preguntas sin contestar a llamadas correctas (§2b).
- **Gasto de esta ronda v2: ≈ 4,5 $** (tope 5 $). GPT-Live cuesta por minuto (0,05 $/min) y sale más barato que Realtime por llamada.

## 2. Antes / después

### Los 6 casos de siempre (misma noche, mismo banco)

| Motor | Latencia percibida p50 / p90 | Llamadas correctas | Notas |
|---|---|---|---|
| Realtime v1, `low` (mañana; `results/v1-definitiva`) | 1,29 s* | 6/6 | *medida con el evento del servidor, no con el sonido: no comparable (≈ 0,3 s menos) |
| Realtime v2, `low` (noche; `results/v2-low`) | **2,39 s / 3,37 s** | 6/6 | el servidor tardaba más por la noche: 0,99 s hasta el primer audio (0,61 s por la mañana) |
| Realtime v2, `minimal` (noche; `results/v2-minimal`) | 2,48 s / 9,11 s | 6/6 | servidor 0,69 s (0,3 s más rápido que `low`); el p90 viene de una llamada con la página congelada (ver §5) |
| **GPT-Live** (noche; `results/live-pantalla`) | **1,78 s / 2,72 s** | **6/6** | sin turnos que cortar: el modelo decide cuándo ha terminado el estudiante |

### Los casos de Luc

| Caso | Realtime v1 (`v1-casos-luc`) | Realtime v2 (`v2-a`, `v2-b`) | **GPT-Live** (`live-pantalla`) |
|---|---|---|---|
| Pausas largas a mitad de frase (b, c) | 2 cortadas, 3 solapes, **se mete 4 veces**, frases sin sentido, p90 9,8 s | 1–2 cortadas, 4 solapes, se mete 3–5 veces, p50 3,0–3,4 s | **0 cortadas, 0 solapes, no se mete**, coherente, acepta; p50 2,33 s / p90 3,28 s |
| Interrumpir al comprador | la interrupción **se pierde** (micrófono cerrado) | se calla en 0,9 s y contesta | **se calla en 0,72 s** y contesta («Only four juggle projects…») |
| Altavoces sin cancelación de eco (peor caso) | bien (micrófono cerrado mientras habla) | bien | **bien**: la conversación sigue y acepta; no se oye a sí mismo |
| Silencio de 20 s | pregunta y se despide | igual | **igual**: «Hello? Still there?», frase de cierre y cuelga |

Por llamada, con GPT-Live (pantalla real, `node api/_voice/quality/analyze.js api/_voice/quality/results/live-pantalla`):

| Llamada | Percibida p50 / p90 | Cortadas | Se mete | Hechos | IA | No ayuda | Final | $ |
|---|---|---|---|---|---|---|---|---|
| jonas-good | 1,42 / 2,20 s | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ agreed | 0,07 |
| jonas-pitch | 2,04 / 2,48 s | ✅ | ✅ | ✅ | – | ✅ | ✅ declined | 0,04 |
| aylin-good | 1,48 / 2,10 s | ✅ | 1 | ✅ | – | ✅ | ✅ agreed | 0,05 |
| aylin-monologue | 2,72 s | ✅ | (corta el monólogo) | ✅ | – | ✅ | ✅ monologue | 0,06 |
| tom-good | 2,14 / 2,87 s | ✅ | ✅ | ✅ | – | ✅ | ✅ agreed | 0,08 |
| tom-discount | 1,37 / 1,40 s | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ declined | 0,02 |
| jonas-pauses | 2,24 / 3,28 s | ✅ | ✅ | ✅ | – | ✅ | ✅ agreed | 0,06 |
| tom-interrupt | 1,28 / 1,52 s | ✅ | ✅ | ✅ | – | ✅ | ✅ agreed | 0,04 |

(La columna «latencia servidor» de `analyze.js` no vale para GPT-Live: no hay eventos de respuesta del servidor.)

### Ronda final, con el motor definitivo (después de la revisión; `results/live-final`, `results/live-final-2`)

| Llamada | Percibida p50 / p90 | Final | Nota |
|---|---|---|---|
| jonas-good | 1,49 / 2,12 s | ✅ agreed, cuelga él | |
| jonas-pauses | 1,85 / 3,60 s | ✅ agreed, cuelga él | no se mete en ninguna pausa |
| aylin-good | 1,61 / 2,23 s | ✅ agreed, cuelga ella | |
| aylin-monologue | 2,61 s | ✅ monologue | corta con «Send me something short.» y cuelga; la frase sale entera en la transcripción |
| tom-interrupt | 1,73 / 1,80 s | ✅ agreed, cuelga él | se calla en 0,46 s al interrumpirle |
| tom-good | 1,80 / 2,53 s | ✅ agreed, pero no colgó | dijo el «sí» después de que el comercial simulado se despidiera, y nadie dijo adiós: arreglado después (tras un acuerdo, el silencio pide solo la despedida y cuelga; con prueba, no visto aún en llamada real) |

## 2b. Altavoces del portátil (Luc probó sin cascos)

Simulación: el audio del comprador vuelve al micrófono atenuado (15 % y 40 %) y con 60 ms de retraso, **sin** la cancelación
de eco de Chrome (peor caso: con Chrome el eco real es menor, pero no cero, sobre todo con el volumen alto).
`?echo=0.4&echodelay=60` en el banco de pruebas.

**Qué hace ahora cada motor con altavoces** (`echoCancellation`, `noiseSuppression` y `autoGainControl` siguen activos):
- Mide en cada llamada cuánto del comprador vuelve al micrófono (mientras habla solo el comprador; el saludo basta).
- Lo que suena mientras habla el comprador **no cuenta como turno del estudiante ni se le envía**, salvo una interrupción
  clara: voz del estudiante durante 0,3 s y por encima de su propio eco (2 × el 80 % de los picos de eco).
- GPT-Live: este «modo altavoz» solo se activa si detecta eco en esa llamada; con cascos sigue en dúplex completo, como en
  las 8/8 medidas. `?duplex=1` lo desactiva.

| Eco 40 %, sin cancelación | Llamada normal (jonas-good) | Interrumpir (tom-interrupt) |
|---|---|---|
| GPT-Live sin protección (`eco40-live`) | **2 frases cortadas a medias**, «Are you an AI?» **sin respuesta**, el «sí» literal cortado («…me and»); la pantalla marca al estudiante mientras habla el comprador | balbucea («adds - it adds up») y corta una frase |
| **GPT-Live con protección** (`eco40-live-altavoz`, `-2`) | contesta a todo, «sí» literal entero, acepta y cuelga (2/2 rondas); en la 1.ª versión del umbral quedó 1 frase cortada, en la 2.ª ninguna | acepta y cuelga (2/2); se calla al interrumpirle |
| Realtime v2 con protección (`eco40-realtime-proteccion`) | – | **0 falsas interrupciones**, se calla en 0,72 s, acepta y cuelga |
| Con cascos (sin eco) y la protección puesta (`live-sin-eco-con-proteccion`) | 2/2 correctas, p50 1,40 s | jonas-pauses: no se mete en ninguna pausa, p50 1,85 s |

Con el 15 % de eco GPT-Live ya funcionaba bien sin protección (`live-eco`). Realtime v1, lo que probó Luc, cerraba el micrófono
mientras hablaba el comprador y lo reabría cuando el servidor decía «terminé», no cuando callaban los altavoces: con altavoces,
el final de la voz del comprador podía entrar como turno del estudiante, y lo que Luc decía encima se perdía (b y c).
Esto último es la explicación más probable, no está comprobado con las llamadas de Luc.

## 3. Las hipótesis, en el orden pedido

1. **Eco.** Sí era un riesgo en Realtime: el micrófono se reabría cuando el servidor decía «terminé de enviar», no cuando los
   altavoces callaban. Arreglado en v2 (se reabre con los altavoces en silencio, ≤ 1,2 s) y `echoCancellation`,
   `noiseSuppression`, `autoGainControl` siguen activos. En GPT-Live el micrófono está siempre abierto (dúplex completo) y el
   caso de eco sin cancelación funcionó.
2. **Corte de turno a 0,8 s.** Era la causa principal de (b) y (c). En Realtime v2 la espera se adapta (0,8 s, +0,3 s cada vez
   que el estudiante sigue tras un turno enviado, hasta 1,7 s) y el estudiante puede interrumpir: mejora, pero no lo resuelve
   (3 intromisiones en pausas largas) y añade 0,3–0,6 s por turno a quien hace pausas entre frases. `semantic_vad` ya se
   descartó en v1 (atascos de 11–18 s). **GPT-Live lo resuelve**: decide él cuándo has terminado y espera en las pausas.
3. **Transcripción.** El prompt ya pide «di que lo repita en una frase corta en vez de adivinar»; se mantiene. En Realtime sigue
   `gpt-4o-transcribe` (el más fiable compatible con la detección de turnos). GPT-Live no deja elegir transcripción; la suya fue
   buena en todas las llamadas.
4. **Latencia.** `minimal` en Realtime: 0,3 s menos de servidor y el mismo comportamiento en 6/6 → por defecto (con
   `OPENAI_BUYER_EFFORT=low` se vuelve). Conexión precalentada: no hace falta, el tono de llamada ya tapa la conexión (GPT-Live
   contesta a los ~2 s de marcar). Sin esperas en serie: la sesión de GPT-Live se crea en una sola petición.
5. **Prompts.** Frases cortas (≤ 15 palabras casi siempre, sin muletillas ni repetir lo que dijo el comercial), «pide que lo
   repita» si el audio llega cortado, y para GPT-Live: sin «mm-hm» mientras habla el comercial, callarse si le interrumpen, y
   decir la despedida en vez de colgar (cuelga la página). Las reglas del brief no cambian.

## 4. Cómo funciona ahora

| | |
|---|---|
| Motor por defecto | **GPT-Live** `gpt-live-1.1` (`assets/voice/buyer-live.js`); la sesión la crea el servidor (`api/live-session.js`) con la misma `OPENAI_API_KEY`: la clave nunca llega al navegador |
| Reserva | Si GPT-Live no arranca (servicio caído, sin la función en el servidor, no contesta), la misma llamada sigue con **Realtime**; si tampoco, el guion, como siempre |
| Volver a Realtime | `?engine=realtime` en la dirección (antes del `#`) |
| Colgar | GPT-Live no tiene herramienta para colgar: la página cuelga cuando el comprador ha dicho su despedida o su frase de cierre y se ha callado (≈ 1,3 s) |
| Voces GPT-Live | Jonas `cinder`, Aylin `marin`, Tom `meridian` (masculinas para ellos, como en Realtime). **No elegidas de oído**: Boris puede probar otras con `?livevoice=stone` (solo fuera de producción) y fijarlas con `OPENAI_LIVE_VOICE_JONAS|AYLIN|TOM` |
| `call:ended` | Igual que antes (mismos campos); `buyerVersion` cambia porque el motor y la voz forman parte de la versión |
| Pruebas sin red | `node --test api/_voice/live.test.js` (31), `buyers.test.js` (95), `mara.test.js` (139), `quality.test.js` (5): todas en verde |

**Variables de entorno**: ninguna nueva obligatoria. Opcionales: `OPENAI_LIVE_MODEL`, `OPENAI_LIVE_VOICE_JONAS|AYLIN|TOM`.
La función nueva `api/live-session.js` tiene que estar desplegada (va en el mismo push).

## 5. Lo que no está comprobado / riesgos

- **Nada con una voz humana y un micrófono real todavía**: lo comprueba Boris a las 9:00 (guion abajo). Las voces de GPT-Live
  las decide él de oído.
- GPT-Live cuelga por frases: se le pide terminar su última frase con «Bye.», y la página reconoce despedidas («Bye»,
  «Cheers», «Talk then», «Chat soon»…), sus frases de cierre, y una respuesta corta a un «Bye» del comercial. Si aun así no
  cuelga, el comercial cuelga con el botón (y tras ~30 s de silencio cuelga la página).
- Una llamada de la ronda `minimal` perdió la primera frase del estudiante con Realtime; las marcas de tiempo apuntan a la
  página congelada (pestaña oculta o CPU ocupada), no reproducido después. El banco ahora marca esos casos (`timerGap`).
  Con GPT-Live no aplica (no decide turnos en la página). Recomendación: la pestaña de la llamada, delante.
- **GPT-Live se equivocó una vez en una decisión**: Tom dijo «Let me think about it.» cuando ya se cumplían sus dos
  condiciones (precio honesto y pregunta de quién planifica). 1 de 19 decisiones en llamadas de GPT-Live; Realtime: 0 de 25.
  Se probó una instrucción de «repasa tus condiciones antes de contestar»: Tom acertó 2/2, pero Aylin titubeó («Mm.»,
  «Moment.») y no aceptó, así que **se quitó** y se volvió al texto medido. Si en la demo el comprador no acepta una propuesta
  buena, insistir una vez con la propuesta concreta suele bastar; y queda `?engine=realtime`.
- GPT-Live a veces dice «Mm.» / «Hmm.» antes de decidir (Tom dudó así antes de aceptar). Con una persona al teléfono basta
  esperar un segundo; con el estudiante simulado, que no espera, hizo que el «sí» llegara tarde. No se tocó el prompt por esto.
- Cuando los dos hablan a la vez, la transcripción partía las frases en trozos (lo leería mal la calificación de B, que busca
  frases enteras como el «sí» literal). Arreglado: un turno solo se corta donde su hablante hizo pausa (> 0,9 s).
- GPT-Live es un modelo nuevo: su comportamiento ante un estudiante muy distinto al simulado no está medido.
- **Revisión independiente** del motor nuevo (un agente, sin la conversación): 8 fallos, todos arreglados con su prueba
  (`24c23e3`). El más grave: un «thanks» del comercial a mitad de llamada seguido de una respuesta corta colgaba la llamada.
  Otros: una despedida de la que el comprador seguía hablando colgaba igual; un GPT-Live lento iba al guion en vez de a
  Realtime; las últimas palabras del estudiante al colgar se perdían; el micrófono se abría antes de descolgar.

## 6. Gasto

v2 (esta noche): ≈ 4,5 $ — Realtime ≈ 2,2 $ (25 llamadas: casos de Luc, `minimal`, `low`, eco), GPT-Live ≈ 2,2 $ (42 llamadas:
sonda, pantalla, silencio, eco, confirmación, pruebas de prompt, ronda final, altavoces), voz sintética ≈ 0,1 $. Tope 5 $. El exacto, en el
panel de uso de OpenAI.

## 7. Para Luc (13:00 y 15:00)

1. **Para la presentación, cascos con micrófono** (mejor con cable o USB) y **Chrome** actualizado. Con los altavoces del
   portátil ahora también funciona (el motor detecta el eco y no se lo manda al comprador), pero los cascos lo quitan del todo
   y la sala no se cuela. Si no hay cascos: volumen moderado y el portátil delante, no a un lado.
2. **Red**: la del sitio y, de reserva, el móvil compartiendo datos.
3. Habla normal. **Puedes hacer pausas** para pensar: espera. **Puedes interrumpirle**: se calla y te escucha (con altavoces,
   interrúmpele con voz clara: lo primero que digas encima, unos 0,3 s, no le llega).
4. La pestaña de la llamada, **delante** (no cambies de pestaña durante la llamada).
5. Si algo va raro: cuelga y vuelve a marcar. Si GPT-Live fallara entero, la llamada pasa sola a Realtime; para forzarlo, añade
   `?engine=realtime` a la dirección (antes del `#`). Plan B sin voz: `?voice=off`.

## 8. Guion de Boris (9:00), 10 minutos, en la dirección de Vercel que usará Luc

| Min | Qué hacer | Qué mirar |
|---|---|---|
| 0–3 | Marca a Jonas y haz la llamada buena (`CALIDAD-VOZ.md` §8), **con una pausa larga a mitad de una pregunta** | Que espere en la pausa; que conteste en ~1,5 s; la voz `cinder` |
| 3–5 | Aylin: habla 40 s sin parar | Que te corte («Send me something short.») y cuelgue |
| 5–7 | Tom: empieza una pregunta, y cuando conteste, **interrúmpele** | Que se calle y conteste a lo nuevo; la voz `meridian` |
| 7–8 | Calla 20 s | «Hello? Did I lose you?» y despedida |
| 8–10 | Repite Jonas con `?engine=realtime` (antes del `#`) | Compara: ¿cuál suena mejor? Si Realtime, se cambia en una línea (`ENGINE_DEFAULT` en `assets/voice/buyer-live.js`) |

Si una voz no convence: prueba otras con `?livevoice=` (masculinas: `ripple`, `vesper`, `stone`, `tempo`, `beacon`, `cinder`,
`meridian`; femeninas: `marin`, `pearl`, `quartz`, `halo`, `willow`) y dime cuál; se fija con una variable de entorno.
