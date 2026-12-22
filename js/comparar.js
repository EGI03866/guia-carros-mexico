// =========================================================
// comparar.js — lógica de comparar.html?v=id1,id2,id3
// Los carros salen del link (?v=...) o, si no hay, de lo que
// marcaste en resultados o en las fichas.
// =========================================================
import { cargarDatos, leerParametros, leerSeleccion, guardarSeleccion, MAX_COMPARAR, FILAS,
         mostrarDato, esND, esc, nombreVersion, enPausa, crearReferencias, mostrarError } from "./comun.js";

const $ = id => document.getElementById(id);

// ¿Qué celdas ganan en una fila? Devuelve un Set con los índices ganadores.
// Solo cuenta números, ignora N/D, y no compara unidades distintas.
function ganadores(datosFila, gana) {
  if (!gana) return new Set();
  const conValor = datosFila.map((d, i) => ({ d, i })).filter(x => !esND(x.d) && typeof x.d.valor === "number");
  if (conValor.length < 2) return new Set();
  const unidades = new Set(conValor.map(x => x.d.unidad || ""));
  if (unidades.size > 1) return new Set();
  const nums = conValor.map(x => x.d.valor);
  const mejor = gana === "menor" ? Math.min(...nums) : Math.max(...nums);
  if (nums.every(n => n === mejor)) return new Set(); // todos empatan: nadie gana
  return new Set(conValor.filter(x => x.d.valor === mejor).map(x => x.i));
}

function pintar(datos, ids) {
  const vs = ids.map(id => datos.versiones.find(v => v.id === id)).filter(Boolean);
  guardarSeleccion(vs.map(v => v.id));
  // Actualiza la URL sin recargar, para que el link se pueda compartir.
  history.replaceState(null, "", vs.length ? "comparar.html?v=" + vs.map(v => encodeURIComponent(v.id)).join(",") : "comparar.html");

  $("copiar").hidden = vs.length < 2;
  if (vs.length < 2) {
    $("aviso").textContent = vs.length ? "Elige al menos otra versión para comparar." : "Elige 2 o 3 versiones arriba.";
    $("tabla").innerHTML = "";
    $("seccionFuentes").hidden = true;
    return;
  }
  $("aviso").textContent = vs.some(enPausa) ? "Ojo: una de las versiones ya no se vende en agencia." : "";

  const refs = crearReferencias(datos);
  const encabezado = `<thead><tr><th scope="col">Dato</th>${vs.map(v =>
    `<th scope="col"><a href="ficha.html?id=${encodeURIComponent(v.modelo_id)}#${encodeURIComponent(v.id)}">${esc(nombreVersion(v))}</a>${enPausa(v) ? ' <span class="etiqueta-pausa">En pausa</span>' : ""}</th>`).join("")}</tr></thead>`;
  const cuerpo = FILAS.map(([nombre, campo, op, gana]) => {
    const fila = vs.map(v => v[campo]);
    const g = ganadores(fila, gana);
    return `<tr><th scope="row">${nombre}</th>${fila.map((d, i) =>
      `<td class="${g.has(i) ? "mejor" : ""}">${mostrarDato(d, op)}${refs.marca(d)}${g.has(i) ? ' <span class="sr-only">(el mejor)</span>' : ""}</td>`).join("")}</tr>`;
  }).join("");
  $("tabla").innerHTML = encabezado + "<tbody>" + cuerpo + "</tbody>";
  $("fuentes").innerHTML = refs.lista();
  $("seccionFuentes").hidden = false;
}

try {
  const datos = await cargarDatos();
  const delLink = (leerParametros().v || "").split(",").filter(Boolean);
  let ids = (delLink.length ? delLink : leerSeleccion()).slice(0, MAX_COMPARAR);

  // Tres listas desplegables, agrupadas por marca.
  const marcas = [...new Set(datos.versiones.map(v => v.marca))].sort();
  const opciones = marcas.map(m => `<optgroup label="${esc(m)}">${datos.versiones.filter(v => v.marca === m)
    .map(v => `<option value="${esc(v.id)}">${esc(nombreVersion(v))}${enPausa(v) ? " (en pausa)" : ""}</option>`).join("")}</optgroup>`).join("");
  $("elegir").innerHTML = [0, 1, 2].map(i => `
    <label class="pregunta selector">Carro ${i + 1}
      <select data-lugar="${i}"><option value="">— Ninguno —</option>${opciones}</select>
    </label>`).join("");
  const selects = [...document.querySelectorAll("#elegir select")];
  selects.forEach((s, i) => { s.value = ids[i] || ""; });

  $("elegir").addEventListener("change", () => {
    ids = [...new Set(selects.map(s => s.value).filter(Boolean))]; // sin repetidos
    pintar(datos, ids);
  });
  $("copiar").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(location.href); $("copiar").textContent = "Link copiado"; }
    catch { prompt("Copia este link:", location.href); }
  });
  pintar(datos, ids);
} catch (e) {
  mostrarError($("contenido"), e);
}
