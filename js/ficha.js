// =========================================================
// ficha.js — lógica de ficha.html?id=<modelo_id>
// Muestra todas las versiones de un modelo y año, con sus fuentes.
// =========================================================
import { cargarDatos, leerParametros, agruparPorModelo, precioDesde, mostrarDato, pesos, esc,
         enPausa, crearReferencias, nombreVersion, leerSeleccion, alternarSeleccion,
         MAX_COMPARAR, precioViejo, FILAS, mostrarError, DIAS_PRECIO_VIEJO } from "./comun.js";

const $ = id => document.getElementById(id);


function actualizarBarra() {
  const n = leerSeleccion().length;
  $("barraComparar").hidden = n === 0;
  $("textoComparar").textContent = n === 1 ? "1 carro elegido. Elige otro para comparar." : `${n} de ${MAX_COMPARAR} carros para comparar`;
}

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
  const grupos = agruparPorModelo(datos.versiones);
  let id = leerParametros().id || "";
  // Si alguien manda el id de una versión en vez del modelo, lo aceptamos también.
  const porVersion = datos.versiones.find(v => v.id === id);
  if (porVersion) id = porVersion.modelo_id;
  const vs = grupos.get(id);
  if (!vs) throw new Error(`No encontramos el carro "${id}". Regresa al cuestionario y elige uno de la lista.`);

  const base = vs[0];
  const anio = typeof base.anio_modelo === "number" ? " " + base.anio_modelo : "";
  const titulo = `${base.marca} ${base.modelo}${anio}`;
  document.title = titulo + " · Guía de carros México";
  $("titulo").textContent = titulo;

  const desde = precioDesde(vs.filter(v => !enPausa(v)));
  $("desde").innerHTML = desde != null ? "Desde " + pesos(desde) : "";

  const refs = crearReferencias(datos);

  // Aviso de pausa: si todas o algunas versiones ya no se venden.
  const pausadas = vs.filter(enPausa);
  if (pausadas.length) {
    const fuentesPausa = pausadas.flatMap(v => v.estado_fuente || []);
    const marcas = [...new Set(fuentesPausa)].map(c => refs.marcaClave(c)).join("");
    $("avisoPausa").innerHTML = `<p class="aviso pausa">${pausadas.length === vs.length
      ? "Ya no se vende en agencia." : `${pausadas.length} de ${vs.length} versiones ya no se venden en agencia.`}${marcas}</p>`;
  }

  // Nombre corto de la versión dentro de la ficha.
  const etiqueta = v => {
    const modelo = v.modelo !== base.modelo ? v.modelo + " " : "";
    return v.version && v.version !== "N/D" ? modelo + v.version : "Versión no publicada";
  };

  // Tarjetas de versiones (en celular se leen mejor que una tabla).
  const seleccion = leerSeleccion();
  $("versiones").innerHTML = vs.map(v => `
    <article class="tarjeta version" id="${esc(v.id)}">
      <h3>${esc(etiqueta(v))} ${enPausa(v) ? '<span class="etiqueta-pausa">En pausa</span>' : ""}</h3>
      <div class="precio">${mostrarDato(v.precio_lista_mxn, { formato: pesos })}${refs.marca(v.precio_lista_mxn)}</div>
      ${v.precio_lista_mxn?.nota ? `<span class="dato-nota">${esc(v.precio_lista_mxn.nota)}</span>` : ""}
      ${precioViejo(datos, v) ? `<p class="aviso">El precio tiene más de ${DIAS_PRECIO_VIEJO} días sin revisarse.</p>` : ""}
      <div class="chips"><span class="chip">${mostrarDato(v.transmision)}</span><span class="chip">${mostrarDato(v.potencia_hp, { sufijo: " hp" })}</span></div>
      ${enPausa(v) ? "" : `<label class="opcion"><input type="checkbox" data-comparar="${esc(v.id)}" ${seleccion.includes(v.id) ? "checked" : ""}> Comparar</label>`}
    </article>`).join("");

  // Tabla: una columna por versión, una fila por dato.
  const celda = (d, op) => `${mostrarDato(d, op)}${refs.marca(d)}${d?.nota ? `<span class="dato-nota">${esc(d.nota)}</span>` : ""}`;
  $("specs").innerHTML = `
    <thead><tr><th scope="col">Dato</th>${vs.map(v => `<th scope="col">${esc(etiqueta(v))}</th>`).join("")}</tr></thead>
    <tbody>${FILAS.map(([nombre, campo, op]) =>
      `<tr><th scope="row">${nombre}</th>${vs.map(v => `<td>${celda(v[campo], op)}</td>`).join("")}</tr>`).join("")}
    </tbody>`;

  // Notas de cada versión.
  const notas = vs.flatMap(v => (v.notas || []).map(n => `<li><b>${esc(etiqueta(v))}:</b> ${esc(n)}</li>`));
  if (notas.length) { $("seccionNotas").hidden = false; $("notas").innerHTML = notas.join(""); }

  // Otros años del mismo carro (misma marca y modelo, otro modelo_id).
  const otros = [...grupos.entries()].filter(([mid, g]) =>
    mid !== id && g[0].marca === base.marca && g[0].modelo === base.modelo);
  if (otros.length) {
    $("seccionOtros").hidden = false;
    $("otros").innerHTML = otros.map(([mid, g]) =>
      `<a class="boton" href="ficha.html?id=${encodeURIComponent(mid)}">${esc(nombreVersion({ ...g[0], version: "N/D" }))}</a>`).join("");
  }

  $("fuentes").innerHTML = refs.lista();
  actualizarBarra();

  // Si el link traía #id-de-versión, bajamos a esa versión.
  if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
} catch (e) {
  $("titulo").textContent = "No se pudo mostrar la ficha";
  mostrarError($("contenido"), e);
}
