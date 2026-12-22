// =========================================================
// cuestionario.js — lógica de index.html
// 1) Arma las opciones de "tipo" y "año" a partir del JSON,
//    así cuando agregues una SUV aparece sola la opción SUV.
// 2) Cuenta en vivo cuántas versiones cumplen.
// 3) Si vienes de "Cambiar respuestas", rellena lo que ya habías contestado.
// =========================================================
import { cargarDatos, valor, enPausa, pesos, esc, cumple, leerRespuestas,
         PRESUPUESTO_SIN_LIMITE, mostrarError } from "./comun.js";

const form = document.getElementById("cuestionario");
const rango = document.getElementById("presupuesto");
const textoPresupuesto = document.getElementById("presupuestoTexto");
const conteo = document.getElementById("conteo");

// Orden fijo para que los tipos no salgan revueltos.
const ORDEN_TIPOS = ["Sedán", "Hatchback", "Coupé", "Convertible", "SUV", "Pickup", "Van"];

function textoDelPresupuesto() {
  const n = Number(rango.value);
  textoPresupuesto.textContent = n >= PRESUPUESTO_SIN_LIMITE ? "Sin límite" : pesos(n);
}

// Crea las casillas de tipo con cuántas versiones hay de cada uno.
function armarTipos(aLaVenta) {
  const cuenta = {};
  let sinTipo = 0;
  for (const v of aLaVenta) {
    const t = valor(v.carroceria);
    if (t == null) sinTipo++;
    else cuenta[t] = (cuenta[t] || 0) + 1;
  }
  const tipos = Object.keys(cuenta).sort((a, b) => ORDEN_TIPOS.indexOf(a) - ORDEN_TIPOS.indexOf(b));
  document.getElementById("tipos").innerHTML =
    tipos.map(t => `<label class="opcion"><input type="checkbox" name="tipo" value="${esc(t)}"> ${esc(t)} <small>(${cuenta[t]})</small></label>`).join("") +
    (sinTipo ? `<p class="nota" style="width:100%">${sinTipo} versiones no tienen tipo publicado por la marca; si marcas un tipo, saldrán aparte como "por confirmar".</p>` : "");
}

// Crea las opciones de año con los años que existen en el JSON.
function armarAnios(aLaVenta) {
  const anios = [...new Set(aLaVenta.map(v => v.anio_modelo).filter(a => typeof a === "number"))].sort((a, b) => b - a);
  document.getElementById("anios").insertAdjacentHTML("beforeend",
    anios.map(a => `<label class="opcion"><input type="radio" name="anio" value="${a}"> ${a}</label>`).join(""));
}

// Pone en el formulario las respuestas que vengan en la URL.
function rellenarDesdeURL() {
  const p = new URLSearchParams(location.search);
  if (p.has("presupuesto")) rango.value = p.get("presupuesto");
  for (const campo of form.elements) {
    if (!campo.name || !p.has(campo.name)) continue;
    if (campo.type === "checkbox") campo.checked = p.getAll(campo.name).includes(campo.value);
    if (campo.type === "radio") campo.checked = p.get(campo.name) === campo.value;
  }
}

// Lee el formulario como si fuera la URL, y cuenta.
function actualizarConteo(aLaVenta) {
  textoDelPresupuesto();
  const r = leerRespuestas("?" + new URLSearchParams(new FormData(form)));
  let si = 0, duda = 0;
  for (const v of aLaVenta) {
    const { estado } = cumple(v, r);
    if (estado === "si") si++;
    if (estado === "duda") duda++;
  }
  conteo.innerHTML = si || duda
    ? `<b>${si}</b> ${si === 1 ? "versión cumple" : "versiones cumplen"}${duda ? ` y <b>${duda}</b> por confirmar` : ""}.`
    : "Ninguna versión cumple todo. Prueba a cambiar alguna respuesta.";
}

// Antes de mandar, quita los "Me da igual" para que la URL quede limpia.
form.addEventListener("submit", () => {
  for (const campo of form.elements) {
    if (campo.name && campo.value === "" && campo.checked) campo.disabled = true;
  }
  if (Number(rango.value) >= PRESUPUESTO_SIN_LIMITE) rango.disabled = true;
});
// Si regresas con el botón "atrás", vuelve a habilitar todo.
addEventListener("pageshow", () => { for (const c of form.elements) c.disabled = false; });

textoDelPresupuesto();
try {
  const datos = await cargarDatos();
  const aLaVenta = datos.versiones.filter(v => !enPausa(v));
  armarTipos(aLaVenta);
  armarAnios(aLaVenta);
  rellenarDesdeURL();
  actualizarConteo(aLaVenta);
  form.addEventListener("input", () => actualizarConteo(aLaVenta));
} catch (e) {
  mostrarError(conteo, e);
}
