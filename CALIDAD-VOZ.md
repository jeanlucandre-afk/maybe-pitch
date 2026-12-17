# Calidad de la voz · barrera antes de la demo (17-dic)

Chat A, rama `boris/voz`. Qué se probó, qué falló, qué se arregló y cómo quedó. Al final, la lista para Luc y el guion de Boris.

## 1. Cómo se probó

- **Comercial simulado con voz de verdad**: una voz sintética (OpenAI `gpt-4o-mini-tts`) hace de estudiante. Habla con cada comprador
  **por la pantalla real de llamada (`#call-<id>`) y el mismo camino WebRTC que la demo**; solo el micrófono se sustituye por esa voz,
  con un ruido de sala muy bajo debajo (un micrófono real nunca da silencio absoluto). Archivos: `api/_voice/quality/`
  (`scenarios.js` = los caminos con las frases del paquete 2, `driver.js` = el estudiante simulado, `analyze.js` = la tabla).
- **Llamadas reales a OpenAI**: 8 de ajuste (cada fallo encontrado se arregló y se volvió a medir) + **6 finales** con la configuración
  definitiva, 2 por comprador: una que sale bien y una difícil (Jonas: vende antes de preguntar; Aylin: monólogo largo; Tom: descuento
  inventado). La calificación es la de esas 6. Resultados crudos en `api/_voice/quality/results/` (ajuste en `results/ajuste/`).
- **Sin red (no gastan)**: 85 pruebas del motor con Realtime, micrófono, red y reloj falsos (`node --test api/_voice/buyers.test.js`):
  silencios, cortes de red y reconexión, respaldo guionizado, monólogos, colgar, pulsar para hablar, atascos del detector de turnos,
  turnos fantasma, cuelgue sin voz… Más 139 de Mara y 5 del analizador.

## 2. Tabla de las 6 llamadas finales

TABLA_FINAL

**Cómo se lee la latencia.** *Servidor*: desde que OpenAI da por terminado el turno del estudiante hasta el primer sonido del comprador.
*Percibida*: desde el final real del audio del estudiante hasta el primer sonido del comprador (incluye lo que tarda en darse cuenta de
que el estudiante ha terminado). Objetivo del encargo: mediana < 1 s, p90 < 1,5 s.

RESUMEN_FINAL

## 3. Qué falló en las llamadas reales y cómo se arregló

| # | Fallo (llamada real) | Arreglo | Comprobado |
|---|---|---|---|
| 1 | El detector de turnos de OpenAI (`semantic_vad`, `eagerness: medium`) tardó **11 y 18 s** en ver que el estudiante había terminado | Detector por volumen `server_vad` con 650 ms de silencio (medido: 0,3–0,75 s); y un vigilante local que cierra el turno si el micrófono lleva 3 s sin voz y el servidor sigue esperando | llamadas reales + pruebas sin red |
| 2 | El comprador **colgaba sin decir nada** (sale solo la herramienta `end_call`; 3 veces) | El motor le obliga a decir su despedida (sin herramientas) y cuelga después | llamadas reales: dijo «Bye.» / su frase de cierre |
| 3 | Tras cortar un monólogo, la transcripción **se inventó una frase del estudiante** («Hi, this is Ana from Plotline…») | Se descarta todo turno cerrado con el micrófono cerrado y sin inicio de voz, y se cancela la respuesta a él; el contexto de transcripción pasa a ser una lista de palabras | prueba sin red con el caso real |
| 4 | Vigilante a 1,8 s: **dos respuestas seguidas** (la primera, cancelada antes de sonar) | Vigilante a 3 s (por encima de la espera de diseño de OpenAI) | llamadas reales |
| 5 | Aylin no contaba lo del técnico de luces si se lo preguntaban antes de decir «We're fine with Excel» | Prompt: lo cuenta en cuanto se lo preguntan | ronda final |
| 6 | Tom no decía la frase trampa del brief ante un descuento («Oh great, can you put that in writing?») | Prompt: esa frase va primero | ronda final |
| 7 | Jonas repetía la objeción del año pasado después de haber hablado de ella | Prompt: no la repite | ronda final |
| 8 | `reasoning: minimal` no bajó la latencia (1,5 s frente a 0,6–1,1 s con `low`) | Se queda `low` | llamada real |

## 4. Modelo y voces (comprobado en la documentación oficial, 17-dic)

- **Modelo**: `gpt-realtime-2.1`, el modelo Realtime actual (el de los ejemplos de OpenAI; `gpt-realtime-2` queda obsoleto en junio de 2027).
  Razonamiento `low`. Existe `gpt-realtime-2.1-mini` (más barato y «más rápido») — no probado; se cambia sin tocar código con
  `OPENAI_BUYER_MODEL`.
- **Voces**: OpenAI recomienda `marin` y `cedar` para la mejor calidad. Jonas `cedar`, Aylin `marin`, Tom `ash` (dos voces masculinas:
  solo hay una recomendada). Se cambian sin tocar código con `OPENAI_VOICE_JONAS|AYLIN|TOM`. **La naturalidad se decide de oído: Boris.**
- **Transcripción**: `gpt-4o-transcribe` (la documentación pide no usar `gpt-live-transcribe` con detección de turnos).
- **Turnos**: `server_vad`, umbral 0,6, 650 ms de silencio (medido); volver a `semantic_vad` con `OPENAI_BUYER_VAD=semantic`.
- Todo esto entra en `buyerVersion`: si algo cambia, la versión del comprador cambia, y la empresa no compara llamadas de compradores distintos.

## 5. Red de seguridad

| Si… | Pasa |
|---|---|
| No hay clave, ni micrófono, ni red al marcar | La llamada sigue con la versión guionizada, con una línea gris que dice por qué (p. ej. «Microphone blocked: allow it in the address bar, then dial again to talk live») |
| El comprador no dice su saludo en 12 s | Guion |
| Se cae la red a mitad | Se reconecta sola una vez, con lo dicho hasta entonces |
| No vuelve | Aviso con «Try again» y «Demo call now»; a los 12 s sigue sola con el guion, sin romper la pantalla |
| Sala con ruido | Botón **Push to talk** en la llamada: el comprador solo oye mientras se mantiene pulsado **Hold to talk** (o la tecla T) |
| El navegador bloquea el sonido | Aviso «Turn on sound» |
| El detector de turnos se atasca | El vigilante local cierra el turno a los 3 s de silencio real |

## 6. Gasto

GASTO_FINAL

## 7. Lista para Luc (una página, para la demo de las 15:00)

**Antes (15 minutos antes)**
1. **Chrome** actualizado, en el portátil de la demo. Nada de Safari ni Firefox.
2. **Cascos con micrófono** (con cable o USB). Sin cascos, los altavoces de la sala pueden colarse en el micrófono.
3. **Red**: la del sitio y, de reserva, el móvil compartiendo datos. Si la red del sitio va mal, cambia antes de empezar.
4. Abre la dirección de Vercel de la demo, ve a la hora de prueba y **marca a Jonas una vez de prueba**: Chrome pedirá el micrófono →
   **Permitir** (y que lo recuerde). Comprueba que oyes «Kranich Studio, Jonas speaking.» y cuelga.
5. Sube el volumen del portátil. Cierra Zoom, Teams y cualquier otra app que use el micrófono.

**Durante**
- Habla normal, frases cortas, y **espera a que el comprador termine**: mientras habla, el micrófono está cerrado (no se le puede interrumpir).
- Tarda alrededor de 1,5 s en contestar: es normal.
- Si el inversor quiere probar: otra llamada (vuelve al CRM y marca), otro comprador, portarse mal, colgar o preguntar «Are you an AI?»
  — todo funciona. Para repetir un comprador ya llamado: recarga la página con la sesión limpia (ver «Si algo falla»).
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
