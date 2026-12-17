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

## Mis preguntas

1. **¿Construyo esta dirección?** Es lo único que necesito para empezar.
2. **¿Le ponemos voz a la bienvenida de Katrin?** Hoy su mensaje es mudo, solo con subtítulos. Recomiendo grabarlo una vez con la
   voz de OpenAI: es lo primero que oiría el inversor. Lo haría el chat A, porque gasta crédito.
3. **¿Quitamos el modo oscuro en esta versión?** Recomiendo que sí: cada sala ya tiene su color y ahorra la mitad de las comprobaciones.

Con tu sí, dejo la base en la rama y añado aquí el reparto para los chats que construyen.
