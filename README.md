# Guía de carros nuevos en México

Sitio estático: HTML, CSS y JavaScript, sin frameworks ni instalación.
Se publica gratis en GitHub Pages.

## Páginas
| Archivo | Qué hace |
|---|---|
| `index.html` | Cuestionario. Manda las respuestas en la URL a resultados. |
| `resultados.html` | Top ordenado por la prioridad. Separa "cumplen", "por confirmar" y "no cumplen". |
| `ficha.html?id=<modelo_id>` | Versiones, precios, especificaciones y fuentes de un modelo y año. |
| `comparar.html?v=<id>,<id>,<id>` | Hasta 3 versiones lado a lado. |
| `revisar.html` | Página interna: revisa que todo dato tenga fuente. No sale en el menú. |

## Archivos de apoyo
- `data/carros.json`: los datos. Una entrada por versión y año modelo.
- `css/estilos.css`: estilos de todas las páginas (celular primero).
- `js/comun.js`: funciones compartidas (cargar datos, N/D, fuentes, filtros, orden, comparar).
- `js/cuestionario.js`, `js/resultados.js`, `js/ficha.js`, `js/comparar.js`: la lógica de cada página.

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
7. Si se vende el 2026 y el 2027 al mismo tiempo, son dos entradas con distinto `modelo_id`
   (por ejemplo `mazda-mx5-2026` y `mazda-mx5-2027`). La ficha los liga sola en "Otros años".
8. Si ya no está en agencia: `"estado": "en_pausa"` y en `estado_fuente` de dónde salió eso.
   Sale de los resultados, pero su ficha sigue abierta con el aviso.
9. Al actualizar un precio, cambia también la fecha `consultado` de su fuente.
   Si pasan más de 60 días, la página avisa que el precio no se ha revisado.
10. Después de cada cambio, abre `revisar.html`: no debe haber nada en rojo.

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
