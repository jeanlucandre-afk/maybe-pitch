# Dirección E: «Una hora con personas»

Para Boris. 17 de diciembre de 2026. Fase 1 terminada; espero tu sí para construir.

**Míralo antes de leer:**
- Comparación de los tres diseños, pantalla por pantalla: [direccion/COMPARACION-3-DISENOS.png](direccion/COMPARACION-3-DISENOS.png)
- Vídeo del recorrido (1 min 15 s, sin sonido): [direccion/recorrido.mp4](direccion/recorrido.mp4)
- Todas las pantallas juntas: [ordenador](direccion/RESUMEN-1440.png) y [celular](direccion/RESUMEN-375.png)
- La maqueta, para tocarla: http://localhost:3021/direccion/maqueta/ (si no abre: `$env:PORT=3021; node api/_voice/dev-server.js` en esta carpeta)

La maqueta usa los datos de ejemplo de la demo. **El sonido está simulado:** la boca y los puntos se mueven con un nivel
inventado, todavía no con la voz real. Los botones que no llevan a otra sala aún no hacen nada.

## a) Qué entendí que buscas

1. Un diseño que no se parezca en nada a los otros dos: otra estructura, no otros colores.
2. Que impresione a un inversor en los primeros segundos y que entienda qué es MAYBE sin explicación.
3. Que el comprador parezca una persona con la que hablas, sin dejar de ser un personaje de la marca.
4. Quitar lo que hoy estorba: la barra de arriba, las cabeceras, la columna lateral y el vídeo descentrado.
5. Que la voz sea la protagonista y que el diseño la haga visible.

## La idea en una frase

Hoy la demo son páginas con menús y tarjetas. Pasa a ser **una hora con personas**: cada momento es una sala a pantalla
completa, con una persona grande en el centro y una sola cosa que hacer.

Tres piezas la sostienen:

- **El personaje vivo.** Los dibujos de siempre (Open Peeps), pero ahora parpadean, miran, asienten mientras escuchan,
  piensan antes de contestar y mueven la boca al hablar. Es el mismo dibujo de la marca, separado en piezas.
- **Los puntos que llevan la voz.** La trama de puntos de los paneles de MAYBE crece como una onda que sale de quien habla:
  blanca si habla el comprador, lima si hablas tú. Sustituye a la bola.
- **La isla.** Una única barra negra abajo en el centro. Sustituye a la barra de arriba, a las cabeceras y a la columna del CRM.

## b) Referencias y qué tomo de cada una

Tomo la forma de moverse y de ordenar la pantalla. Nada de sus marcas ni de sus dibujos.

| Referencia | Qué tomo |
|---|---|
| [Duolingo, videollamada con Lily](https://rive.app/blog/duolingo-s-ai-powered-video-call-brings-lily-to-life) | La más útil. Un personaje dibujado a pantalla completa que escucha y reacciona. De ahí sale la idea de que **piense** mientras llega la respuesta: la espera de la voz deja de parecer un fallo |
| [Google Meet](https://workspaceupdates.googleblog.com/2021/04/google-meet-now-gives-you-more-space.html) | Todos los controles juntos abajo, colgar separado del resto y tú en pequeño en una esquina |
| [Linear, rediseño de 2026](https://linear.app/now/behind-the-latest-design-refresh) | La navegación se apaga para que mande el contenido. Aquí la llevo al extremo: una sola barra |
| [Spotify Wrapped](https://uxdesign.cc/spotify-wrapped-a-ux-review-ed8ee19bac2e) | Los resultados contados de uno en uno, a pantalla completa, con una frase grande cada vez |
| [Ashby](https://docs.ashbyhq.com/candidate-reviews) | Pasar de un candidato a otro con las flechas del teclado, sin volver a una lista |
| Hyperbound (la investigación de hoy) | Qué datos debe ver la empresa: resultado, nota con citas, momento exacto. No su diseño |

## c) La estructura nueva

### Cómo se mueve uno

**La isla cambia según el momento**, y siempre lleva la acción principal en lima:

| Momento | Qué muestra la isla |
|---|---|
| Durante la hora | Las caras de las personas de la hora, en orden, y «Play message» o «Start the hour» |
| En el CRM | Personas, buzón, chat, calendario, deals, buscar, y «Call Jonas» |
| En una llamada | Tiempo, silenciar, espera, susurrar a Katrin, notas y colgar |
| En los resultados | Anterior, siguiente y «Hear this moment» |
| En la empresa | Candidato anterior y siguiente, «Yusuf's whole hour» e «Invite Yusuf» |

**El botón Y abre el mapa:** ocho puertas de colores con la hora entera, y el lado de la empresa al final. También es la
**portada**: «One hour of a real sales job» y una frase debajo. Con eso se entiende MAYBE de un vistazo. Es el control del
presentador; lo dice abajo, junto con el aviso de que todo es inventado. Las teclas `[` y `]` siguen funcionando.

Al pulsar un botón, la sala siguiente se abre desde ese botón.

### Pantalla por pantalla

| Sala | Qué se ve primero | Qué se añade | Qué se quita |
|---|---|---|---|
| **Bienvenida** (lavanda) | Katrin en el centro, con «Day one» enorme a los lados | Al hablar, lo que nombra aparece a su lado: el producto, las tres cuentas, la tarea. Después, «Three things before you call» | El marco de vídeo, la columna lateral y la fila de cinco pasos |
| **CRM** (papel) | Jonas en grande y, junto a él, lo que se sabe de él. Aylin y Tom esperan detrás; al tocarlos pasan delante | Las herramientas se abren desde la isla, como una hoja encima | La columna lateral, la barra de búsqueda y las tarjetas de la portada. Secuencias e informes salen de la vista |
| **Llamada** (violeta; cada comprador, su tono) | Al marcar, el comprador es una sombra y los puntos laten. Descuelga y **se enciende la luz** | Subtítulos grandes que se iluminan palabra a palabra; tú en la esquina; notas, cuenta y producto en una sola hoja | La bola, la columna del CRM y los cuatro paneles de la derecha |
| **Katrin** (lima) | El único consejo, en letra gigante, y ella diciéndolo | El momento de la llamada del que sale. Es la única sala lima: es lo que hay que recordar | El marco de vídeo y la lista de notas |
| **Resultados** (lavanda) | Cinco momentos, de uno en uno. El primero: tú y Jonas cara a cara, con tu pregunta y lo que él confesó | Oír cada momento. Los cinco: lo que abrió la conversación, lo que cambió tras el consejo, tus acuerdos, lo que practicar y tu prueba para guardar | Las tablas, las pestañas y las tarjetas. El detalle (transcripción, pasos, cifras) queda en «See everything», al final. Sigue sin nota |
| **Empresa** (violeta noche) | La misma frase de Jonas, dicha a los seis, y **qué contestó cada uno**. El elegido se ilumina | Cambiar de comprador y comparar el mismo momento. Es lo que un CV no puede enseñar | La tabla, las tarjetas con círculos y las cifras del grupo, que pasan a una hoja |
| **Candidato** (violeta noche) | La persona fija a la izquierda, con la decisión. A la derecha, su hora entera para recorrerla | Alertas, consejo aplicado, notas y citas, colocadas en el momento en que pasaron | Las secciones plegables. Todo lo que hay hoy sigue, en otro orden |

El candidato, la hoja de herramientas del CRM y los momentos 2 a 5 de los resultados están descritos, pero **no están en la maqueta**.

### Lo que no cambia

El estudiante no ve notas, alertas ni pistas. Cada nota dice de dónde sale. Los acuerdos van aparte de la nota. Los datos de
ejemplo están marcados. Katrin y los compradores llevan su etiqueta de IA. La voz, la calificación y los datos no se tocan.

## d) En el celular

- La persona llena la pantalla y la isla ocupa el ancho de abajo, al alcance del pulgar.
- El mapa se convierte en una lista de puertas, una debajo de otra.
- Las notas de la llamada salen desde abajo al tocar su botón. Tú pasas a la esquina de arriba.
- Los resultados y los candidatos se ven de uno en uno.

## e) Movimiento, con medida

Solo se mueve lo que significa algo:

| Qué | Cuándo | Duración |
|---|---|---|
| Boca, cabeza y puntos | Con el nivel real del audio | Continuo |
| Parpadeo, mirada, asentir | Mientras escucha | Cada 3 a 6 segundos |
| Se enciende la luz | Al descolgar, una vez por llamada | 0,55 s |
| La sala se abre desde el botón | Al cambiar de sala | 0,62 s |
| La isla cambia de contenido | Con la sala | 0,28 s |
| Las cosas que nombra Katrin | Cuando las nombra | 0,5 s |

Nada más se anima: ni tarjetas que entran al bajar ni adornos. Con «reducir movimiento» activado, todo queda quieto salvo la boca.

## f) Riesgos para las 08:30

| Riesgo | Qué hago |
|---|---|
| **La pantalla de llamada se repinta entera** cuando cambia algo, y el personaje podría parpadear | El personaje vive fuera de ese repintado. Es lo primero que resuelvo en la base |
| **El chat A cambia la voz esta noche** y puede tocar la misma pantalla | Solo leo lo que ya publica (`--lvl` y quién habla). Ningún chat de diseño edita `assets/voice/` ni `api/` |
| **La boca no está probada con voz real.** Esta copia no tiene clave de OpenAI y usa el guion | En la base la conecto y la pruebo con audio grabado. La prueba con voz real es tuya, a las 9:00 |
| **Fluidez.** Medí 61 imágenes por segundo en la llamada de la maqueta, sin voz real a la vez | Si baja con la voz, reduzco los puntos, no el personaje |
| **No da tiempo a todo** | Orden: llamada, bienvenida, mapa, empresa, resultados, CRM, candidato. Lo que no llegue conserva la pantalla del chat D dentro de la isla nueva |
| **Sale mal** | El diseño del chat D sigue entero en su carpeta. A las 08:30 eliges uno u otro |

## Decidido por Boris (17-dic, noche)

Sí a las tres: se construye esta dirección, Katrin habla en la bienvenida (la graba el chat A) y no hay modo oscuro.

# Fase 2: la base y el reparto

## Qué hay ya hecho (chat E, rama `boris/rediseno`)

- **La base:** colores, isla, mapa y portada, personajes vivos, puntos de la voz y el paso de una sala a otra. Guía para los
  constructores: [app/trial/ROOMS.md](app/trial/ROOMS.md).
- **La llamada, entera:** marcar, se enciende la luz, hablar, silenciar, espera, pulsar para hablar, susurrar a Katrin, notas, corte de línea,
  correo de Tom, colgar, registrar y el paso siguiente. `js/call.js` no se ha tocado: la sala está en `js/call-room.js`, y la rama de voz
  del chat A se une sin conflictos (comprobado).
- **Los resultados del estudiante, enteros:** cinco momentos (`#results` a `#results-5`) y «See everything» (`#results-all`), en `js/review-room.js`.
  Probados con una hora buena, una mezclada, una mala y la de ejemplo; con grabación, los personajes hablan con ella.
- **En el mapa, para quien presenta:** «Load a sample hour» rellena resultados y empresa; «Start over» borra la hora de este navegador.
- **Todo juntado la noche del 17-dic:** bienvenida y reunión (F), CRM (G), empresa y candidato (H). Ninguna pantalla quedó con el diseño anterior.

## Reparto

Cuatro áreas, sin archivos en común. Cada chat trabaja en su propia copia y su propia rama, que sale de `boris/rediseno`.

| Chat | Área | Solo toca | Rama |
|---|---|---|---|
| **F** | Bienvenida y reunión con Katrin | `js/onboarding.js`, `css/onboarding.css`, `js/debrief.js`, `css/debrief.css` | `boris/r-katrin` |
| **G** | CRM entero | `js/crm.js`, `css/crm.css` | `boris/r-crm` |
| **H** | Empresa y candidato | `js/employer.js`, `css/employer.css` | `boris/r-empresa` |
| **E** (yo) | Resultados del estudiante, la base y la revisión final | `js/results.js`, `css/results.css` y los archivos comunes | `boris/rediseno` |

**Orden si falta tiempo:** bienvenida, empresa, resultados, CRM (portada antes que las herramientas), reunión con Katrin, candidato.

**Horas (Berlín):** cada chat deja su rama terminada a las **06:00**. Se juntan y las reviso enteras hasta las **07:30**.

### F · Bienvenida y reunión con Katrin

Maqueta: `#welcome`, `#welcome-play`, `#welcome-ready` y `#debrief`. Capturas 02 a 05 y 10.

- **Bienvenida (sala lavanda).** Katrin en el centro y «Day one» enorme a los lados. Al darle a «Play message» habla: subtítulos grandes, boca
  y puntos con su voz, y lo que nombra aparece a su lado (producto, tres cuentas, la tarea).
- **Voz:** siete audios, `app/trial/audio/katrin-welcome-1.mp3` a `-7.mp3`, uno por frase, que deja el chat A. Los textos de `VLINES` pasan a ser
  exactamente los siete que grabó (están en el encargo de la planificación). Sin audio, todo sigue con subtítulos y nivel simulado.
- **Después del mensaje:** «Three things before you call»: leer la página del producto, conocer las tres cuentas y probar el micrófono. Cada una se
  abre en una hoja sobre la sala. El aviso «This hour is recorded and reviewed» y su casilla siguen siendo obligatorios antes de empezar.
- **Reunión (sala lima).** Katrin a la izquierda. Primero la conversación de siempre; cuando llega el consejo, se queda en letra gigante con el momento
  de la llamada del que sale. Contestar escribiendo o hablando, igual que hoy.
- **Conservar:** el mensaje se ve una vez y no se puede saltar; `onb.step`, `data-step/next/prev/acct`, `#vstart #vplay #vcc #onb-consent
  #onb-mictest #onb-start #onb-dmf #onb-dmi`, la pregunta de Katrin durante la lectura; en la reunión, `data-deb`, `#dbcap #dbans #dbt #dbtime
  #dbfb`, la respuesta con IA y todos los `track()`.
- **Terminado cuando:** se hace entera de principio a fin con ratón y con teclado, con y sin audio; la prueba de micrófono funciona; la reunión llega al
  consejo y lleva a Aylin; y `TRIAL_LOG.read()` registra lo mismo que antes.

### G · CRM

Maqueta: `#desk`. Captura 06.

- **Portada: la mesa (sala papel).** La persona a la que toca llamar, en grande, con lo que se sabe de ella: nota de Sam, señales y empresa. Las otras
  dos esperan detrás en violeta claro; al tocarlas pasan delante. Las ya llamadas llevan su resultado. La isla lleva «Call Jonas».
- **Herramientas desde la isla:** personas, buzón, chat, calendario, deals y buscar. Se abren como una hoja blanca grande sobre la mesa, con la
  persona asomando detrás. Contactos, llamadas y tareas, dentro de «Search everything» o de la ficha. Secuencias e informes no se ven en la isla.
- Desaparecen la columna lateral, la barra de arriba y las tarjetas de la portada. El tiempo que queda va en la isla.
- **Conservar:** `side`, `topb` y `salesFloor` siguen existiendo en `window`; todos los `data-*` (`view deal mail chan dial dtab expand compose folder notif`…);
  la búsqueda con Ctrl K; los avisos que llegan; el registro de lo que se mira antes de llamar (`crm.research`), que lee la empresa.
- **Terminado cuando:** se puede leer la nota de Sam y la visita a precios, contestar el correo de Tom, escribir a Katrin, mover un deal y llamar a los
  tres, todo sin la columna; y `crm.dial` guarda lo mismo que antes.

### H · Empresa y candidato

Maqueta: `#company`. Captura 14.

- **Empresa (sala violeta noche).** La misma frase del comprador, arriba y enorme, y los seis candidatos en fila. El elegido, iluminado, con lo que contestó.
  Cambiar de comprador cambia la frase. Flechas del teclado para pasar de uno a otro. La isla: anterior, siguiente, «whole hour», «Invite».
- En la fila se lee el nombre, las reuniones y la nota. En una hoja aparte («Compare all»): la tabla, los filtros, la cuadrícula por etapas y las cifras del grupo.
- **La sesión en vivo** usa la objeción real de cada llamada (`objections` de la nota). Si no hubo, se dice: «No pushback in this call».
- **Candidato (misma sala).** La persona fija a la izquierda, con su veredicto en una frase y la decisión. A la derecha, su hora como una línea que se
  recorre: llamadas, Katrin, notas, alertas. Al tocar un momento se abre su evidencia en una hoja: citas, audio, corrección con motivo, notas contra lo dicho.
- **Conservar:** el orden por nota con el resultado aparte; motivo obligatorio al invitar y al corregir; «MAYBE never invites on its own»; las etiquetas de
  origen (Rule-based, Synthetic estimate, AI review); «sample» en los datos de ejemplo; el mercado sintético; los `data-e*`.
- **Cuidado:** los candidatos de ejemplo no tienen audio. No se les pone botón de escuchar.
- **Terminado cuando:** se compara, se abre la evidencia, se oye una llamada de la sesión en vivo, se corrige una nota con motivo y se invita; y todo lo que
  hoy ve la empresa sigue estando en alguna hoja.

### E · Resultados, base y revisión

- **Resultados (sala lavanda):** cinco momentos, de uno en uno, y «See everything» con la revisión completa. Sin nota para el estudiante.
- Atiendo lo que los otros chats necesiten de la base, reviso cada rama con capturas y hago el recorrido final de la hora entera.

### Terminado, para todos

1. Igual de cuidado que la maqueta y la llamada, a 1440 y 375, y sin nada roto a 1024.
2. Sin errores en la consola, sin desplazamiento lateral y sin nada tapado por la isla.
3. Las 404 pruebas en verde.
4. Commits pequeños, sin push. Un informe corto con capturas y lo que no se pudo comprobar.
