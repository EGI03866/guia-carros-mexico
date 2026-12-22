// =========================================================
// comun.js — funciones que usan TODAS las páginas.
// Es un "módulo": cada página importa solo lo que ocupa, así:
//   import { cargarDatos, mostrarDato } from "./js/comun.js";
// =========================================================

// Cuántos días puede tener un precio antes de avisar que está viejo.
export const DIAS_PRECIO_VIEJO = 60;

// ---------- 1. Cargar el JSON ----------
// fetch() pide el archivo al servidor. Por eso, para probar en tu
// compu, ocupas un servidor local (ver README.md).
export async function cargarDatos() {
  const respuesta = await fetch("data/carros.json");
  if (!respuesta.ok) throw new Error("No se pudo leer data/carros.json (" + respuesta.status + ")");
  return respuesta.json();
}

// ---------- 2. Trabajar con un dato ----------
// En el JSON cada dato es así: { "valor": 184, "fuente": "clave" }
// y si no se tiene:            { "valor": "N/D", "fuente": null }

export function esND(dato) {
  return !dato || dato.valor === "N/D" || dato.valor == null;
}

// Devuelve el número o texto, o null si es N/D (útil para ordenar y comparar).
export function valor(dato) {
  return esND(dato) ? null : dato.valor;
}

// ---------- 3. Formatos ----------
export function pesos(n) {
  return "$" + Number(n).toLocaleString("es-MX");
}

// Evita que un texto del JSON se interprete como HTML.
export function esc(texto) {
  return String(texto ?? "").replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Convierte un dato en HTML listo para la página.
//   formato: función opcional, p. ej. pesos
//   sufijo:  texto después del valor, p. ej. " hp"
// Si el dato trae unidad (Nm, lb-pie) se agrega sola.
export function mostrarDato(dato, { formato, sufijo = "" } = {}) {
  if (esND(dato)) return '<span class="nd" title="No disponible en la fuente oficial">N/D</span>';
  const texto = formato ? formato(dato.valor) : dato.valor;
  const unidad = dato.unidad ? " " + dato.unidad : "";
  return esc(texto + sufijo + unidad);
}

// ---------- 4. Fuentes ----------
// Busca la fuente de un dato y la devuelve como link.
export function linkFuente(datos, clave) {
  const f = datos.fuentes[clave];
  if (!f) return "";
  return `<a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.titulo)}</a>`;
}

// Lista sin repetir de todas las fuentes que usa una versión.
export function fuentesDeVersion(version) {
  const claves = new Set();
  for (const campo of Object.values(version)) {
    if (campo && typeof campo === "object" && campo.fuente) claves.add(campo.fuente);
  }
  (version.estado_fuente || []).forEach(c => claves.add(c));
  return [...claves];
}

// ¿El precio se consultó hace más de DIAS_PRECIO_VIEJO días?
export function precioViejo(datos, version, hoy = new Date()) {
  const p = version.precio_lista_mxn;
  if (esND(p)) return false;
  const f = datos.fuentes[p.fuente];
  if (!f || !f.consultado) return true;
  const dias = (hoy - new Date(f.consultado + "T12:00:00")) / 86400000;
  return dias > DIAS_PRECIO_VIEJO;
}

// ---------- 5. Versiones y modelos ----------
export function enPausa(version) {
  return version.estado === "en_pausa";
}

// Junta las versiones por modelo (modelo_id). Devuelve un Map:
//   "bmw-m2-2027" -> [versión M2, versión M2 CS]
export function agruparPorModelo(versiones) {
  const grupos = new Map();
  for (const v of versiones) {
    if (!grupos.has(v.modelo_id)) grupos.set(v.modelo_id, []);
    grupos.get(v.modelo_id).push(v);
  }
  return grupos;
}

// Precio más bajo de una lista de versiones (ignora N/D). null si ninguna tiene precio.
export function precioDesde(versiones) {
  const precios = versiones.map(v => valor(v.precio_lista_mxn)).filter(p => p != null);
  return precios.length ? Math.min(...precios) : null;
}

// ---------- 6. Parámetros de la URL ----------
// resultados.html?presupuesto=900000&traccion=Trasera
// leerParametros() -> { presupuesto: "900000", traccion: "Trasera" }
export function leerParametros() {
  return Object.fromEntries(new URLSearchParams(location.search));
}

export function armarURL(pagina, parametros) {
  const limpios = Object.entries(parametros).filter(([, v]) => v !== "" && v != null);
  const qs = new URLSearchParams(limpios).toString();
  return qs ? pagina + "?" + qs : pagina;
}

// ---------- 7. Respuestas del cuestionario ----------
// El cuestionario manda sus respuestas en la URL, por ejemplo:
//   resultados.html?presupuesto=900000&tipo=Coupé&tipo=Sedán&transmision=manual
// Esta función las convierte en un objeto fácil de usar.
export const PRESUPUESTO_SIN_LIMITE = 3500000;

export function leerRespuestas(busqueda = location.search) {
  const p = new URLSearchParams(busqueda);
  const presupuesto = Number(p.get("presupuesto")) || null;
  return {
    presupuesto: presupuesto && presupuesto < PRESUPUESTO_SIN_LIMITE ? presupuesto : null, // null = sin límite
    tipos: p.getAll("tipo"),                 // [] = me da igual
    pasajeros: Number(p.get("pasajeros")) || null,
    transmision: p.get("transmision") || "", // "manual" | "automatica" | ""
    traccion: p.get("traccion") || "",       // "Trasera" | "Delantera" | "Integral" | ""
    anio: Number(p.get("anio")) || null,
    prioridad: p.get("prioridad") || "precio",
  };
}

// ¿Una versión cumple con las respuestas? Devuelve:
//   "si"    → cumple todo lo que se pidió
//   "duda"  → no falla en nada, pero algún dato que se pidió es N/D
//   "no"    → falla en algo (o está en pausa)
// Así un carro con un dato N/D no desaparece ni se cuela como si cumpliera.
export function cumple(v, r) {
  if (enPausa(v)) return { estado: "no", razones: ["Ya no se vende en agencia."] };
  const fallas = [], dudas = [];
  const revisa = (pedido, dato, prueba, textoFalla, textoDuda) => {
    if (!pedido) return;
    if (esND(dato)) dudas.push(textoDuda);
    else if (!prueba(dato.valor)) fallas.push(textoFalla);
  };
  revisa(r.presupuesto, v.precio_lista_mxn, x => x <= r.presupuesto,
    "Se pasa de tu presupuesto.", "Su precio no está publicado.");
  revisa(r.tipos.length, v.carroceria, x => r.tipos.includes(x),
    "No es del tipo que buscas.", "La marca no publica el tipo de carrocería.");
  revisa(r.pasajeros, v.pasajeros, x => x >= r.pasajeros,
    "Le caben menos pasajeros.", "La marca no publica cuántos pasajeros caben.");
  revisa(r.transmision, v.transmision,
    x => r.transmision === "manual" ? x.startsWith("Manual") : x.startsWith("Automática"),
    "No tiene la transmisión que buscas.", "La transmisión no está publicada.");
  revisa(r.traccion, v.traccion, x => x.startsWith(r.traccion),
    "No tiene la tracción que buscas.", "La tracción no está publicada.");
  if (r.anio && v.anio_modelo !== r.anio) fallas.push("Es de otro año modelo.");
  return { estado: fallas.length ? "no" : dudas.length ? "duda" : "si", razones: fallas.length ? fallas : dudas };
}

// ---------- 8. Orden según la prioridad ----------
// Cada prioridad dice qué dato usar y si gana el más chico o el más grande.
export const PRIORIDADES = {
  precio:      { campo: "precio_lista_mxn",          gana: "menor", texto: "precio más bajo" },
  potencia:    { campo: "potencia_hp",               gana: "mayor", texto: "más potencia" },
  consumo:     { campo: "rendimiento_combinado_kml", gana: "mayor", texto: "mejor rendimiento de gasolina" },
  aceleracion: { campo: "aceleracion_0_100_s",       gana: "menor", texto: "mejor aceleración 0-100" },
};

// Ordena versiones. Las que tienen N/D en el dato de la prioridad van al final:
// no podemos decir que son mejores ni peores.
export function ordenar(versiones, prioridad) {
  const p = PRIORIDADES[prioridad] || PRIORIDADES.precio;
  return [...versiones].sort((a, b) => {
    const x = valor(a[p.campo]), y = valor(b[p.campo]);
    if (x == null && y == null) return 0;
    if (x == null) return 1;
    if (y == null) return -1;
    return p.gana === "menor" ? x - y : y - x;
  });
}

// ---------- 9. Referencias a fuentes (notas numeradas [1], [2]...) ----------
// Uso:
//   const refs = crearReferencias(datos);
//   html += mostrarDato(d) + refs.marca(d);   // pone un [1] con link
//   html += refs.lista();                      // lista de fuentes al final
export function crearReferencias(datos) {
  const orden = [];
  const numero = clave => {
    if (!orden.includes(clave)) orden.push(clave);
    return orden.indexOf(clave) + 1;
  };
  return {
    marca(dato) {
      if (esND(dato) || !dato.fuente || !datos.fuentes[dato.fuente]) return "";
      const n = numero(dato.fuente);
      return `<sup><a class="ref" href="#fuente-${n}" title="${esc(datos.fuentes[dato.fuente].titulo)}">[${n}]</a></sup>`;
    },
    marcaClave(clave) { return this.marca({ valor: 1, fuente: clave }); },
    lista() {
      if (!orden.length) return "";
      return `<ol class="fuentes">${orden.map((c, i) => {
        const f = datos.fuentes[c];
        return `<li id="fuente-${i + 1}"><a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.titulo)}</a> <span class="nota">· consultado ${esc(f.consultado)}</span></li>`;
      }).join("")}</ol>`;
    },
  };
}

// ---------- 10. Selección para comparar (máximo 3) ----------
// Se guarda en el navegador (localStorage) para que no se pierda
// al pasar de una página a otra.
export const MAX_COMPARAR = 3;
const CLAVE_COMPARAR = "guia-carros-comparar";

export function leerSeleccion() {
  try { return JSON.parse(localStorage.getItem(CLAVE_COMPARAR)) || []; } catch { return []; }
}
export function guardarSeleccion(ids) {
  // try/catch: algunos navegadores (modo privado) no dejan guardar; la página sigue funcionando.
  try { localStorage.setItem(CLAVE_COMPARAR, JSON.stringify(ids.slice(0, MAX_COMPARAR))); } catch {}
}
// Agrega o quita un id. Devuelve false si ya había 3 y no cupo.
export function alternarSeleccion(id) {
  const ids = leerSeleccion();
  if (ids.includes(id)) { guardarSeleccion(ids.filter(x => x !== id)); return true; }
  if (ids.length >= MAX_COMPARAR) return false;
  guardarSeleccion([...ids, id]);
  return true;
}

// ---------- 11. Nombres para mostrar ----------
// Evita nombres repetidos: modelo "M2" + versión "M2 CS" → "BMW M2 CS", no "BMW M2 M2 CS".
export function nombreVersion(v) {
  const anio = typeof v.anio_modelo === "number" ? " " + v.anio_modelo : "";
  const tieneVersion = v.version && v.version !== "N/D";
  if (tieneVersion && v.version.startsWith(v.modelo)) return `${v.marca} ${v.version}${anio}`;
  return `${v.marca} ${v.modelo}${tieneVersion ? " " + v.version : ""}${anio}`;
}

// Segundos siempre con un decimal: 4 → "4.0"
export const segundos = n => Number(n).toFixed(1);

// ---------- 12. Filas de especificaciones (ficha y comparador) ----------
// [título, campo del JSON, opciones de formato, quién gana al comparar]
export const FILAS = [
  ["Precio de lista", "precio_lista_mxn", { formato: pesos }, "menor"],
  ["Carrocería", "carroceria"],
  ["Motor", "motor"],
  ["Potencia", "potencia_hp", { sufijo: " hp" }, "mayor"],
  ["Torque", "torque", undefined, "mayor"],
  ["Transmisión", "transmision"],
  ["Tracción", "traccion"],
  ["0 a 100 km/h", "aceleracion_0_100_s", { formato: n => Number(n).toFixed(1), sufijo: " s" }, "menor"],
  ["Rendimiento combinado", "rendimiento_combinado_kml", { sufijo: " km/l" }, "mayor"],
  ["Pasajeros", "pasajeros", undefined, "mayor"],
];

// ---------- 13. Error visible ----------
// Si algo falla, se lo decimos a la persona en la página en vez de dejarla en blanco.
export function mostrarError(contenedor, error) {
  contenedor.innerHTML = `<p class="aviso error">Algo falló al cargar los datos: ${esc(error.message)}</p>`;
}
