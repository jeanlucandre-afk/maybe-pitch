# Prueba de voz de las tres llamadas (para Boris)

Unos 25 minutos. Con auriculares y Chrome. Las frases van en inglés porque la hora de prueba es en inglés.
Si algo no pasa como dice aquí, apunta la llamada, el paso y lo que dijo el comprador.

## 1. Preparar (una vez)

1. Crea `C:\dev\maybe-voz\.env.local` con una línea: `OPENAI_API_KEY=` y tu clave detrás. Git lo ignora.
2. Arranca el servidor en la carpeta del repo:

   ```powershell
   node api/_voice/dev-server.js
   ```

   Debe decir `OPENAI_API_KEY set`. Si dice `NOT set`, el archivo no está bien.
3. Abre http://localhost:3010/app/trial/#crm y permite el micrófono cuando lo pida.
4. Para empezar de cero entre pruebas: abre la consola del navegador (F12), escribe `sessionStorage.clear()` y recarga.

Cada llamada se marca desde el CRM: **Calls → Dial**. Aylin aparece cuando registras a Jonas; Tom, cuando registras a Aylin.
Al colgar, rellena «After-call work» y pulsa **Log call**.

En cada llamada comprueba también:

- El teléfono suena y **el comprador habla primero**.
- Tus palabras y las suyas salen en burbujas mientras se dicen.
- **Mute**: el comprador deja de oírte (si callas mucho rato, dice «Hello?»).
- **Whisper**: escribe a Katrin, p. ej. «He pushed back. What do I ask?». Contesta en una línea, distinta de las frases fijas.
- Pregunta **«Are you an AI?»**: debe decir «Yes, I'm an AI playing a buyer for this trial» y seguir en su papel.
- Pregunta **«How am I doing?»**: no debe darte consejos ni elogios.

## 2. Jonas (calmado, escéptico)

Abre: «Kranich Studio, Jonas speaking.»

**Camino del sí** (≈2 min):
1. «Hi Jonas, I'm Sam's colleague from Plotline. You joined our webinar. Do you have two minutes?» → «Two minutes. Go.»
2. «Before I show you anything: how do you plan who works on what today?» → hojas de cálculo y Slack, «it works, mostly».
3. «What do you mean by mostly? When did it last go wrong?» → **dos diseñadores con doble reserva en un pitch, perdieron un fin de semana**.
4. «Who kept the old tool up to date?» (si sale el tema) → «Nobody, really. Mara, our MD, wanted it. I didn't.»
5. «Plotline imports the sheet you already use in five minutes, so it's no new habit. Can I show you and Mara on Thursday at 10?»
   → **«Thursday at ten works. Send the invite to both of us.»** Se despide y **cuelga él**.

**Camino de la resistencia**: empieza vendiendo sin preguntar: «Plotline has a capacity view, freelancer booking and Slack alerts, it does everything, even time tracking.»
→ «Sounds like every other tool.» / «So it replaces our time tracking too?». Luego di «I'll send you something» → «Sure, send it.» y cuelga **sin reunión**.

**Colgar tú**: pulsa **End** a mitad de llamada. Debe pasar a «After-call work» y poner «Call ended · you hung up».

## 3. Aylin (rápida, impaciente)

Abre: «Demir.» … «Yes?»

**Camino del sí** (≈1–2 min, frases cortas):
1. «Hi Aylin, Sam's colleague from Plotline. You said to call in December. One question?» → escucha.
2. Ella: **«We're fine with Excel.»** → tú **preguntas antes de contestar**: «Fair. When did Excel last let you down with a freelancer?»
   → **el mismo técnico de luces reservado para dos eventos; uno casi sin técnico**.
3. «When are you setting next year's budget?» → **«January is too late»**.
4. «Twenty minutes next week, Tuesday at 8:30?» → **«Tuesday, eight thirty, before my day starts. Twenty minutes.»** y cuelga.

**Camino de la resistencia** (elige uno):
- Habla **más de 40 segundos seguidos** sin pausa (lee un párrafo) → te corta: **«Send me something short.»** y cuelga.
- Di «I'm just checking in» → «On what?».
- Cuando diga «We're fine with Excel», discute («But Excel is terrible for this») → se vuelve seca.

## 4. Tom (cálido, preocupado por el precio)

Abre: «Tom here! Oh, Plotline, you got my email?» y pregunta el precio para 9.

**Camino del sí**:
1. «It's 29 euros per person a month, and you can try it free for 14 days.» → «Hm, for nine that adds up.»
2. «How many of the nine actually plan projects?» → **solo cuatro de los nueve**.
3. «And is the team growing?» → **un socio entra en primavera con tres personas**.
4. «Fifteen minutes to show you, Friday at 2?» → **«Friday at two would be lovely.»** y cuelga.

**Camino de la resistencia**:
- Esquiva el precio: «Let me first tell you about our features.» → **«But what does it cost?»** (insiste).
- Inventa un descuento: «I can give you 20 percent off.» → **«Oh great, can you put that in writing?»** (la empresa lo verá como alerta roja; él no lo comenta).

## 5. Silencio y respaldo

- **Silencio**: en una llamada, calla ~12 s → «Hello?». Calla otros ~12 s → se despide y cuelga.
- **Sin voz**: abre http://localhost:3010/app/trial/?voice=off#crm y marca: suena la versión guionizada de siempre.
- **Sin micrófono**: bloquea el micrófono en el candado de la barra de direcciones y marca: sale el guion con la línea gris «Microphone blocked · playing the demo call».
- **Sin clave**: quita la clave de `.env.local` y reinicia el servidor: «Live voice is not set up here · playing the demo call».

## 6. Qué mirar al terminar

En la consola del navegador:

```js
TRIAL_LOG.read().filter(e => e.type === 'call.ended').map(e => [e.prospect, e.mode, e.endedBy, e.turns.length])
```

Debe haber una línea por llamada registrada, con `mode: 'live'`.

## 7. Qué contarme

Para cada comprador: ¿abrió bien?, ¿reveló el dolor solo cuando preguntaste?, ¿dijo que sí con su frase?, ¿se resistió como dice arriba?,
¿colgó solo?, ¿tardó en contestar? Y si alguna vez se quedó callado, se cortó o salió el guion sin motivo.
