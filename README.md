# Guía de carros nuevos en México

Sitio estático: HTML, CSS y JavaScript, sin frameworks ni instalación.
Se publica gratis en GitHub Pages.

## Cómo está armado
Es una "app de una sola página": todo pasa en `index.html`. Lo que cambia es lo que va después del `#`:

| Dirección | Pantalla |
|---|---|
| `#/` | Inicio |
| `#/preguntas/1` … | Cuestionario, una pregunta por pantalla. Las respuestas se guardan solas en el celular. |
| `#/resumen` | Tus respuestas, para cambiarlas. |
| `#/top` | Tu top con puntos: "cumplen", "por confirmar" y "no cumplen". |
| `#/catalogo` | Todos los carros, con buscador. |
| `#/ficha/<modelo_id>/<id>` | Ficha de un modelo, con la versión elegida. |
| `#/comparar` | Hasta 3 versiones lado a lado. |
| `#/guardados` | Los que marcaste con el corazón. |

`revisar.html` es una página interna que revisa que todo dato tenga fuente.
`resultados.html`, `ficha.html` y `comparar.html` solo redirigen a la pantalla nueva (para que no fallen links viejos).

## Archivos
- `data/carros.json`: los datos. Una entrada por versión y año modelo. Es el archivo que se edita.
- `data/indice.json` y `data/fichas/`: copias ligeras que usa la página para cargar rápido (el índice al entrar, la ficha de cada modelo al abrirlo). No se editan a mano: después de cambiar `carros.json` corre `python3 herramientas/partir.py`.
- `css/estilos.css`: el diseño (celular primero, modo claro y oscuro).
- `js/comun.js`: reglas de la guía: cómo leer un dato, las preguntas, qué carro cumple y cómo se calculan los puntos.
- `js/app.js`: dibuja cada pantalla.

## Cómo se ordena el top
1. Se quitan los que no cumplen lo que pediste. Si la marca no publica un dato que preguntaste, el carro va a "por confirmar", no se descarta.
2. Cada prioridad pesa 3, 2 y 1 según el orden en que la elegiste. Cada uso (ciudad, familia, pista…) suma criterios que pesan 0.75.
3. En cada criterio, el mejor de la lista saca 100 y el peor 0. Si el dato es N/D, saca 0 en ese criterio y la tarjeta lo avisa.
4. Los puntos son el promedio con esos pesos. No son una calificación del carro: solo comparan contra los de tu lista.

## Probar en tu compu
El navegador no deja leer el JSON si abres el archivo con doble clic.
Hay que usar un servidor local. En una terminal, dentro de esta carpeta:

    python3 -m http.server 8000

Luego abre http://localhost:8000

## Reglas de los datos
1. Solo fuentes oficiales de la marca en México.
2. Cada dato lleva su fuente: `{ "valor": 184, "fuente": "clave-de-la-fuente" }`.
   La clave tiene que existir en la sección `fuentes` del JSON, con `titulo`, `url` y `consultado` (fecha AAAA-MM-DD).
3. Si no se tiene: `{ "valor": "N/D", "fuente": null }`. Nunca se inventa.
4. Los números van sin comillas ni comas: `932900`, no `"$932,900"`.
5. El torque lleva su unidad como la publica la marca: `"unidad": "Nm"` o `"unidad": "lb-pie"`.
6. `carroceria` usa solo estas palabras: Sedán, Hatchback, Coupé, Convertible, SUV, Pickup, Van.
   Equipo y seguridad (`camara`, `carplay`, `punto_ciego`…) usan `"Sí"` o `"No aparece"`.
   "No aparece" quiere decir que la ficha oficial lista el equipo y eso no viene; su fuente es esa ficha.
   Los campos que lleva cada versión están en `SECCIONES`, dentro de `js/comun.js`.
7. Si se vende el 2026 y el 2027 al mismo tiempo, son dos entradas con distinto `modelo_id`
   (por ejemplo `mazda-mx5-2026` y `mazda-mx5-2027`). La ficha los liga sola en "Otros años".
8. Si ya no está en agencia: `"estado": "en_pausa"` y en `estado_fuente` de dónde salió eso.
   Sale de los resultados, pero su ficha sigue abierta con el aviso.
9. Al actualizar un precio, cambia también la fecha `consultado` de su fuente.
   Si pasan más de 60 días, la página avisa que el precio no se ha revisado.
10. Fotos: solo con licencia libre (por ejemplo Wikimedia Commons). Van en `"foto": { "url", "autor", "licencia", "pagina" }`. La foto debe tener el mismo diseño que el catálogo oficial de ese año: si el carro ya cambió de frente, es otra versión o no se puede confirmar, va sin foto. Los carros sin fondo se hacen con `herramientas/recortes.py`.
11. Compartir: `img/compartir.jpg` es la tarjeta que sale al mandar el link de la página (foto de Alexander Migl, CC BY-SA 4.0, en Wikimedia Commons). `herramientas/partir.py` también arma `c/<modelo>.html`, una página por modelo con su foto, nombre y precio para WhatsApp. Si la página cambia de dirección, cambia `SITIO` en `herramientas/partir.py` y en `js/app.js`.
    Sin foto, la página pone un dibujo según la carrocería y dice que es dibujo.
11. Latin NCAP: si el modelo no está en sus resultados, va `"Sin evaluar"` con la fuente de Latin NCAP.
12. Después de cada cambio, abre `revisar.html`: no debe haber nada en rojo.

## Agregar un carro (ejemplo)
Copia una versión parecida dentro de `"versiones"`, cambia el `id` (único, sin espacios),
el `modelo_id`, los datos y las fuentes. Si la fuente es nueva, agrégala en `"fuentes"`.

## Publicar en GitHub Pages
1. Sube esta carpeta a un repositorio de GitHub (rama `main`).
2. En el repositorio: **Settings → Pages**.
3. En "Build and deployment", Source: **Deploy from a branch**; Branch: **main**, carpeta **/ (root)**. Guarda.
4. En uno o dos minutos GitHub te da el link: `https://<tu-usuario>.github.io/<repositorio>/`.
5. Cada vez que subas un cambio (commit + push), el sitio se actualiza solo.

El archivo `.nojekyll` le dice a GitHub que publique los archivos tal cual, sin procesarlos.
