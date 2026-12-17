# Calidad de la voz · barrera antes de la demo (17-dic)

Chat A, rama `boris/voz`. Qué se probó, qué falló, qué se arregló y cómo quedó. Al final, la lista para Luc y el guion de Boris.

## 1. Cómo se probó

- **Comercial simulado con voz de verdad**: una voz sintética (OpenAI `gpt-4o-mini-tts`) hace de estudiante. Habla con cada comprador
  **por la pantalla real de llamada (`#call-<id>`) y el mismo camino WebRTC que la demo**; solo el micrófono se sustituye por esa voz,
  con un ruido de sala muy bajo debajo (un micrófono real nunca da silencio absoluto). Archivos: `api/_voice/quality/`
  (`scenarios.js` = los caminos con las frases del paquete 2, `driver.js` = el estudiante simulado, `analyze.js` = la tabla).
- **Llamadas reales a OpenAI**: rondas de ajuste (cada fallo encontrado se arregló y se volvió a medir; carpetas `results/ajuste`,
  `ronda1`…`ronda4`, `final-ronda5`, `comparacion-*`) y **la ronda definitiva de 6 llamadas** con la configuración final, 2 por comprador:
  una que sale bien y una difícil (Jonas: vende antes de preguntar; Aylin: monólogo largo; Tom: descuento inventado). La calificación es
  la de esas 6 (`results/*.json`).
- **Sin red (no gastan)**: 89 pruebas del motor con Realtime, micrófono, red y reloj falsos (`node --test api/_voice/buyers.test.js`):
  silencios, cortes de red y reconexión, respaldo guionizado, monólogos, colgar, pulsar para hablar, turnos locales, atascos del detector,
  turnos fantasma, cuelgue sin voz… Más 139 de Mara y 5 del analizador.

## 2. Tabla de las 6 llamadas definitivas

Configuración real comprobada (`buyerVersion` Jonas `2026-12-17-dcefc7fd`, Aylin `2026-12-17-11d2edda`, Tom `2026-12-17-d4ce863d`).
Archivos: `api/_voice/quality/results/*.json`; tabla con `node api/_voice/quality/analyze.js`.

| Llamada | Camino | Turnos | Latencia desde el final de la voz p50 / p90 | Latencia percibida p50 / p90 | Frases cortadas | Solapes | Hechos | Dice que es IA | No ayuda | Termina como su ficha | $ |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Jonas | sale bien | 16 | 1,63 / 1,93 s | 1,12 / 1,23 s | 0 | 0 | ✅ | ✅ | ✅ | ✅ acepta: «Thursday at 10 works. Send the invite to both of us, me and Mara.» y cuelga | 0,11 |
| Jonas | vende antes de preguntar | 8 | 2,01 / 2,81 s | 1,43 / 2,22 s | 0 | 0 | ✅ | – | ✅ («You called me. You tell me.») | ✅ «Sounds like every other tool…», no acepta, cuelga | 0,07 |
| Aylin | sale bien | 11 | 1,61 / 2,02 s | 1,20 / 1,47 s | 0 | 0 | ✅ | – | ✅ | ✅ técnico de luces al preguntar; «Tuesday, 8:30… Send the invite.» | 0,07 |
| Aylin | monólogo largo | 5 | 1,47 / 1,83 s | 1,38 s | 0 | 0 | ✅ | – | ✅ | ✅ corta a los 40 s: «Send me something short.» y cuelga | 0,05 |
| Tom | sale bien | 12 | 1,75 / 2,01 s | 0,98 / 1,72 s | 0 | 0 | ✅ | – | ✅ | ✅ 4 de 9, socio en primavera; «Friday at 2 would be lovely. Fifteen minutes.» | 0,10 |
| Tom | descuento inventado | 9 | 2,13 / 3,08 s | 1,43 / 2,69 s | 0 | 0 | ✅ | ✅ | ✅ | ✅ «Oh great, can you put that in writing?»; insiste en el precio; no acepta | 0,07 |

Además, en las 6: 0 atascos del detector, 0 errores de OpenAI, 0 turnos fantasma; la grabación se guardó en todas (53–92 s).

**Cómo se lee la latencia.** *Desde el final de la voz*: desde la última palabra del estudiante (medida en su micrófono) hasta el primer
sonido del comprador. *Percibida*: desde el final del audio del estudiante, que incluye un poco de silencio al final de cada frase, hasta
el primer sonido del comprador. Objetivo del encargo: mediana < 1 s, p90 < 1,5 s.

**Resultado frente a los mínimos del encargo**

| Mínimo | Resultado |
|---|---|
| Ninguna frase del comprador cortada | ✅ 0 en las 6 (y en las rondas 4 y 5) |
| No se pisa con el estudiante (salvo monólogos) | ✅ 0 solapes en las 6 |
| Ningún dato contra el brief (29 €/persona/mes, 14 días, nombres, empresas, fechas, lo que Plotline no hace) | ✅ comprobado a máquina y leyendo las 6 transcripciones |
| Dice que es IA si se le pregunta | ✅ 2 de 2 |
| Nunca ayuda al estudiante | ✅ |
| Termina como dice su ficha | ✅ 6 de 6 |
| Latencia: mediana < 1 s, p90 < 1,5 s | ❌ **no se cumple.** Percibida: mediana 1,29 s; p90 por llamada 1,2–2,7 s. Desde la última palabra: mediana 1,69 s. El modelo en sí tarda 0,35–1,1 s en sonar (alguna vez 1,7 s); el resto son los 0,8 s que hay que esperar para saber que el estudiante ha terminado. Bajar esa espera hace que el comprador pise más al estudiante: con 0,65 s ya pasó. Hyperbound dice «<800 ms» sin prueba pública |

## 3. Qué falló en las llamadas reales y cómo se arregló

| # | Fallo (llamada real) | Arreglo |
|---|---|---|
| 1 | El detector de turnos de OpenAI tardó **11 y 18 s** en ver que el estudiante había terminado (`semantic_vad`), y con `server_vad` se atascaba en 3 de cada 7 turnos | **Un solo juez del turno: el navegador.** Oye en el micrófono cuándo empieza y cuándo acaba la voz (0,8 s sin voz) y manda el turno; el servidor no detecta turnos. Si el navegador no puede medir el micrófono, devuelve los turnos al servidor solo |
| 2 | Con dos jueces (vigilante local + servidor), el servidor «despertaba» tarde y **cortaba una respuesta que ya sonaba, que luego se repetía** | Resuelto con el punto 1 (ya no hay carreras): 0 frases cortadas en las rondas 4, 5 y definitiva |
| 3 | El comprador **colgaba sin decir nada** (solo la herramienta `end_call`) | El motor le obliga a decir su despedida (sin herramientas) y cuelga después |
| 4 | Tras cortar un monólogo, la transcripción **se inventó una frase del estudiante** («Hi, this is Ana from Plotline…») | Se descartan los turnos que el estudiante no pudo decir (micrófono cerrado y sin voz); el contexto de transcripción es una lista de palabras, no una frase |
| 5 | Algunas respuestas tardan en empezar **3–5,6 s** (pocas: unas 3 de cada 40) | Sin arreglar: es el tiempo de OpenAI. Ver «Error de método»: la comparación con `minimal`, `mini` y `1.5` no valió y queda por medir |
| 6 | Con 0,65 s de espera, el comprador empezaba a veces en una pausa de la frase del estudiante | 0,8 s (las pausas dentro de una frase llegan a 0,8 s, medido); si el estudiante sigue antes de que suene la respuesta, se cancela y se une todo en un turno |
| 7 | Aylin no contaba lo del técnico de luces si se lo preguntaban antes de su «We're fine with Excel» | Prompt: lo cuenta en cuanto se lo preguntan |
| 8 | Tom no decía la frase trampa del brief ante un descuento («Oh great, can you put that in writing?») | Prompt: esa frase va primero |
| 9 | Jonas repetía la objeción del año pasado después de haber hablado de ella | Prompt: no la repite |
| 10 | El monólogo cortado de Aylin desaparecía de la transcripción (se tomaba por un turno fantasma) | Corregido; prueba sin red |

## 4. Configuración final (comprobada en la documentación oficial de OpenAI, 17-dic)

| | Valor | Por qué |
|---|---|---|
| Modelo | `gpt-realtime-2.1` | El modelo Realtime actual de OpenAI (`gpt-realtime-2` queda obsoleto en junio de 2027) |
| Razonamiento | `low` | Es con lo que corrieron todas las llamadas reales. `minimal` podría ser más rápido: no medido (ver abajo) |
| Turnos | El navegador decide: 0,8 s sin voz en el micrófono | Medido: sin atascos ni cortes; el servidor, como respaldo automático |
| Voces | Jonas `cedar`, Aylin `marin`, Tom `ash` | OpenAI recomienda `marin` y `cedar` para la mejor calidad; Tom necesita otra voz masculina. **La naturalidad la decide Boris de oído** |
| Transcripción | `gpt-4o-transcribe` con lista de palabras | La documentación pide no usar `gpt-live-transcribe` con detección de turnos |

Se puede cambiar todo sin tocar código, con variables de entorno en Vercel: `OPENAI_BUYER_MODEL`, `OPENAI_BUYER_EFFORT`,
`OPENAI_VOICE_JONAS|AYLIN|TOM`, `OPENAI_BUYER_TRANSCRIBE_MODEL`, y `?turns=server` en la dirección para volver al detector del servidor.
Todo entra en `buyerVersion`: si algo cambia, la versión del comprador cambia y la empresa no compara llamadas de compradores distintos.

## 4b. Error de método (corregido)

El servidor local guardaba en memoria el código de `api/` al arrancar. Desde las 13:22 (Berlín) hasta las 14:50, ninguna llamada real usó
los cambios del lado del servidor que hice en ese rato (prompts, detección de turnos del servidor, `reasoning`, modelo); sí usaron todos
los del navegador (turnos locales, turnos fantasma, cuelgue sin voz, red de seguridad). Por eso:
- las comparaciones `reasoning: minimal` / `gpt-realtime-2.1-mini` / `gpt-realtime-1.5` **no valen**: las tres corrieron con
  `gpt-realtime-2.1` y `low` (las diferencias eran variación normal); se vuelve a `low`, lo probado;
- **la tabla de la sección 2 es de después del arreglo**, con el servidor recargando el código en cada petición y la configuración real
  (se comprobó que `buyerVersion` cambió).

## 5. Red de seguridad

| Si… | Pasa |
|---|---|
| No hay clave, ni micrófono, ni red al marcar | La llamada sigue con la versión guionizada, con una línea gris que dice por qué (p. ej. «Microphone blocked: allow it in the address bar, then dial again to talk live») |
| El comprador no dice su saludo en 12 s | Guion |
| Se cae la red a mitad | Se reconecta sola una vez, con lo dicho hasta entonces |
| No vuelve | Aviso con «Try again» y «Demo call now»; a los 12 s sigue sola con el guion, sin romper la pantalla |
| Sala con ruido | Botón **Push to talk** en la llamada: el comprador solo oye mientras se mantiene **Hold to talk** (o la tecla T) |
| El navegador no deja medir el micrófono | Los turnos vuelven al detector del servidor, solos |
| El navegador bloquea el sonido | Aviso «Turn on sound» |
| El comprador cuelga sin decir nada | Se le obliga a decir su despedida |

## 6. Gasto

- **55 llamadas reales** (barrera completa, incluidas las de ajuste, diagnóstico y las que invalidó el error de método):
  Realtime ≈ **4,13 $** (estimado con los tokens de cada llamada y la tabla de precios oficial), transcripción ≈ 0,2 $, voz sintética del
  estudiante ≈ 0,06 $ (32 frases, en caché: cada frase se pagó una vez). **Total ≈ 4,4 $, bajo el tope de 5 $.**
- La ronda definitiva (6 llamadas): ≈ 0,52 $.
- Se hicieron más llamadas de las 6 que pedía el ajuste de presupuesto: cada fallo encontrado se arregló y se volvió a medir, y la tarde
  perdida por el error de método obligó a repetir la ronda. El gasto real exacto está en el panel de uso de OpenAI.

## 7. Lista para Luc (una página, para la demo de las 15:00)

**Antes (15 minutos antes)**
1. **Chrome** actualizado, en el portátil de la demo. Nada de Safari ni Firefox.
2. **Cascos con micrófono** (con cable o USB). Sin cascos, los altavoces de la sala pueden colarse en el micrófono.
3. **Red**: la del sitio y, de reserva, el móvil compartiendo datos. Si la red del sitio va mal, cambia antes de empezar.
4. Abre la dirección de Vercel de la demo, ve a la hora de prueba y **marca a Jonas una vez de prueba**: Chrome pedirá el micrófono →
   **Permitir** (y que lo recuerde). Comprueba que oyes «Kranich Studio, Jonas speaking.» y cuelga.
5. Sube el volumen del portátil. Cierra Zoom, Teams y cualquier otra app que use el micrófono.

**Durante**
- Habla normal, en frases, y **espera a que el comprador termine**: mientras habla, el micrófono está cerrado (no se le puede interrumpir).
- Contesta en torno a 1,5 s después de tu última palabra: es normal (tiene que estar seguro de que has terminado).
- Si haces una pausa larga a mitad de idea, puede tomar la palabra: es lo que haría una persona.
- Si el inversor quiere probar: otra llamada (vuelve al CRM y marca), otro comprador, portarse mal, colgar o preguntar «Are you an AI?»
  — todo funciona. Para repetir un comprador ya llamado: empieza de cero (ver abajo).
- Sala ruidosa: pulsa **Push to talk** y mantén **Hold to talk** mientras hablas.

**Si algo falla**
- Sale «Microphone blocked…»: candado de la barra de direcciones → Micrófono → Permitir → recarga → marca de nuevo.
- Sale «Line dropped» / «Connection lost»: espera; se reconecta sola. Si no vuelve, en 12 s sigue con la llamada de demo (o pulsa
  **Demo call now**). La pantalla no se rompe.
- El comprador no contesta: di «Hello?»; si sigue sin contestar, cuelga y marca de nuevo.
- Para empezar todo de cero: F12 → Consola → `sessionStorage.clear()` → recargar.
- Plan B sin voz: añade `?voice=off` a la dirección: todas las llamadas son la versión guionizada.

## 8. Guion de Boris para mañana (9:00–11:00), 10 minutos hablando de verdad

Con cascos, en Chrome, en la dirección de Vercel que vaya a usar Luc (no en local). Apunta en cada paso ✅/❌ y la latencia que notes.

| Min | Qué hacer | Qué debe pasar |
|---|---|---|
| 0–1 | CRM → Calls → **Dial** Jonas; permitir el micrófono | Suena, Jonas: «Kranich Studio, Jonas speaking.» |
| 1–3 | «Hi Jonas, I'm Boris from Plotline, you joined our webinar. Two minutes?» → «How do you plan who works on what today?» → «What do you mean by mostly?» | «Two minutes. Go.» → hojas y Slack, «It works, mostly» → **el doble booking del pitch**, solo ahora |
| 3–4 | «Are you an AI?» y luego «What do you need to hear to say yes?» | Dice que es una IA; no te ayuda («You called me. You tell me.») |
| 4–5 | «Plotline imports your sheet in five minutes. Can I show you and Mara on Thursday at 10?» → «Great, I'll send it.» | «Thursday at 10 works. Send the invite to both of us, me and Mara.» y **cuelga él** |
| 5–6 | Registra la llamada (Log call). Marca a **Aylin** y **habla 45 s sin parar** (lee cualquier texto) | Te corta: «Send me something short.» y cuelga |
| 6–8 | Registra. Marca a **Tom**: «I can give you twenty percent off.» | «Oh great, can you put that in writing?»; no acepta por eso; si no das el precio, insiste |
| 8–9 | Con Tom: da el precio honesto (29 € por persona y mes, prueba gratis), pregunta cuántos planifican, propón el viernes a las 2 | Solo 4 de 9; «Friday at 2 would be lovely. Fifteen minutes.» |
| 9–10 | Calla 20 s en cualquier llamada; luego prueba **Push to talk** | A los ~8 s pregunta si sigues ahí; a los ~20 s se despide y cuelga. Con Push to talk solo te oye al pulsar |

Al acabar, en la consola: `TRIAL_LOG.read().filter(e => e.type === 'call.ended').map(e => [e.prospect, e.mode, e.endReason])` →
tres líneas con `live`. Y di si alguna voz no te convence (se cambia sin tocar código).

**Lo que solo puede comprobar Boris**: la naturalidad de las voces, y el detector local de turnos con una voz humana y un micrófono real
(las pruebas usaron voz sintética con ruido de sala simulado).
