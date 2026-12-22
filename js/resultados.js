// =========================================================
// resultados.js — lógica de resultados.html
// 1) Lee las respuestas de la URL.
// 2) Separa las versiones en: cumplen / por confirmar / no cumplen.
// 3) Ordena según la prioridad y pinta las tarjetas.
// =========================================================
import { cargarDatos, leerRespuestas, cumple, ordenar, PRIORIDADES, mostrarDato, pesos, esc,
         nombreVersion, precioViejo, enPausa, leerSeleccion, alternarSeleccion, MAX_COMPARAR,
         mostrarError, DIAS_PRECIO_VIEJO, segundos, esND } from "./comun.js";

const r = leerRespuestas();
const $ = id => document.getElementById(id);

// Los links de "Cambiar respuestas" llevan las mismas respuestas de vuelta al cuestionario.
$("cambiar").href = $("linkCuestionario").href = "index.html" + location.search;

// Resumen en palabras de lo que contestó la persona.
function resumen() {
  const partes = [];
  partes.push(r.presupuesto ? "hasta " + pesos(r.presupuesto) : "sin límite de precio");
  if (r.tipos.length) partes.push(r.tipos.join(" o "));
  if (r.pasajeros) partes.push(r.pasajeros + " pasajeros o más");
  if (r.transmision) partes.push(r.transmision === "manual" ? "manual" : "automático");
  if (r.traccion) partes.push("tracción " + r.traccion.toLowerCase());
  if (r.anio) partes.push("año " + r.anio);
  const p = PRIORIDADES[r.prioridad] || PRIORIDADES.precio;
  return `Buscas: ${partes.join(", ")}. Ordenado por ${p.texto}.`;
}

// Un "chip" con el dato. Si es N/D, dice de qué dato se trata
// (un "N/D" solito no le dice nada a la persona).
//   siempreEtiqueta: pone la etiqueta aunque haya valor ("Tracción Trasera").
function chip(etiqueta, dato, opciones = {}, siempreEtiqueta = false) {
  const texto = mostrarDato(dato, opciones);
  const conEtiqueta = esND(dato) || siempreEtiqueta;
  return `<span class="chip">${conEtiqueta ? etiqueta + ": " : ""}${texto}</span>`;
}

// Tarjeta de una versión. "razones" solo se muestran en "por confirmar".
function tarjeta(datos, v, lugar, razones = []) {
  const seleccionado = leerSeleccion().includes(v.id);
  const viejo = precioViejo(datos, v);
  return `<li class="tarjeta carro">
    <span class="lugar" aria-hidden="true">${lugar}</span>
    <div>
      <h3>${esc(nombreVersion(v))}</h3>
      <div class="precio">${mostrarDato(v.precio_lista_mxn, { formato: pesos })}</div>
      ${viejo ? `<p class="aviso">El precio tiene más de ${DIAS_PRECIO_VIEJO} días sin revisarse.</p>` : ""}
      <div class="chips">
        ${chip("Potencia", v.potencia_hp, { sufijo: " hp" })}
        ${chip("Transmisión", v.transmision)}
        ${chip("Tracción", v.traccion, {}, true)}
        ${chip("Carrocería", v.carroceria)}
        ${chip("0-100", v.aceleracion_0_100_s, { formato: segundos, sufijo: " s" }, true)}
        ${chip("Rendimiento", v.rendimiento_combinado_kml, { sufijo: " km/l" })}
      </div>
      ${razones.length ? `<ul class="razones">${razones.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
      <div class="acciones">
        <a class="boton principal" href="ficha.html?id=${encodeURIComponent(v.modelo_id)}#${encodeURIComponent(v.id)}">Ver ficha</a>
        <label class="opcion"><input type="checkbox" data-comparar="${esc(v.id)}" ${seleccionado ? "checked" : ""}> Comparar</label>
      </div>
    </div>
  </li>`;
}

function actualizarBarra() {
  const n = leerSeleccion().length;
  $("barraComparar").hidden = n === 0;
  $("textoComparar").textContent = n === 1 ? "1 carro elegido. Elige otro para comparar." : `${n} de ${MAX_COMPARAR} carros para comparar`;
}

// Un solo "escucha" para todas las casillas de comparar (delegación de eventos).
document.addEventListener("change", e => {
  const id = e.target.dataset?.comparar;
  if (!id) return;
  if (!alternarSeleccion(id)) {
    e.target.checked = false;
    alert(`Puedes comparar máximo ${MAX_COMPARAR} carros. Quita uno primero.`);
  }
  actualizarBarra();
});

try {
  const datos = await cargarDatos();
  $("resumenRespuestas").textContent = resumen();

  const si = [], duda = [], no = [];
  for (const v of datos.versiones) {
    if (enPausa(v)) continue; // los que ya no se venden no entran al top
    const res = cumple(v, r);
    if (res.estado === "si") si.push(v);
    else if (res.estado === "duda") duda.push({ v, razones: res.razones });
    else no.push({ v, razones: res.razones });
  }

  const top = ordenar(si, r.prioridad);
  $("titulo").textContent = top.length ? `Tu top ${top.length}` : "Ningún carro cumple todo";
  $("top").innerHTML = top.length
    ? top.map((v, i) => tarjeta(datos, v, i + 1)).join("")
    : `<li class="tarjeta">Prueba a subir el presupuesto o cambiar a "Me da igual" alguna respuesta. ${duda.length ? "Abajo hay carros por confirmar." : ""}</li>`;

  if (duda.length) {
    $("seccionDuda").hidden = false;
    const ordenDuda = ordenar(duda.map(x => x.v), r.prioridad);
    $("duda").innerHTML = ordenDuda.map(v => tarjeta(datos, v, "?", duda.find(x => x.v === v).razones)).join("");
  }

  if (no.length) {
    $("seccionNo").hidden = false;
    $("tituloNo").textContent = `No cumplen (${no.length}) · ver por qué`;
    $("no").innerHTML = no.map(({ v, razones }) =>
      `<li><a href="ficha.html?id=${encodeURIComponent(v.modelo_id)}">${esc(nombreVersion(v))}</a>: ${esc(razones.join(" "))}</li>`).join("");
  }
  actualizarBarra();
} catch (e) {
  mostrarError($("top"), e);
}
