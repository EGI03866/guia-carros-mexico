// =========================================================
// comun.js: datos y reglas de la guía (no dibuja pantallas).
// Lo usan index.html (la app) y revisar.html.
// Es un script normal: todo lo que se define aquí queda disponible
// para los archivos que se cargan después (app.js).
// =========================================================

// Cuántos días puede tener un precio antes de avisar que está viejo.
const DIAS_PRECIO_VIEJO = 60;

// ---------- 1. Cargar el JSON ----------
// En el sitio se pide data/carros.json al servidor (por eso, en tu compu,
// ocupas un servidor local; ver README). En la vista previa de un solo
// archivo, los datos ya vienen dentro de la página.
async function cargarDatos() {
  if (window.DATOS_INCRUSTADOS) return window.DATOS_INCRUSTADOS;
  const r = await fetch("data/carros.json");
  if (!r.ok) throw new Error("No se pudo leer data/carros.json (" + r.status + ")");
  return r.json();
}
// La app no baja todo: primero el índice ligero (data/indice.json, sin fuentes ni textos largos)
// y la ficha completa de un modelo (data/fichas/<modelo>.json) solo cuando la abres.
// Los dos salen de carros.json con herramientas/partir.py.
// La vista previa trae los datos comprimidos (gzip en base64) para pesar menos; aquí se descomprimen.
async function desgz(b64) {
  const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  return JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).text());
}
let FICHAS_TODAS = null;
async function cargarIndice() {
  let ix = window.INDICE_INCRUSTADO || (window.INDICE_GZ ? await desgz(window.INDICE_GZ) : null);
  if (!ix) {
    const r = await fetch("data/indice.json");
    if (!r.ok) throw new Error("No se pudo leer data/indice.json (" + r.status + ")");
    ix = await r.json();
  }
  // Cada versión trae sus valores en el orden de "campos"; se regresan a la forma { valor, unidad }.
  const versiones = ix.versiones.map(([base, vals]) => {
    const v = { ...base };
    ix.campos.forEach((c, i) => { const x = vals[i]; v[c] = x == null ? { valor: "N/D", fuente: null } : Array.isArray(x) ? { valor: x[0], unidad: x[1] } : { valor: x }; });
    return v;
  });
  return { actualizado: ix.actualizado, nota: ix.nota, n_fuentes: ix.n_fuentes, precios_fechas: ix.precios_fechas, tipos_fuente: ix.tipos_fuente, versiones };
}
const FICHAS_LISTAS = new Map(), FICHAS_PEDIDAS = new Map();
const fichaLista = mid => FICHAS_LISTAS.get(mid) || null;
function cargarFicha(mid) {
  if (FICHAS_LISTAS.has(mid)) return Promise.resolve(FICHAS_LISTAS.get(mid));
  if (!FICHAS_PEDIDAS.has(mid)) {
    const p = (window.FICHAS_GZ ? (FICHAS_TODAS ||= desgz(window.FICHAS_GZ)).then(t => t[mid])
      : window.FICHAS_INCRUSTADAS ? Promise.resolve(window.FICHAS_INCRUSTADAS[mid])
      : fetch("data/fichas/" + encodeURIComponent(mid) + ".json").then(r => { if (!r.ok) throw new Error("No se pudo leer la ficha (" + r.status + ")"); return r.json(); }))
      .then(f => { if (!f) throw new Error("No encontramos la ficha de este carro"); FICHAS_LISTAS.set(mid, f); return f; })
      .finally(() => FICHAS_PEDIDAS.delete(mid));
    FICHAS_PEDIDAS.set(mid, p);
  }
  return FICHAS_PEDIDAS.get(mid);
}

// ---------- 2. Un dato ----------
// Cada dato es { "valor": 184, "fuente": "clave" }; si no se tiene, { "valor": "N/D", "fuente": null }.
// Para equipo, "No aparece" significa: la ficha oficial lista el equipo y eso no viene.
const esND = d => !d || d.valor === "N/D" || d.valor == null;
const valor = d => (esND(d) ? null : d.valor);
const num = d => (typeof valor(d) === "number" ? d.valor : null);
const tiene = d => typeof valor(d) === "string" && d.valor.startsWith("Sí");
const noTiene = d => !esND(d) && !tiene(d);

// ---------- 3. Formatos ----------
const pesos = n => "$" + Number(n).toLocaleString("es-MX");
const miles = n => Number(n).toLocaleString("es-MX");
const segundos = n => Number(n).toFixed(1);
// «2026-12-22» → «22 dic 2026»
const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const fechaCorta = f => { const [a, m, d] = String(f || "").split("-").map(Number); return a && m && d ? `${d} ${MESES_CORTOS[m - 1]} ${a}` : String(f || ""); };
function esc(t) {
  return String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
// Dato → HTML. N/D sale en gris; "No aparece" se explica.
function mostrarDato(d, { formato, sufijo = "" } = {}) {
  if (esND(d)) return '<span class="nd" title="La marca no publica este dato">N/D</span>';
  if (d.valor === "No aparece") return '<span class="no-aparece">No aparece en la ficha</span>';
  const texto = formato && typeof d.valor === "number" ? formato(d.valor) : d.valor;
  return esc(texto + (typeof d.valor === "number" ? sufijo : "") + (d.unidad ? " " + d.unidad : ""));
}

// ---------- 4. Versiones y modelos ----------
const enPausa = v => v.estado === "en_pausa";
// "Mazda2", no "Mazda Mazda2".
const marcaModelo = v => (v.modelo.startsWith(v.marca) ? v.modelo : `${v.marca} ${v.modelo}`);
// La versión sin las palabras que ya trae el modelo: "RAV4 HEV" + "LE HEV" → "LE"; "Integra Type S" + "Type S" → "".
function versionCorta(v) {
  if (!v.version || v.version === "N/D" || v.version === "Versión publicada") return "";
  const enModelo = new Set(v.modelo.toLowerCase().split(/\s+/));
  return v.version.split(/\s+/).filter(p => !enModelo.has(p.toLowerCase())).join(" ");
}
function nombreVersion(v) {
  const anio = typeof v.anio_modelo === "number" ? " " + v.anio_modelo : "", ver = versionCorta(v);
  return `${marcaModelo(v)}${ver ? " " + ver : ""}${anio}`;
}
function agruparPorModelo(vs) {
  const g = new Map();
  for (const v of vs) { if (!g.has(v.modelo_id)) g.set(v.modelo_id, []); g.get(v.modelo_id).push(v); }
  return g;
}
// El mismo carro en 2025, 2026 y 2027 es un solo modelo: aquí se juntan sus años.
// Devuelve [{ mid, anios: [mid, ...], g: versiones }]; "mid" es el año más nuevo que sí se vende.
function agruparFamilias(vs) {
  const f = new Map();
  for (const [mid, g] of agruparPorModelo(vs)) { const k = g[0].marca + "|" + g[0].modelo; if (!f.has(k)) f.set(k, []); f.get(k).push([mid, g]); }
  return [...f.values()].map(l => {
    const anio = g => (typeof g[0].anio_modelo === "number" ? g[0].anio_modelo : 0);
    l.sort((a, b) => a[1].every(enPausa) - b[1].every(enPausa) || anio(b[1]) - anio(a[1]));
    return { mid: l[0][0], anios: l.map(([m]) => m), g: l.flatMap(([, g]) => g) };
  });
}
function precioDesde(vs) {
  const p = vs.map(v => num(v.precio_lista_mxn)).filter(x => x != null);
  return p.length ? Math.min(...p) : null;
}
// La fecha de hoy se toma de Sonora, no de UTC: a las 5 de la tarde de allá, en UTC ya es mañana.
const hoySonora = (d = new Date()) => d.toLocaleDateString("en-CA", { timeZone: "America/Hermosillo" });
// Promoción que publica la marca. Desaparece sola al día siguiente de vencer; si la página no dice hasta cuándo, a los 30 días de vista.
// Nunca entra en el orden ni en los filtros: esos van con el precio de lista.
function promoVigente(v, hoy = hoySonora()) {
  const p = num(v.precio_promo), t = String(valor(v.promo_vence) || ""), f = t.match(/\d{4}-\d\d-\d\d/)?.[0];
  if (p == null || !f) return null;
  const sinFecha = t.startsWith("vista");
  if (sinFecha ? (new Date(hoy) - new Date(f)) / 864e5 > 30 : hoy > f) return null;
  return { precio: p, condicion: valor(v.promo_condicion) || "", vence: sinFecha ? null : f, vista: sinFecha ? f : null, contado: num(v.precio_contado) };
}
// La foto casi nunca es del carro exacto que se vende aquí: esta leyenda dice de qué año y de qué país es.
// foto_anio = año modelo que dice la fuente; si no lo dice, queda N/D y se usa el año en que se tomó.
function avisoFoto(v) {
  const f = v.foto;
  if (!f?.url) return "";
  const anio = typeof f.foto_anio === "number" ? f.foto_anio : null, pais = f.foto_mercado && f.foto_mercado !== "N/D" ? f.foto_mercado : null;
  const mx = pais === "México", hoy = typeof v.anio_modelo === "number" ? v.anio_modelo : null;
  if (mx && anio && anio === hoy) return "";
  const fin = mx ? `; el${hoy ? " " + hoy : " actual"} puede cambiar en detalles.` : "; el de México puede cambiar en detalles.";
  const en = pais === "Reino Unido" ? "el Reino Unido" : pais, de = pais === "Reino Unido" ? "del Reino Unido" : `de ${pais}`;
  if (anio) return `Foto de un modelo ${anio}${pais && !mx ? `, versión ${de}` : ""}${fin}`;
  if (pais || f.foto_tomada) return `Foto tomada${pais ? ` en ${en}` : ""}${f.foto_tomada ? ` en ${f.foto_tomada}` : ""}${fin}`;
  return `No sabemos de qué año ni de qué país es esta foto${fin}`;
}
// Lo que va sobre la foto, en una línea: año y país. La leyenda completa se abre al tocar.
function fotoCorta(f) {
  const anio = typeof f?.foto_anio === "number" ? f.foto_anio : f?.foto_tomada || null, pais = f?.foto_mercado && f.foto_mercado !== "N/D" ? f.foto_mercado : null;
  return "Foto: " + ([anio, pais].filter(Boolean).join(", ") || "año y país N/D");
}
const textoPromo = (p, largo) => `Promoción: ${pesos(p.precio)} ${p.condicion}, ${p.vence ? "hasta el " + fechaCorta(p.vence) : `sin fecha de fin publicada; vista el ${fechaCorta(p.vista).replace(/ \d{4}$/, "")}`}.${p.contado && largo ? ` De contado: ${pesos(p.contado)}.` : ""}`;
function precioViejo(datos, v, hoy = new Date()) {
  const f = datos.fuentes[v.precio_lista_mxn?.fuente];
  if (!f?.consultado) return false;
  return (hoy - new Date(f.consultado)) / 864e5 > DIAS_PRECIO_VIEJO;
}
// Familia de transmisión y tracción, para filtrar.
const esManual = v => /^manual/i.test(valor(v.transmision) || "");
const familiaTransmision = v => (esND(v.transmision) ? null : esManual(v) ? "Manual" : "Automática");
function familiaTraccion(v) {
  const t = valor(v.traccion) || "";
  return /^integral|awd|4x4|4wd|e-?four|4orce/i.test(t) ? "Integral" : /^trasera/i.test(t) ? "Trasera" : /^delantera/i.test(t) ? "Delantera" : null;
}
function familiaCombustible(v) {
  const c = valor(v.combustible) || "";
  if (!c) return null;
  if (/conectable/i.test(c)) return "Híbrido conectable";
  if (/h[ií]brido/i.test(c)) return "Híbrido";
  if (/el[eé]ctrico/i.test(c)) return "Eléctrico";
  if (/di[eé]sel/i.test(c)) return "Diésel";
  return "Gasolina";
}

// ---------- 5. Secciones de la ficha (y del comparador) ----------
// [título, campo, formato, quién gana al comparar, campo que debe ser igual para poder compararlos]
const SECCIONES = [
  ["Precio y tipo", [
    ["Precio de lista", "precio_lista_mxn", { formato: pesos }, "menor"],
    ["Carrocería", "carroceria"],
    ["Pasajeros", "pasajeros", {}, "mayor"],
    ["Combustible", "combustible"],
    ["Carga útil", "carga_util_kg", { formato: miles, sufijo: " kg" }, "mayor"],
    ["Arrastre", "arrastre_kg", { formato: miles, sufijo: " kg" }, "mayor"],
  ]],
  ["Motor y transmisión", [
    ["Motor", "motor"],
    ["Cilindrada", "cilindrada"],
    ["Potencia", "potencia_hp", { sufijo: " hp" }, "mayor"],
    ["Torque", "torque", {}, "mayor"],
    ["Transmisión", "transmision"],
    ["Tracción", "traccion"],
  ]],
  ["Desempeño", [
    ["0 a 100 km/h", "aceleracion_0_100_s", { formato: segundos, sufijo: " s" }, "menor"],
    ["Velocidad máxima", "velocidad_max_kmh", { sufijo: " km/h" }, "mayor"],
    ["Peso", "peso_kg", { formato: miles, sufijo: " kg" }, "menor"],
    ["Suspensión", "suspension"],
    ["Frenos", "frenos"],
    ["Rines", "rines"],
    ["Llantas", "llantas"],
  ]],
  ["Consumo", [
    ["Rendimiento combinado", "rendimiento_combinado_kml", { sufijo: " km/l" }, "mayor"],
    ["En ciudad", "rendimiento_ciudad_kml", { sufijo: " km/l" }, "mayor"],
    ["En carretera", "rendimiento_carretera_kml", { sufijo: " km/l" }, "mayor"],
    ["En qué modo se midió", "rendimiento_modo"],
    ["Tanque", "tanque_l", { sufijo: " L" }, "mayor"],
  ]],
  ["Batería y carga", [
    ["Autonomía", "autonomia_km", { sufijo: " km" }, "mayor", "autonomia_norma"],
    ["Km en modo eléctrico", "autonomia_electrica_km", { sufijo: " km" }, "mayor", "autonomia_norma"],
    ["Norma con que se midió", "autonomia_norma"],
    ["Batería", "bateria_kwh", { sufijo: " kWh" }],
    ["Carga en casa (AC)", "carga_ac_kw", { sufijo: " kW" }, "mayor"],
    ["Carga rápida (DC)", "carga_dc_kw", { sufijo: " kW" }, "mayor"],
    ["Tiempo de carga rápida", "carga_rapida"],
    ["Consumo", "consumo_kwh_100km", { sufijo: " kWh cada 100 km" }, "menor", "autonomia_norma"],
    ["Garantía de la batería", "garantia_bateria"],
  ]],
  ["Medidas y espacio", [
    ["Largo", "largo_mm", { formato: miles, sufijo: " mm" }],
    ["Ancho", "ancho_mm", { formato: miles, sufijo: " mm" }],
    ["Cómo se midió el ancho", "ancho_metodo"],
    ["Alto", "alto_mm", { formato: miles, sufijo: " mm" }],
    ["Distancia entre ejes", "distancia_ejes_mm", { formato: miles, sufijo: " mm" }],
    ["Cajuela", "cajuela_l", { sufijo: " L" }, "mayor", "cajuela_metodo"],
    ["Cómo se midió la cajuela", "cajuela_metodo"],
    ["Con la 3ª fila en uso", "cajuela_3a_l", { sufijo: " L" }, "mayor"],
    ["Con la 3ª fila abatida", "cajuela_2a_l", { sufijo: " L" }, "mayor"],
  ]],
  ["Seguridad", [
    ["Bolsas de aire", "bolsas_aire"],
    ["Frenado de emergencia", "frenado_emergencia"],
    ["Cámara de reversa", "camara"],
    ["Alerta de punto ciego", "punto_ciego"],
    ["Crucero adaptativo", "crucero_adaptativo"],
    ["Latin NCAP", "latin_ncap"],
  ]],
  ["Tecnología y equipo", [
    ["Pantalla central", "pantalla_pulg", { sufijo: '"' }, "mayor"],
    ["Apple CarPlay", "carplay"],
    ["Android Auto", "android_auto"],
    ["Quemacocos / techo solar", "quemacocos"],
    ["Vestiduras", "vestiduras"],
  ]],
  ["Garantía y servicios", [
    ["Garantía del carro", "garantia"],
    ["Costo de los servicios", "servicios"],
  ]],
];
// El dato de una fila. Si la autonomía cambia según el motor (Volvo), va el rango escrito en lugar de N/D.
const datoFila = (v, campo) => campo === "autonomia_km" && num(v[campo]) == null && !esND(v.autonomia_texto) ? { ...v.autonomia_texto, nota: v[campo]?.nota } : v[campo];
const FILAS = SECCIONES.flatMap(([, filas]) => filas);
// Las secciones que le tocan a estos carros: un eléctrico no tiene «Consumo» en km/l ni tanque, y uno de gasolina no tiene batería que cargar.
function seccionesDe(vs) {
  const f = vs.map(familiaCombustible), soloLuz = f.every(x => x === "Eléctrico"), enchufa = f.some(x => x === "Eléctrico" || x === "Híbrido conectable");
  return SECCIONES.filter(([n]) => (n === "Consumo" ? !soloLuz : n === "Batería y carga" ? enchufa : true))
    // Las filas que ninguno de estos carros usa (por ejemplo, km en modo eléctrico en un eléctrico puro) no salen.
    .map(([n, filas]) => [n, filas.filter(([, c]) => !["autonomia_km", "autonomia_electrica_km", "consumo_kwh_100km", "cajuela_metodo", "ancho_metodo", "cajuela_2a_l", "cajuela_3a_l", "carga_util_kg", "arrastre_kg", "rendimiento_modo", "servicios"].includes(c) || vs.some(v => v[c]))]);
}

// ---------- 6. El cuestionario ----------
// tipo: "rango" (barra), "uno" (una opción) o "varios" (puedes marcar varias).
// Ninguna es obligatoria: "Saltar" = me da igual.
const ORDEN_TIPOS = ["Sedán", "Hatchback", "Coupé", "Convertible", "SUV", "Pickup", "Van"];
// Cada opción: [valor, texto, explicación corta]. Las preguntas hablan de tu vida, no de fichas técnicas.
const DESC_TIPO = {
  "Sedán": "Cajuela separada. El más común y cómodo para diario.", "Hatchback": "Compacto, con la cajuela pegada a la cabina. Fácil de estacionar.",
  "Coupé": "Dos puertas y diseño deportivo.", "Convertible": "El techo se quita o se abre.", "SUV": "Más alto: mejor para topes, terracería y ver el camino.",
  "Pickup": "Con caja atrás para carga.", "Van": "Para muchas personas o mucha carga.",
};
const DESC_COMBUSTIBLE = {
  "Gasolina": "Lo normal: cargas en cualquier gasolinera.", "Híbrido": "Gasolina más un motor eléctrico que se carga solo. Gasta menos en ciudad.",
  "Híbrido conectable": "Lo conectas para andar unos km en eléctrico y luego sigue con gasolina.", "Eléctrico": "Solo se conecta: ocupas dónde cargarlo.", "Diésel": "Para mucha carga y carretera.",
};
// Cada pregunta sirve para algo: o quita carros que no te sirven, o decide el orden de tu top.
// Las que dependen de otra respuesta (mostrarSi) solo salen cuando aplican.
const ATRAS_ADULTOS = ["adultos", "silla"];
const pideAtras = r => ["4", "5"].includes(r.pasajeros);
const USOS_TEXTO = [["ciudad", "Ciudad y tráfico diario", "Ir al trabajo, la escuela, mandados."],
  ["carretera", "Viajes por carretera", "Salir a otras ciudades seguido."],
  ["familia", "Llevar a la familia", "Pareja, hijos, papás."],
  ["trabajo", "Trabajo", "Visitar clientes, repartir, ir a la obra."],
  ["plataformas", "Uber, DiDi o plataformas", "Que gaste poco y tenga 4 puertas y cajuela."],
  ["primero", "Es mi primer carro", "Que no cueste mucho, gaste poco y sea seguro."],
  ["pista", "Ir a pista o arrancones", "Potencia, aceleración y velocidad."]];
const PREGUNTAS = [
  { id: "uso", tipo: "varios", max: 4, titulo: "¿Para qué lo vas a usar?", ayuda: "Marca todo lo que aplique (hasta 4). Si marcas más de uno, después te preguntamos cuál es el más importante.",
    opciones: USOS_TEXTO },
  { id: "principal", tipo: "uno", titulo: "De esos, ¿cuál es el más importante?", ayuda: "Ese uso pesa el doble en tu top.",
    mostrarSi: r => (r.uso || []).length > 1, opcionesDe: r => USOS_TEXTO.filter(([k]) => (r.uso || []).includes(k)) },
  { id: "pasajeros", tipo: "uno", titulo: "¿A cuántas personas llevas seguido, contándote?", ayuda: "Lo normal en tu semana, no el viaje de una vez al año: eso te lo preguntamos después.",
    opciones: [["2", "1 o 2", "Hasta los deportivos de 2 asientos te sirven."], ["4", "3 o 4", "Quita los de 2 asientos."], ["5", "5", "Un carro de 5 lugares."], ["7", "6 o 7", "Ocupas tercera fila."], ["8", "8 o más", "Vans y SUVs muy grandes."]] },
  { id: "atras", tipo: "uno", titulo: "¿Quiénes van atrás normalmente?", ayuda: "Los coupés y convertibles de 4 lugares tienen asientos de atrás muy chicos y solo 2 puertas.",
    mostrarSi: pideAtras,
    opciones: [["adultos", "Adultos o adolescentes", "Quitamos coupés y convertibles: atrás no caben bien."], ["silla", "Niños con silla para auto", "Quitamos coupés y convertibles: con 2 puertas es muy difícil subirlos."],
      ["ninos", "Niños sin silla", "Los coupés se quedan, pero bajan en tu top."], ["casi_nadie", "Casi nunca va alguien atrás", "Los coupés se quedan."]] },
  { id: "ocasional", tipo: "uno", sinIgual: true, titulo: "¿Hay veces que ocupas más lugares?", ayuda: "Por ejemplo, cuando salen con los abuelos o con amigos el fin de semana. No quita carros: sube en tu top a los que sí tienen esos lugares. Si es casi diario, mejor regresa y cambia la pregunta anterior.",
    mostrarSi: r => ["2", "4", "5"].includes(r.pasajeros),
    opcionesDe: r => [["no", "No, con esos lugares me alcanza", ""], ["4", "Sí, a veces somos 3 o 4", "Suben los de 4 o más lugares."], ["5", "Sí, a veces somos 5", "Suben los de 5 lugares."], ["7", "Sí, a veces somos 6 o 7", "Suben los de tercera fila."]]
      .filter(([k]) => k === "no" || Number(k) > Number(r.pasajeros)) },
  { id: "caminos", tipo: "varios", titulo: "¿Por dónde vas a manejar?", ayuda: "Marca todo lo que aplique. Las de terracería quitan carros que no aguantan esos caminos.",
    opciones: [["pavimento", "Calles y carreteras pavimentadas", ""], ["baches", "Calles con baches, topes y vados", "Suben los carros más altos del piso."],
      ["terraceria_ligera", "Terracería de vez en cuando", "Ir al rancho o a la playa unas veces al año. Suben las SUVs, pickups y la tracción integral."],
      ["terraceria", "Terracería, arena o lodo seguido", "Solo SUVs y pickups."], ["4x4", "Brechas difíciles, dunas o cerros", "Solo SUVs y pickups con tracción integral o 4x4."]] },
  { id: "carga", tipo: "varios", titulo: "¿Qué cargas seguido?", ayuda: "Marca todo lo que aplique. La carga pesada y la paquetería quitan carros; lo demás sube a los de cajuela grande.",
    opciones: [["nada", "Nada fuera de lo normal", "Mochila, súper, una maleta."], ["maletas", "Maletas, carriola o cosas grandes", "Sube a los de cajuela grande."],
      ["deportes", "Bicis, tablas o equipo de deporte", "Sube a los de cajuela grande."], ["chica", "Herramienta o mercancía chica", "Sube a los de cajuela grande."],
      ["pesada", "Material de construcción o carga pesada", "Solo pickups."], ["volumen", "Mucha mercancía o paquetería", "Solo vans y pickups."]] },
  { id: "estacionar", tipo: "uno", titulo: "¿Dónde lo vas a estacionar?", ayuda: "Una SUV grande o una pickup no caben en todas las cocheras.",
    opciones: [["amplio", "Cochera o estacionamiento amplio", "El tamaño no importa."], ["apretado", "Cochera chica, en la calle o en lugares apretados", "Suben los carros más cortos."]] },
  { id: "km", tipo: "uno", titulo: "¿Cuánto manejas a la semana?", ayuda: "Más o menos. Con esto calculamos cuánta gasolina gastarías al mes y, si manejas mucho, pesa más que gaste poco.",
    opciones: [["50", "Menos de 100 km", "Unos cuantos mandados."], ["200", "100 a 300 km", "Ir y venir al trabajo o a la escuela."], ["450", "300 a 600 km", "Diario y lejos."], ["800", "Más de 600 km", "Te la vives manejando."]] },
  { id: "manejo", tipo: "uno", titulo: "¿Cómo quieres que se sienta al manejar?",
    opciones: [["economico", "Tranquilo, que gaste poco", "Sube a los que rinden más km por litro."], ["fuerza", "Con fuerza para rebasar o subir con carga", "Sube a los de más potencia."],
      ["deportivo", "Deportivo: que acelere fuerte y se sienta pegado al piso", "Suben los coupés, sedanes y hatchbacks potentes."]] },
  { id: "tipo", tipo: "varios", flex: true, titulo: "¿Qué forma de carro te late?", ayuda: "Si ya sabes cuál quieres, márcala. Si no marcas ninguna, entran todas las que te sirven." },
  { id: "transmision", tipo: "varios", flex: true, titulo: "¿Manual o automático?", ayuda: "Si te da igual, salta esta.",
    opciones: [["Automática", "Automático", "Sin clutch. Lo más cómodo en el tráfico."], ["Manual", "Manual", "Con clutch. Más control y casi siempre más barato."]] },
  { id: "combustible", tipo: "varios", flex: true, titulo: "¿Con qué quieres que se mueva?", ayuda: "Puedes marcar varios." },
  { id: "cargador", tipo: "uno", titulo: "¿Tienes dónde cargar un carro eléctrico?", ayuda: "En tu casa o en tu trabajo, con un contacto o un cargador. Depender solo de cargadores públicos es complicado.",
    mostrarSi: r => !(r.combustible || []).length || r.combustible.some(c => c === "Eléctrico" || c === "Híbrido conectable"),
    opciones: [["si", "Sí", "Los eléctricos entran en tus opciones."], ["no", "No", "Quitamos los eléctricos. Los híbridos conectables sí entran: también andan con gasolina."]] },
  { id: "traccion", tipo: "varios", flex: true, titulo: "¿Qué tracción?", ayuda: "Te la preguntamos por los caminos o el manejo que marcaste.",
    mostrarSi: r => (r.caminos || []).some(c => c.startsWith("terraceria")) || r.manejo === "deportivo" || (r.uso || []).includes("pista") || (r.tipo || []).some(t => t === "SUV" || t === "Pickup"),
    opciones: [["Delantera", "Delantera", "La de casi todos los carros de diario. Gasta menos."], ["Trasera", "Trasera", "La de los deportivos: se siente al acelerar y sirve para derrapar."], ["Integral", "Integral (AWD / 4x4)", "Las 4 ruedas empujan: lodo, arena, lluvia y terracería."]] },
  { id: "prioridad", tipo: "varios", max: 3, ordenada: true, titulo: "Si tuvieras que escoger, ¿qué pesa más?", ayuda: "Elige hasta 3, en orden: la primera que toques pesa más. Esto pesa más que todo lo demás en tu top.",
    opciones: [["precio", "Que sea barato", ""], ["consumo", "Que gaste poca gasolina", ""], ["seguridad", "Seguridad", "Ayudas de manejo, bolsas de aire y prueba de choque de Latin NCAP."], ["espacio", "Cajuela grande", ""],
      ["potencia", "Potencia", ""], ["aceleracion", "Aceleración", "Solo cuenta en carros que publican su 0 a 100."], ["equipo", "Tecnología y equipo", "CarPlay, Android Auto y quemacocos."],
      ["pasajeros", "Que quepan muchos", "Más asientos."], ["compacto", "Fácil de estacionar", "Que sea corto."]] },
  { id: "detalle", tipo: "texto", titulo: "¿Hay algún detalle que te importe mucho?", ayuda: "Escríbelo como lo dirías, con tus palabras. Entendemos más de 1,500 palabras y frases: «que haga drift», «cajuela enorme para la carriola», «una troca que no sea diésel», «que no sea tragona». Lo que viene en las fichas sube en tu top a los carros que lo tienen; lo demás te lo recordamos para la agencia.",
    ejemplo: "Ej.: que sea rápida pero que no sea tragona, con CarPlay y cajuela grande" },
  { id: "marca", tipo: "varios", titulo: "¿Solo te interesan ciertas marcas?", ayuda: "Si no marcas ninguna, entran todas. Si marcas alguna, solo salen esas." },
  // El dinero va al final: así arranca en el carro más barato que cumple con todo lo demás.
  { id: "presupuesto", tipo: "pago", titulo: "¿Cómo lo vas a pagar?", ayuda: "De contado pones lo máximo que quieres gastar. A crédito pones tu enganche y la mensualidad que puedes pagar, y calculamos hasta cuánto te alcanza." },
];

// ---------- El detalle que escribes con tus palabras ----------
// Un vocabulario por ideas: cada idea junta sinónimos, palabras del norte, palabras en inglés que se usan
// en México y faltas comunes. Cada idea hace una de estas cosas (o varias):
//   r: busca carros que lo tienen (rasgo: 1 sí, 0 no, null la marca no lo publica). Con varios, basta uno.
//   c: sube criterios del top (cajuela, rendimiento, potencia...), con su peso.
//   inv: la palabra dice lo contrario («tragón» es lo opuesto a «que gaste poco»).
//   nm: no viene en las fichas de las marcas (color, comodidad, confiabilidad): se recuerda para la agencia.
const RASGOS = {
  carplay: v => siNo(v.carplay), android_auto: v => siNo(v.android_auto), camara: v => siNo(v.camara),
  frenado: v => siNo(v.frenado_emergencia), punto_ciego: v => siNo(v.punto_ciego), crucero: v => siNo(v.crucero_adaptativo),
  quemacocos: v => siNo(v.quemacocos), piel: v => (esND(v.vestiduras) ? null : /piel/i.test(valor(v.vestiduras)) ? 1 : 0),
  pantalla: v => (num(v.pantalla_pulg) == null ? null : num(v.pantalla_pulg) >= 10 ? 1 : 0),
  manual: v => (esND(v.transmision) ? null : esManual(v) ? 1 : 0), automatico: v => (esND(v.transmision) ? null : esManual(v) ? 0 : 1),
  integral: v => (familiaTraccion(v) ? (familiaTraccion(v) === "Integral" ? 1 : 0) : null),
  trasera: v => (familiaTraccion(v) ? (familiaTraccion(v) === "Trasera" ? 1 : 0) : null),
  delantera: v => (familiaTraccion(v) ? (familiaTraccion(v) === "Delantera" ? 1 : 0) : null),
  tercera: v => (num(v.pasajeros) == null ? null : num(v.pasajeros) >= 7 ? 1 : 0),
};
const siNo = d => (esND(d) ? null : tiene(d) ? 1 : 0);
const rasgo = k => RASGOS[k] || (k.startsWith("tipo:") ? v => (esND(v.carroceria) ? null : valor(v.carroceria) === k.slice(5) ? 1 : 0)
  : k.startsWith("comb:") ? v => (esND(v.combustible) ? null : familiaCombustible(v) === k.slice(5) ? 1 : 0)
  : k.startsWith("marca:") ? v => (v.marca === k.slice(6) ? 1 : 0) : () => null);
const IDEAS = [
  // --- Equipo que viene en las fichas ---
  ["Apple CarPlay", { r: ["carplay"] }, "carplay|car play|apple carplay|carplei|iphone|ifon|ios|apple|mi iphone|espejear el iphone|duplicar iphone"],
  ["Android Auto", { r: ["android_auto"] }, "android auto|android|androit|samsung|xiaomi|motorola|pixel|mi android|espejear el celular"],
  ["Conectar el celular", { r: ["carplay", "android_auto"] }, "conectar el celular|conectar mi celular|conectar el telefono|celular en la pantalla|telefono en la pantalla|espejear|espejeo|duplicar pantalla|waze|google maps|maps|gps|navegador|navegacion|mapas|spotify|musica del celular|mirror link|mirrorlink"],
  ["Cámara de reversa", { r: ["camara"] }, "camara|camaras|camara de reversa|camara trasera|camara 360|camara de 360|vista 360|vision 360|reversa|retroceso|camara para estacionar|sensor de reversa|sensores de reversa|sensores de estacionamiento|sensores traseros|sensor trasero|sensores|ver atras|ver para atras"],
  ["Frenado de emergencia", { r: ["frenado"] }, "frenado de emergencia|frenado automatico|freno automatico|frenos automaticos|frena solo|frene solo|que frene solo|aeb|prevencion de choque|precolision|pre colision|alerta de colision|evita choques|evite choques|anticolision|freno de emergencia|pre-collision|pre crash"],
  ["Alerta de punto ciego", { r: ["punto_ciego"] }, "punto ciego|puntos ciegos|monitor de punto ciego|alerta de punto ciego|alerta lateral|bsm|blis|blind spot|espejos con alerta|luz en el espejo|aviso en los espejos|trafico cruzado|alerta de trafico cruzado"],
  ["Crucero adaptativo", { r: ["crucero"] }, "crucero|crucero adaptativo|control crucero|control de crucero|cruise|cruise control|acc|piloto automatico|autopiloto|auto piloto|maneje solo|se maneje solo|que se maneje solo|semi autonomo|semiautonomo|autonomo|asistente de manejo|asistencia de manejo|mantenimiento de carril|centrado de carril|mantener carril|stop and go|stop & go|carretera sin cansarme|manejo asistido"],
  ["Quemacocos o techo solar", { r: ["quemacocos"] }, "quemacocos|quema cocos|quemacoco|kemacocos|techo solar|techo panoramico|panoramico|panoramica|sunroof|sun roof|moonroof|techo de cristal|techo de vidrio|toldo de vidrio|techo corredizo|techo abrible|ver las estrellas|ver el cielo"],
  ["Asientos de piel", { r: ["piel"] }, "piel|cuero|asientos de piel|vestiduras de piel|interiores de piel|piel sintetica|leather|leatherette|alcantara|gamuza|ecopiel|vinipiel|asientos de cuero"],
  ['Pantalla de 10" o más', { r: ["pantalla"] }, "pantalla grande|pantallota|pantallon|pantalla de 10|pantalla de 11|pantalla de 12|pantalla de 13|pantalla de 14|pantalla de 15|pantalla enorme|pantallas grandes|dos pantallas|doble pantalla|pantalla doble|tablero digital|cluster digital|pantalla tipo tablet|tablet|tableta|pantalla flotante|pantalla touch|pantalla tactil"],
  // --- Transmisión ---
  ["Transmisión manual", { r: ["manual"] }, "manual|estandar|standard|standar|clutch|cloch|clotch|cluch|cloutch|embrague|palanca de cambios|meter cambios|meter los cambios|meter velocidades|caja manual|transmision manual|stick|stick shift|tres pedales|3 pedales|pedal de clutch|de varilla|cambios a mano|punta tacon|punta-tacon|heel toe"],
  ["Transmisión automática", { r: ["automatico"] }, "automatico|automatica|automaticos|automaticas|sin clutch|sin cloch|sin embrague|cvt|ivt|ecvt|dct|dsg|doble embrague|tiptronic|steptronic|caja automatica|transmision automatica|dos pedales|2 pedales|para el trafico|no meter cambios"],
  ["Paletas de cambio", { r: ["automatico"], c: { forma: 0.5 } }, "paletas|paletas de cambio|levas|levas al volante|paddle shifters|paddles"],
  // --- Combustible ---
  ["Híbrido", { r: ["comb:Híbrido", "comb:Híbrido conectable"], c: { consumo: 1 } }, "hibrido|hibrida|hibridos|hibridas|hev|hybrid|hybrido|ibrido|e-power|epower|e power|mild hybrid|mhev|semi hibrido|semihibrido|microhibrido|e-boxer|eboxer"],
  ["Híbrido conectable", { r: ["comb:Híbrido conectable"] }, "conectable|enchufable|plug in|plug-in|plugin|phev|hibrido conectable|hibrido enchufable|recargable|que se conecte|que se enchufe"],
  ["Eléctrico", { r: ["comb:Eléctrico"] }, "electrico|electrica|electricos|electricas|elctrico|eletrico|ev|bev|100% electrico|cien por ciento electrico|cero emisiones|sin gasolina|nada de gasolina|bateria|baterias|enchufar|cargador|cargarlo en casa|cargar en casa|carga rapida|autonomia|kilometros de autonomia|wallbox"],
  ["Diésel", { r: ["comb:Diésel"] }, "diesel|disel|disiel|diésel|dissel|gasoil|gasoleo|tdi|crdi|turbodiesel|turbo diesel|petrolero"],
  ["Gasolina", { r: ["comb:Gasolina"] }, "motor de gasolina|a gasolina|de gasolina|gasolinero|naftero|nafta|solo gasolina|gasolina normal|magna|premium de gasolina"],
  // --- Tracción y caminos ---
  ["Tracción integral o 4x4", { r: ["integral"], c: { todoterreno: 1 } }, "4x4|4 x 4|4×4|awd|4wd|traccion integral|traccion total|doble traccion|traccion en las 4|traccion en las cuatro|cuatro ruedas|4 ruedas motrices|4matic|quattro|xdrive|4motion|all4|sh-awd|symmetrical awd|e-four|e-4orce|reductora|baja y alta|bloqueo de diferencial|diferencial bloqueable|lockers|4l|4h"],
  ["Caminos malos", { r: ["integral"], c: { alto: 1.5, todoterreno: 1.5 } }, "todoterreno|todo terreno|off road|offroad|off-road|of road|terraceria|terraseria|teraceria|brecha|brechas|camino de tierra|caminos de tierra|tierra|lodo|lodazal|zoquete|arena|arenal|dunas|duna|desierto|samalayuca|el pinacate|pinacate|nieve|hielo|rancho|ranchos|ejido|ejidos|parcela|sierra|monte|cerro|cerros|montana|montanas|piedras|piedra|rocas|rocoso|rocosa|overland|overlanding|vadear|cruzar rios|rio|arroyo|arroyos|campo|rural|camino rural|camino de rancho|baja 1000|la rumorosa|rumorosa|san felipe|puerto penasco|playa|playas|camping en la playa"],
  ["Tracción trasera", { r: ["trasera"] }, "traccion trasera|rwd|propulsion|propulsion trasera|traccion atras|empuje atras|empuja de atras|rear wheel drive|tracción trasera"],
  ["Tracción delantera", { r: ["delantera"] }, "traccion delantera|fwd|front wheel drive|jale de adelante"],
  ["Derrapar (drift)", { r: ["trasera", "manual"], c: { potencia: 1.5, forma: 1.5, peso_potencia: 1 } }, "drift|drifting|drifteo|driftear|driftar|driftero|derrape|derrapes|derrapar|derrapa|derrapando|derrapadas|trompos|trompo|tromposo|donas|donitas|dona|hacer donas|hacer trompos|burnout|burnouts|quemar llanta|quemar llantas|quemada de llanta|quemadas de llanta|humo de llanta|sobreviraje|sobrevirar|cruzarlo|cruzar el carro|de lado|ir de lado|tandem|touge|tokio drift|tokyo drift|freno de mano|jalar el freno de mano|jdm|initial d"],
  ["Que sea alto del piso", { c: { alto: 2 } }, "alto|alta|altura|despeje|despeje al piso|altura al piso|levantado|levantada|elevado|elevada|topes|tope|reductores|baches|bache|vados|vado|banquetas|banqueta|ver el camino|ver bien el camino|posicion alta|manejo alto|manejar alto|ir alto|subir y bajar facil|facil de subir|personas mayores|adultos mayores|rodillas|espalda|ver por encima|ver por arriba|no rozar|que no raspe|raspar|rozar abajo"],
  // --- Forma ---
  ["Sedán", { r: ["tipo:Sedán"] }, "sedan|sedanes|sedan clasico|carro normal|carro clasico|cajuela separada|tres volumenes|4 puertas con cajuela"],
  ["Hatchback", { r: ["tipo:Hatchback"] }, "hatchback|hatch|hatchbag|hachback|jachbac|hatchbak|5 puertas|cinco puertas|compacto de 5 puertas|liftback|wagon|guayin|guayín|station wagon|familiar tipo wagon|avant|touring|sportwagen|shooting brake"],
  ["SUV", { r: ["tipo:SUV"] }, "suv|suvs|camioneta|camionetas|camionetita|camionetota|camioneton|crossover|cross over|crossovers|camioneta mediana|camioneta chica|camioneta grande|todoterreno tipo camioneta|jeepeta|yipeta|sport utility"],
  ["Pickup", { r: ["tipo:Pickup"] }, "pickup|pick up|pick-up|picop|pikap|troca|trocas|troquita|trocona|troka|trokita|trokas|camioneta de batea|batea|caja de carga|redilas|doble cabina|cabina doble|cabina sencilla|cabina regular|chasis cabina|camioneta de trabajo|trokona|la troca"],
  ["Van", { r: ["tipo:Van"] }, "van|vans|vanes|minivan|minivans|mini van|combi|kombi|furgoneta|furgon|panel|panelita|microbus|micro|transporte de personal|transporte escolar|vagoneta|camioneta de pasajeros|camioneta familiar grande|camioneta de 15|de 12 pasajeros|de 15 pasajeros"],
  ["Coupé", { r: ["tipo:Coupé"] }, "coupe|cupe|cupé|coupé|dos puertas|2 puertas|de dos puertas|deportivo de dos puertas|fastback|gran coupe"],
  ["Convertible", { r: ["tipo:Convertible"] }, "convertible|convertibles|descapotable|descapotado|cabrio|cabriolet|roadster|sin techo|techo de lona|techo suave|capota|spider|spyder|targa|al aire libre|aire en la cara|sentir el aire|sentir el viento|quitar el techo|techo que se quite|soft top|hard top"],
  // --- Gente ---
  ["Tercera fila", { r: ["tercera"], c: { pasajeros: 1.5 } }, "tercera fila|3 filas|tres filas|tercer fila|7 pasajeros|7 lugares|7 asientos|siete pasajeros|siete lugares|siete asientos|8 pasajeros|8 lugares|ocho pasajeros|ocho lugares|9 pasajeros|nueve pasajeros|familia grande|familia numerosa|muchos hijos|3 hijos|tres hijos|4 hijos|cuatro hijos|5 hijos|cinco hijos|suegros|abuelos|abuela|abuelo|nietos|sobrinos|primos|carpool|equipo de futbol|mucha gente|muchas personas|toda la familia|la familia completa|la bola|la palomilla|todos mis amigos|mis cuates|los compas|la raza"],
  ["Niños chicos", { c: { seguridad: 1.5, espacio: 1, puertas: 1 } }, "hijos chicos|ninos chicos|ninas chicas|hijos pequenos|ninos pequenos|bebe|bebes|bebé|recien nacido|recien nacida|silla de bebe|sillas de bebe|silla para bebe|silla de auto|sillita|portabebe|porta bebe|autoasiento|isofix|latch|huevito|carriola y silla|mi hija|mi hijo|mis hijos|mis ninos|los ninos|los chamacos|chamacos|chamaquitos|plebes|plebitos|morros|morritos|chiquillos|escuela de los ninos|llevar a la escuela"],
  ["Que quepan varios", { c: { pasajeros: 1.5 } }, "pasajeros|personas|lugares|asientos|plazas|familia|familiar|amigos|amigas|compas|cuates|companeros|companeros de trabajo|mi esposa|mi esposo|mi pareja|mi novia|mi novio|mis papas|mi mama|mi papa|espacio atras|asientos de atras|asiento trasero|piernas atras|espacio para las piernas"],
  // --- Cajuela y carga ---
  ["Cajuela grande", { c: { espacio: 2 } }, "cajuela|cajuelas|cajuelon|cajuelota|cajuelita|cajuela grande|cajuela amplia|cajuela enorme|cajuela gigante|maletero|maletera|baul|trunk|espacio de carga|espacio|espacioso|espaciosa|amplio|amplia|amplitud|mucho espacio|harto espacio|carriola|carreola|carriolas|carreolas|stroller|maletas|maleta|equipaje|valija|valijas|velices|veliz|mochilas|despensa|mandado|el mandado|super|supermercado|costco|sams|walmart|compras|bolsas del super|hielera|hieleras|cooler|palos de golf|bolsa de golf|golf|bicicleta|bicicletas|bici|bicis|tabla de surf|surf|kayak|equipo de pesca|pesca|cañas de pescar|campismo|acampar|camping|casa de campana|tienda de campana|mascota|mascotas|perro|perros|perrito|perrota|gato|gatos|jaula|transportadora|mudanza|cajas|herramienta|herramientas|caja de herramientas|mercancia|mercaderia|producto|productos|muestras|catalogos|instrumentos|instrumento|bateria musical|guitarra|bajo electrico|teclado|bocinas grandes|equipo de sonido|silla de ruedas|andadera|tanque de oxigeno|cuna|corral|juguetes|panalera|pañalera|cargar cosas|carga|muebles|plantas|garrafones|garrafon|tambos|cartones|paquetes|paqueteria|envios|tianguis|puesto|venta|vender"],
  // --- Gasto ---
  ["Que gaste poco", { c: { consumo: 2 } }, "gaste poco|que gaste poco|gasta poco|gastar poco|poco consumo|bajo consumo|consumo|rendimiento|buen rendimiento|rendidor|rendidora|rendidores|rinda|rinde|rindan|que rinda|que rinda la gasolina|ahorrador|ahorradora|ahorrar|ahorro|ahorrar gasolina|ahorre gasolina|economico|economica|economicos|eficiente|eficiencia|km por litro|kilometros por litro|kml|km/l|km x litro|millas por galon|mpg|no gaste|que no gaste|que no gaste mucho|tanque dure|aguante el tanque|que dure el tanque|pocas visitas a la gasolinera|no ir a cada rato a la gasolinera|gasolina cara|uber|didi|indriver|in driver|plataformas|plataforma|taxi|taxista|repartir|reparto|repartidor|rappi|uber eats|didi food|chamba diaria|ir lejos|trayectos largos|vivo lejos|manejo mucho|muchos kilometros|commute|ir y venir"],
  ["Que no sea tragón", { c: { consumo: 2 }, inv: true }, "tragon|tragona|tragones|gaston|gastona|gastalon|gastador|gastadora|chupa gasolina|chupagasolina|bebe gasolina|bebe mucha gasolina|se toma la gasolina|consume mucho|gasta mucho|gaste mucho|gastelon"],
  ["Precio bajo", { c: { precio: 2 } }, "barato|barata|baratos|baratas|baratito|baratita|economico de precio|accesible|accesibles|precio bajo|buen precio|bajo precio|no caro|no tan caro|poco dinero|poca lana|poca feria|sin mucha lana|presupuesto|presupuesto ajustado|ajustado|ganga|oferta|ofertas|promocion|mensualidades bajas|mensualidad baja|pagos bajos|pagable|alcanzable|que me alcance|primer carro|primer auto|primer coche|estudiante|universitario|joven|recien graduado|lo mas barato|el mas barato|bueno bonito y barato|bbb"],
  ["Que no sea caro", { c: { precio: 2 }, inv: true }, "caro|cara|caros|caras|carisimo|carisima|costoso|costosa|muy caro|demasiado caro|salga caro"],
  // --- Manejo ---
  ["Potencia", { c: { potencia: 2 } }, "potencia|potente|potentes|poderoso|poderosa|poder|fuerza|fuerte|fuertes|caballos|caballaje|caballos de fuerza|hp|cv|bhp|torque|par motor|jalon|jale|jala|que jale|que jale bien|empuje|motorzote|motorsote|motor grande|motor potente|buen motor|v6|v8|v10|v12|6 cilindros|8 cilindros|seis cilindros|ocho cilindros|turbo|turbos|biturbo|twin turbo|turbocargado|supercargado|supercargador|supercharger|compresor|musculo|muscle|muscle car|bestia|brutal|bravo|bravisimo|nervioso|nerviosa|rugido|ruja|que ruja|ruido de motor|sonido de motor|escape|que suene|que suene bonito|tronido|tronidos|petardeo|rebasar|rebase|rebases|para rebasar|subir cuestas|subidas|cuesta|cuestas|pendientes|subir la rumorosa|remolque|remolcar|jalar remolque|jalar una lancha|arrastre|capacidad de arrastre|lancha|trailer|traila|cuatrimoto|razer|rzr|caballos de verdad"],
  ["Que no le falte fuerza", { c: { potencia: 2 }, inv: true }, "debil|sin fuerza|sin potencia|le falte fuerza|que le falte|aguado de motor|motor chico|tortuga de motor|se ahogue|se ahoga"],
  ["Que acelere rápido", { c: { aceleracion: 2, potencia: 1 } }, "rapido|rapida|rapidos|rapidas|rapidisimo|rapidisima|veloz|veloces|velocidad|acelere|acelera|aceleracion|arranque|arrancones|arrancon|arrancar rapido|cuarto de milla|1/4 de milla|0 a 100|cero a cien|0-100|0 a 60|cero a sesenta|pique|picudo|picuda|sale volando|salga rapido|salir rapido|salga disparado|adrenalina|emocion|emocionante|carreras|carrera|competencia|competir|pista|autodromo|track day|trackday|track|circuito|vueltas rapidas|launch control|launch|nitro|rapidez|que corra|que corra mucho|corredor|corrido"],
  ["Que no sea lento", { c: { aceleracion: 2 }, inv: true }, "lento|lenta|lentos|lentas|lentisimo|tortuga|tortuguita|aguado|aguada|aguadito|tardado|se tarda en acelerar|pesado de arranque"],
  ["Velocidad máxima", { c: { vmax: 2 } }, "velocidad maxima|velocidad final|velocidad tope|top speed|mas de 200|200 km|220 km|250 km|300 km|autobahn|a fondo|pisarle|pisarle a fondo|llegar a 200|que llegue a 200|vuele en carretera|que vuele"],
  ["Deportivo", { c: { forma: 1.5, potencia: 1 } }, "deportivo|deportiva|deportivos|deportivas|deporte|sport|sporty|sportivo|bajito|bajita|chaparrito|agresivo|agresiva|aerodinamico|aerodinamica|curvas|curvear|tomar curvas|curvas de montana|manejo divertido|divertido|divertida|divertidos|disfrutar manejar|disfrutar al manejar|gozar manejar|que se sienta|sensaciones|pegado al piso|agarre|buen agarre|estable en curvas|carretera de montana|puerto de montana|tramo|rally|rallie|gt|gti|type r|tipo r|amg|m sport|m power|rs|st|n line|gr|nismo|srt|trd|jcw|john cooper works|cupra|s line|spoiler|aleron|alerones|difusor|rines grandes deportivos|kit deportivo|look deportivo|se vea deportivo|tuning|tunear|modificar|tunearlo"],
  ["Ligero", { c: { ligereza: 1.5, peso_potencia: 1 } }, "ligero|ligera|ligeros|liviano|liviana|poco peso|que pese poco|ligerito|peso pluma"],
  ["Fácil de estacionar", { c: { compacto: 2 } }, "estacionar|estacionarse|estacionarlo|estacionamiento|estacionamientos|estacionar facil|facil de estacionar|cochera chica|cochera pequena|cochera angosta|garage chico|garaje chico|calles angostas|calle angosta|callejones|centro de la ciudad|centro|trafico|trafico pesado|tráfico|maniobrar|maniobrable|maniobrabilidad|agil|agilidad|chico|chica|chicos|chiquito|chiquita|chiquitito|pequeno|pequena|pequenos|compacto|compacta|compactos|corto|corta|cortito|cabe en todos lados|que quepa|que quepa en mi cochera|cajon chico|cajones chicos|lugar chico|vueltas cerradas|radio de giro|da vuelta en u|vuelta en u|urbano|urbana|citadino|citadina|ciudad|para la ciudad|minicar|mini carro|carrito"],
  ["Seguridad", { c: { seguridad: 2 } }, "seguro|segura|seguros|seguridad|muy seguro|bolsas de aire|bolsa de aire|airbag|airbags|bolsas|estrellas|5 estrellas|cinco estrellas|ncap|latin ncap|latinncap|iihs|euro ncap|crash test|prueba de choque|pruebas de choque|frenos|buenos frenos|abs|control de estabilidad|control de traccion|esp|esc|asistencias|asistentes|adas|alertas|sensores de seguridad|que me cuide|que me proteja|proteja|proteccion|resistente|solido|solida|robusto|robusta|fuerte en choques|accidente|accidentes|choque|choques|familia segura|carro seguro|lo mas seguro|anclajes"],
  ["Tecnología y equipo", { c: { equipo: 2 } }, "tecnologia|tecnologico|tecnologica|equipado|equipada|equipadito|equipamiento|full equipo|full|todo incluido|bien equipado|que traiga de todo|lujo|lujoso|lujosa|lujos|premium|elegante|fino|fina|exclusivo|exclusiva|de lujo|bluetooth|usb|usb-c|cargador inalambrico|carga inalambrica|wifi|wi-fi|hotspot|bocinas|sonido|buen sonido|audio|estereo|bose|harman kardon|harman|jbl|bang olufsen|burmester|meridian|krell|clima|aire acondicionado|clima automatico|clima dual|clima bizona|bizona|tri zona|asientos calefactables|calefaccion|asientos con calefaccion|asientos ventilados|ventilados|asientos electricos|asientos con memoria|memoria|volante calefactable|llave inteligente|sin llave|keyless|push start|boton de encendido|encendido por boton|arranque remoto|encendido remoto|app|aplicacion|aplicacion del carro|cajuela electrica|puerta electrica|portón electrico|luces led|faros led|full led|matrix led|head up|head-up|hud|luz ambiental|iluminacion ambiental|luces de ambiente|polarizado|cristales polarizados|cargadores|enchufes|toma de corriente|refrigerador|hielera integrada|asientos masaje|masaje"],
  // --- Lo que no viene en las fichas ---
  ["Comodidad", { nm: true }, "comodo|comoda|comodos|comodidad|confort|confortable|suave|suspension suave|que no brinque|que no rebote|silencioso|silenciosa|silencio|que no se escuche|que no se oiga el motor|aislado|que no truene|que no rechine|viajes largos comodos|asientos comodos|no cansarse|descansado"],
  ["Confiabilidad", { nm: true }, "confiable|confiables|confiabilidad|que no falle|que no se descomponga|no se descomponga|durable|duradero|duradera|dure mucho|que dure|aguantador|aguantadora|resistente al uso|indestructible|todo terreno de confianza|calidad|buena calidad|bien hecho|bien construido|fiabilidad|fiable"],
  ["Mantenimiento y refacciones", { nm: true }, "mantenimiento|mantenimiento barato|servicio|servicios|servicio barato|refacciones|refaccion|piezas|partes|taller|talleres|agencia cerca|garantia|garantía|años de garantia|seguro barato|seguro de auto|tenencia|placas|verificacion"],
  ["Reventa", { nm: true }, "reventa|valor de reventa|que no se devalue|devaluacion|se devalua|venderlo despues|precio de reventa|que conserve su valor"],
  ["Color", { nm: true }, "color|colores|rojo|roja|blanco|blanca|negro|negra|gris|plata|plateado|azul|azul marino|verde|amarillo|amarilla|naranja|anaranjado|cafe|marron|dorado|dorada|morado|morada|vino|guinda|arena|beige|perla|mate|tornasol|metalico|bicolor|dos tonos|techo negro"],
  ["Cómo se ve", { nm: true }, "bonito|bonita|bonitos|bonitas|guapo|guapa|bello|bella|hermoso|hermosa|feo|fea|diseno|diseño|estilo|elegancia|que se vea bien|que se vea moderno|moderno|moderna|clasico|retro|vintage|llamativo|llamativa|discreto|discreta|presencia|imponente|que impresione|facha|fachoso|fachosa|bien chulo|chulo|chula|padre|perron|perrona|chido|chida"],
];
// Marcas: el nombre y como se le dice.
const APODOS_MARCA = { "Toyota": "toyota|toyo|yota|tollota", "Chevrolet": "chevrolet|chevy|chevi|chebrolet|chevrolé|chevro", "Ford": "ford|fordcito", "Nissan": "nissan|nisan|nissán|datsun",
  "Kia": "kia|quia", "Mazda": "mazda|masda", "Lexus": "lexus|lexo", "Mini": "mini cooper|minicooper|mini", "Honda": "honda|jonda", "BMW": "bmw|beemer|bimmer|be eme|bm", "Audi": "audi|audis",
  "Volkswagen": "volkswagen|volkswaguen|volks|vw|vocho|bocho|wolkswagen", "Jeep": "jeep|yip|jip|jeeps", "Cupra": "cupra", "SEAT": "seat", "MG": "mg|eme ge", "Chirey": "chirey|chery|tiggo", "Geely": "geely|yili", "GWM": "gwm|haval|great wall|tank", "Mitsubishi": "mitsubishi|mitsu|mitsubichi", "Peugeot": "peugeot|peugeout|peyo", "Infiniti": "infiniti|infinity", "Acura": "acura",
  "Hyundai": "hyundai|hiundai|hyunday|jiundai|hundai", "Volvo": "volvo|bolvo", "GMC": "gmc|g m c|yukon|sierra gmc", "Lincoln": "lincoln|linkon|lincon", "Cadillac": "cadillac|cadilac|cadi|caddy",
  "BYD": "byd|bi wai di|biwaidi", "Subaru": "subaru|suba", "Land Rover": "land rover|landrover|range rover|rangerover|range|defender|discovery" };
for (const [m, w] of Object.entries(APODOS_MARCA)) IDEAS.push([m, { r: ["marca:" + m] }, w]);
// Palabras que suben o bajan la fuerza de la idea que sigue: «muy rápido», «un poco grande».
const MAS_FUERTE = /\b(muy|super|súper|bien|bastante|demasiado|mucho|mucha|harto|harta|mega|ultra|re|extremadamente|sumamente|lo mas|bien mucho|todo lo posible|lo mejor|lo maximo|enorme|enormes|gigante|gigantes|grandote|grandota|grandotes|gran|grande|grandes|amplisimo|amplisima|brutal|bestial|demasiada|bastantito)\b/;
const MAS_SUAVE = /\b(algo de|algo mas|un poco|poquito|medio|mas o menos|ligeramente|no tanto|no muy|un tanto|regular|normalito|tantito)\b/;
const NIEGA = /\b(no|sin|nada de|nunca|evitar|evita|odio|ni|tampoco|menos)\b/;
const IGNORA = /\b(no me importa|me da igual|no importa|da igual|no es importante|no me interesa)\b/;
const RUIDO = /\b(no estoy segur[oa]|no se|no se bien|ni idea|lo que sea)\b/g;
// Índice: cada palabra o frase (sin acentos) → ideas. Las frases se buscan primero (la más larga gana).
let INDICE_P = null;
const indicePalabras = () => INDICE_P || (INDICE_P = (() => {
  const frases = new Map(), palabras = new Map();
  IDEAS.forEach((idea, k) => {
    for (const w0 of idea[2].split("|")) {
      const w = sinAcentos(w0).replace(/[^a-z0-9%/×+ -]/g, "").trim();
      if (!w) continue;
      const m = w.includes(" ") ? frases : palabras;
      if (!m.has(w)) m.set(w, new Set());
      m.get(w).add(k);
    }
  });
  return { frases: [...frases.entries()].sort((a, b) => b[0].length - a[0].length), palabras, total: frases.size + palabras.size };
})());
function buscarPalabra(t) {
  const P = indicePalabras().palabras;
  if (P.has(t)) return P.get(t);
  // Plurales, femenino y diminutivos: «cajuelas», «rapida», «troquita» ya están; aquí se quitan terminaciones.
  for (const c of [t.replace(/es$/, ""), t.replace(/s$/, ""), t.replace(/a$/, "o"), t.replace(/(it|cit)[oa]s?$/, "o"), t.replace(/(ot|on)[ae]?s?$/, "a")])
    if (c !== t && P.has(c)) return P.get(c);
  // Faltas de ortografía: una letra de diferencia en palabras de 6 o más letras.
  if (t.length >= 6) for (const [w, ks] of P) if (w.length >= 6 && Math.abs(w.length - t.length) <= 1 && distancia(t, w) <= 1) return ks;
  return null;
}
const CACHE_DETALLE = new Map();
// Lee lo que escribiste. Devuelve [{ clave, nombre, quiere, leer, crit, fuerza, nm }].
function leerDetalle(texto) {
  const llave = String(texto || "");
  if (CACHE_DETALLE.has(llave)) return CACHE_DETALLE.get(llave);
  const out = [];
  let t = " " + sinAcentos(llave).replace(RUIDO, " ").replace(/[^a-z0-9%/×+\n,.;:!?¿¡ -]/g, " ") + " ";
  for (const frase of t.split(/[,.;:!?¿¡\n]|\s(?:y|e|pero|aunque|ademas|tambien|o sea|osea|mas sin embargo|sin embargo|o)\s/)) {
    let f = " " + frase.replace(/\s+/g, " ").trim() + " ";
    if (f.trim().length < 2) continue;
    if (IGNORA.test(f)) continue;
    const fuerza = MAS_FUERTE.test(f) ? 1.5 : MAS_SUAVE.test(f) ? 0.6 : 1;
    // Dónde está el «no»: solo niega lo que viene después («pickup que no sea diésel»).
    const mNo = f.match(NIEGA), posNo = mNo ? mNo.index : Infinity;
    const hallados = [];
    for (const [w, set] of indicePalabras().frases) {
      const at = f.indexOf(" " + w + " ");
      if (at >= 0) { set.forEach(k => hallados.push([k, at])); f = f.slice(0, at) + " " + "·".repeat(w.length) + " " + f.slice(at + w.length + 2); }
    }
    let pos = 0;
    for (const tok of f.split(" ")) {
      if (tok.length >= 2 && !tok.startsWith("·")) { const s = buscarPalabra(tok); if (s) s.forEach(k => hallados.push([k, pos])); }
      pos += tok.length + 1;
    }
    for (const [k, at] of hallados) {
      const [nombre, ef] = IDEAS[k];
      if (out.some(x => x.clave === k)) continue;
      // El «no» alcanza a lo que le sigue de cerca: «que no sea diésel para ir al rancho» niega el diésel, no el rancho.
      const niega = at > posNo && at - posNo <= 22;
      // Lo que pides: «que no sea tragón» = que gaste poco; «sin quemacocos» = que no tenga.
      const quiere = ef.inv ? niega : !niega;
      if (ef.inv && !quiere) continue; // «quiero que sea tragón»: no tiene sentido, se ignora
      out.push({ clave: k, nombre, quiere, fuerza, nm: !!ef.nm, crit: ef.c || null,
        leer: ef.r ? (v => { const xs = ef.r.map(r => rasgo(r)(v)); return xs.includes(1) ? 1 : xs.every(x => x == null) ? null : 0; }) : null });
    }
  }
  CACHE_DETALLE.set(llave, out);
  if (CACHE_DETALLE.size > 50) CACHE_DETALLE.delete(CACHE_DETALLE.keys().next().value);
  return out;
}

// Opciones que salen de los datos (tipos, combustibles, marcas, años), con cuántas versiones hay.
function opcionesDeDatos(id, vs) {
  const cuenta = (fn, orden) => {
    const c = {};
    for (const v of vs) { const k = fn(v); if (k != null) c[k] = (c[k] || 0) + 1; }
    const claves = orden ? [...new Set([...orden, ...Object.keys(c)])] : Object.keys(c).sort();
    return claves.map(k => [k, k, c[k] || 0]);
  };
  if (id === "tipo") return cuenta(v => valor(v.carroceria), ORDEN_TIPOS).map(([k, t, c]) => [k, t, c, DESC_TIPO[k] || ""]);
  if (id === "combustible") return cuenta(familiaCombustible, ["Gasolina", "Híbrido", "Híbrido conectable", "Eléctrico", "Diésel"]).map(([k, t, c]) => [k, t, c, DESC_COMBUSTIBLE[k] || ""]);
  if (id === "marca") return cuenta(v => v.marca);
  return null;
}

// ---------- 7. ¿Cumple lo que pediste? ----------
// Devuelve { estado: "si" | "duda" | "no", razones: [...] }.
// "duda" = no falla en nada, pero la marca no publica algo que preguntaste.
// Una respuesta de una pregunta que ya no sale (por ejemplo, «qué vas a mover» después de quitar «trabajo») ya no cuenta.
function soloVisibles(r) {
  const out = { ...r };
  for (const q of PREGUNTAS) if (q.mostrarSi && !q.mostrarSi(r)) delete out[q.id];
  return out;
}
function cumple(v, r) {
  r = soloVisibles(r);
  if (enPausa(v)) return { estado: "no", razones: ["Ya no se vende en agencia."] };
  const no = [], duda = [];
  const revisa = (ok, sinDato, textoNo, textoDuda) => { if (sinDato) duda.push(textoDuda); else if (!ok) no.push(textoNo); };
  const p = num(v.precio_lista_mxn);
  // Sin precio propio, pero lo más barato que se conoce de ese modelo ya rebasa el presupuesto: no se sugiere como «por confirmar».
  const min = num(v.precio_minimo_mxn);
  if (r.presupuesto && p == null && min > r.presupuesto) no.push(`No publica su precio, pero lo más barato de ese modelo cuesta ${pesos(min)}, más que tu presupuesto.`);
  else if (r.presupuesto) revisa(p <= r.presupuesto, p == null, `Cuesta ${p != null ? pesos(p) : ""}, más que tu presupuesto.`, "La marca no publica el precio.");
  const exige = id => r[id]?.length && !r.flex?.[id];
  if (exige("tipo")) revisa(r.tipo.includes(valor(v.carroceria)), esND(v.carroceria), `Es ${valor(v.carroceria)}.`, "La marca no dice el tipo de carrocería.");
  if (exige("combustible")) revisa(r.combustible.includes(familiaCombustible(v)), esND(v.combustible), `Usa ${familiaCombustible(v)?.toLowerCase()}.`, "La marca no dice el combustible.");
  if (r.marca?.length && !r.marca.includes(v.marca)) no.push(`Es ${v.marca}.`);
  if (r.cargador === "no" && familiaCombustible(v) === "Eléctrico") no.push("Es eléctrico y no tienes dónde cargarlo.");
  // Sedanes, hatchbacks y SUVs sin el dato de pasajeros no se quedan fuera si pides 5 o menos: pasan con aviso.
  const avisos = [];
  if (r.pasajeros && num(v.pasajeros) == null && Number(r.pasajeros) <= 5 && ["Sedán", "Hatchback", "SUV"].includes(valor(v.carroceria)))
    avisos.push("La marca no publica para cuántas personas es.");
  // Para 6 o más, un sedán, hatchback, coupé, convertible o pickup sin el dato no puede: no se queda como «por confirmar».
  else if (r.pasajeros && Number(r.pasajeros) >= 6 && num(v.pasajeros) == null && !["SUV", "Van"].includes(valor(v.carroceria)))
    no.push(`Es ${valor(v.carroceria) || "un carro"} y no dice que lleve ${r.pasajeros === "8" ? "8 o más" : "6 o 7"} personas.`);
  else if (r.pasajeros && Number(r.pasajeros) > 2) revisa(num(v.pasajeros) >= Number(r.pasajeros), num(v.pasajeros) == null, `Es para ${num(v.pasajeros)} personas.`, "La marca no publica para cuántas personas es.");
  // Tu vida decide qué formas de carro te sirven, si no escogiste tú la forma.
  if (!exige("tipo")) for (const [formas, motivo] of formasQueSirven(r)) if (!(motivo.includes("deportivo") && (r.tipo || []).includes(valor(v.carroceria))))
    revisa(formas.includes(valor(v.carroceria)), esND(v.carroceria), `Es ${valor(v.carroceria)}: ${motivo}`, "La marca no dice el tipo de carrocería.");
  // Para pista se pide un mínimo de fuerza, más alto si es SUV. Si marcaste SUV (aunque sea como preferencia), cuenta como los demás.
  if (enPista(r)) { const suv = valor(v.carroceria) === "SUV" && !(r.tipo || []).includes("SUV"), min = suv ? HP_SUV_PISTA : HP_PISTA;
    revisa(num(v.potencia_hp) >= min, num(v.potencia_hp) == null, `Tiene ${num(v.potencia_hp)} hp: para pista pedimos al menos ${min}${suv ? " si es SUV" : ""}.`, "La marca no publica la potencia."); }
  if ((r.caminos || []).includes("4x4")) revisa(familiaTraccion(v) === "Integral", !familiaTraccion(v), "No tiene tracción integral ni 4x4, y para brechas difíciles la ocupas.", "La marca no dice la tracción.");
  if (exige("transmision")) revisa(r.transmision.includes(familiaTransmision(v)), esND(v.transmision), `Es ${familiaTransmision(v)?.toLowerCase()}.`, "La marca no dice la transmisión.");
  if (exige("traccion")) revisa(r.traccion.includes(familiaTraccion(v)), !familiaTraccion(v), `Tracción ${familiaTraccion(v)?.toLowerCase()}.`, "La marca no dice la tracción.");
  for (const d of r.deportivo || []) {
    if (d === "hp300") revisa(num(v.potencia_hp) > 300, num(v.potencia_hp) == null, `Tiene ${num(v.potencia_hp)} hp.`, "La marca no publica la potencia.");
    if (d === "acel5") revisa(num(v.aceleracion_0_100_s) < 5, num(v.aceleracion_0_100_s) == null, `Hace 0 a 100 en ${segundos(num(v.aceleracion_0_100_s) || 0)} s.`, "La marca no publica el 0 a 100.");
    if (d === "ligero") revisa(num(v.peso_kg) < 1400, num(v.peso_kg) == null, `Pesa ${miles(num(v.peso_kg) || 0)} kg.`, "La marca no publica el peso.");
    if (d === "manual") revisa(esManual(v), esND(v.transmision), "No es manual.", "La marca no dice la transmisión.");
    if (d === "trasera") revisa(familiaTraccion(v) === "Trasera", !familiaTraccion(v), "No es de tracción trasera.", "La marca no dice la tracción.");
  }
  if (no.length) return { estado: "no", razones: no, avisos };
  if (duda.length) return { estado: "duda", razones: duda, avisos };
  return { estado: "si", razones: [], avisos };
}

const enPista = r => (r.uso || []).includes("pista"), esDeportivo = r => enPista(r) || r.manejo === "deportivo";
const HP_PISTA = 150, HP_SUV_PISTA = 300;
// [formas que sirven, por qué]. Un carro tiene que cumplir con todas.
function formasQueSirven(r) {
  const out = [], caminos = r.caminos || [], carga = r.carga || [];
  if (caminos.includes("terraceria") || caminos.includes("4x4")) out.push([["SUV", "Pickup"], "para terracería seguido o brechas solo sirven SUVs y pickups."]);
  if (carga.includes("pesada") && carga.includes("volumen")) out.push([["Pickup", "Van"], "para carga pesada y paquetería sirven pickups y vans."]);
  else if (carga.includes("pesada")) out.push([["Pickup"], "para carga pesada ocupas una pickup."]);
  else if (carga.includes("volumen")) out.push([["Van", "Pickup"], "para mucha mercancía ocupas una van o una pickup."]);
  if (pideAtras(r) && ATRAS_ADULTOS.includes(r.atras)) out.push([["Sedán", "Hatchback", "SUV", "Pickup", "Van"], r.atras === "silla" ? "con 2 puertas es muy difícil subir a niños con silla." : "atrás no caben bien los adultos."]);
  // Para pista o manejo deportivo no sirven vans ni pickups; una SUV solo entra a pista si tiene fuerza de verdad (ver cumple).
  if (esDeportivo(r) && !carga.includes("pesada") && !carga.includes("volumen")) out.push([["Sedán", "Hatchback", "Coupé", "Convertible", "SUV"], "no es para manejo deportivo."]);
  if ((r.uso || []).includes("plataformas")) out.push([["Sedán", "Hatchback", "SUV", "Van"], "para plataformas lo normal es un carro de 4 puertas con cajuela cerrada."]);
  return out;
}

// ---------- 8. Puntaje para ordenar el top ----------
// Cada criterio compara al carro contra los demás que cumplen: 100 = el mejor, 0 = el peor.
// Si la marca no publica el dato, ese criterio cuenta como término medio y se avisa.
const contar = (v, campos) => {
  const ds = campos.map(c => v[c]);
  return ds.every(esND) ? null : ds.filter(tiene).length;
};
// ---------- Seguridad: ayudas, bolsas de aire y Latin NCAP ----------
// Bolsas de aire: lo que la marca publica. Si dice cuántas, se usa el número; si solo dice de qué tipo,
// se cuentan los tipos (frontales, laterales, de cortina...). Va de 0 a 1.
function puntosBolsas(v) {
  if (esND(v.bolsas_aire)) return null;
  const t = sinAcentos(valor(v.bolsas_aire)), n = Number((t.match(/^\s*(\d+)/) || [])[1]);
  if (n) return Math.min(1, n / 9);
  let p = 0;
  if (/frontal/.test(t)) p += 1; else if (/conductor/.test(t)) p += 0.5;
  if (/lateral/.test(t)) p += 1;
  if (/cortina|cabeza/.test(t)) p += 1;
  if (/rodilla/.test(t)) p += 0.5;
  if (/central|cojin/.test(t)) p += 0.5;
  if (/trasera|2a fila|segunda fila|tres filas/.test(t)) p += 0.5;
  return p ? Math.min(1, p / 4.5) : null;
}
// Latin NCAP: estrellas de 0 a 5. «Sin evaluar» no es mala calificación: no cuenta ni a favor ni en contra.
const estrellasNcap = v => { const m = String(valor(v.latin_ncap) ?? "").match(/(\d)\s*estrella/i); return m ? Number(m[1]) : null; };
// «2 estrellas, 2025, hecho en Tailandia y Brasil…»: resultado de un carro parecido, que no se confirma que sea el de México. Se enseña, no puntúa.
const ncapParecido = v => (esND(v.latin_ncap_parecido) ? "" : `Se probó una versión parecida: ${valor(v.latin_ncap_parecido)}`);
const ncapTexto = v => (estrellasNcap(v) == null && ncapParecido(v) ? `Latin NCAP: ${minusc(ncapParecido(v))}` : estrellasNcap(v) != null ? `Latin NCAP: ${estrellasNcap(v)} de 5 estrellas` : /sin evaluar/i.test(valor(v.latin_ncap) ?? "") ? "Latin NCAP: sin evaluar" : "Latin NCAP: N/D");
// Cuántas bolsas trae hoy: el número que da la marca («6 (frontales…)») o la suma de «Frontales (2), laterales (2)».
function numBolsas(v) {
  const t = String(valor(v.bolsas_aire) ?? ""), n = Number((t.match(/^\s*(\d+)/) || [])[1]);
  if (n) return n;
  const s = [...t.matchAll(/\((\d)\)/g)].reduce((x, m) => x + Number(m[1]), 0);
  return s || null;
}
// La prueba de un carro parecido, por partes: estrellas, año y bolsas de aire del que chocaron.
function pruebaParecida(v) {
  const t = String(valor(v.latin_ncap_parecido) ?? ""), e = t.match(/^(\d) estrella/), b = t.match(/(\d+) bolsas/), a = t.match(/\b(20\d\d)\b/);
  return e ? { estrellas: Number(e[1]), anio: a ? Number(a[1]) : null, bolsas: b ? Number(b[1]) : null, anterior: /generaci[oó]n anterior/i.test(t) } : null;
}
// Mala calificación que sí le toca: prueba de 2020 o después, de 0 a 2 estrellas, misma generación y con las mismas bolsas que trae hoy (o una menos). Resta puntos.
function pruebaMala(v) {
  const p = pruebaParecida(v), hoy = numBolsas(v);
  return estrellasNcap(v) == null && p && p.estrellas <= 2 && p.anio >= 2020 && !p.anterior && p.bolsas && hoy && p.bolsas >= hoy - 1 ? p : null;
}
const conEstrellas = n => `${n} ${n === 1 ? "estrella" : "estrellas"}`;
const pocasBolsas = v => numBolsas(v) != null && numBolsas(v) <= 2;
// Lo que hay que saber de la seguridad antes de decidir. Sale en la tarjeta. { malo: resta puntos, texto }
function avisoSeguridad(v) {
  const p = pruebaParecida(v), hoy = numBolsas(v), mia = estrellasNcap(v);
  if (mia != null && mia <= 2) return { malo: true, texto: `Sacó ${conEstrellas(mia)} de 5 en Latin NCAP.` };
  if (pruebaMala(v)) return { malo: true, texto: `Uno casi igual sacó ${conEstrellas(p.estrellas)} de 5 en Latin NCAP en ${p.anio}, con ${p.bolsas} bolsas de aire${hoy === p.bolsas ? ", las mismas que trae este" : `; este trae ${hoy}`}. Por eso baja en seguridad.` };
  if (pocasBolsas(v)) return { malo: true, texto: `Solo trae ${hoy} bolsas de aire.` };
  if (mia == null && p && p.estrellas <= 2) return { malo: false, texto: `${p.anterior ? "Generación anterior" : `El que chocó Latin NCAP${p.anio ? ` en ${p.anio}` : ""}`}, ${p.bolsas ? `${p.bolsas} bolsas de aire` : "otro equipo"}: ${conEstrellas(p.estrellas)}. El de hoy trae ${hoy ?? "más"}, así que no le resta puntos.` };
  return null;
}
const pideSeguridad = r => (r.prioridad || []).includes("seguridad") || (r.uso || []).includes("familia");
const AYUDAS = ["frenado_emergencia", "camara", "punto_ciego", "crucero_adaptativo"];
// Ayudas 40%, bolsas 30%, Latin NCAP 30%. Si la marca no publica las bolsas, cuentan a la mitad
// (para que no gane un carro por no publicarlas). Si Latin NCAP no lo ha probado, no cuenta ni a favor ni en contra,
// salvo que uno casi igual (mismas bolsas, prueba de 2020 o después) haya sacado de 0 a 2 estrellas: eso sí le resta.
function puntosSeguridad(v) {
  const a = contar(v, AYUDAS), b = puntosBolsas(v);
  const e = estrellasNcap(v) ?? pruebaMala(v)?.estrellas ?? null;
  if (a == null && b == null && e == null) return null;
  const partes = [[a == null ? 0.5 : a / 4, 0.4], [b == null ? 0.5 : b, 0.3], [e == null ? null : e / 5, 0.3]].filter(([x]) => x != null);
  // De 0 a 2 estrellas además quita parte de lo sumado (50%, 40% o 30%): traer una bolsa más no tapa un choque mal calificado.
  const castigo = e != null && e <= 2 ? 0.5 + e / 10 : 1;
  return castigo * partes.reduce((s, [x, w]) => s + x * w, 0) / partes.reduce((s, [, w]) => s + w, 0);
}
function textoSeguridad(v) {
  const a = contar(v, AYUDAS), n = Number((String(valor(v.bolsas_aire) ?? "").match(/^\s*(\d+)/) || [])[1]);
  return [a == null ? "ayudas N/D" : `${a} de 4 ayudas de manejo`, esND(v.bolsas_aire) ? "bolsas de aire N/D" : n ? `${n} bolsas de aire` : `bolsas: ${minusc(valor(v.bolsas_aire))}`, ncapTexto(v)].join(" · ");
}
// No baja la primera letra de una sigla: «CVT» se queda «CVT».
const minusc = s => { s = String(s); return s.length > 1 && /[A-ZÁÉÍÓÚÑ]/.test(s[1]) ? s : s.charAt(0).toLowerCase() + s.slice(1); };
// ---------- Cajuela: solo se compara lo que se midió igual ----------
// «Volumen máximo» trae los asientos abatidos o cuenta hasta el techo: no sirve para comparar con las demás.
// Un carro de 3 filas tiene dos cajuelas: con los 7 en uso (chica) y con la 3ª fila abatida (grande). Son dos datos aparte.
const DOS_FILAS = ["Detrás de la 2ª fila", "VDA", "SAE"], TRES_FILAS = "Detrás de la 3ª fila", ZONA_VAN = "Zona de carga de una van";
const cajuela3 = v => num(v.cajuela_3a_l) ?? (valor(v.cajuela_metodo) === TRES_FILAS ? num(v.cajuela_l) : null);
const cajuela2 = v => num(v.cajuela_2a_l) ?? (DOS_FILAS.includes(valor(v.cajuela_metodo)) ? num(v.cajuela_l) : null);
const metodo2 = v => (num(v.cajuela_2a_l) != null ? DOS_FILAS[0] : valor(v.cajuela_metodo));
const llevaTresFilas = r => Number(r?.pasajeros) >= 6;
// La cajuela que te toca según cuántos van: con 6 o más, la que queda detrás de la 3ª fila; con 5 o menos, la de detrás de la 2ª.
// Sin saber cómo la midieron, es un dato que falta. { litros, metodo } o null.
function cajuelaPara(v, r) {
  if (llevaTresFilas(r)) return cajuela3(v) == null ? null : { litros: cajuela3(v), metodo: TRES_FILAS };
  if (cajuela2(v) != null) return { litros: cajuela2(v), metodo: metodo2(v) };
  if ((r?.carga || []).includes("volumen") && valor(v.cajuela_metodo) === ZONA_VAN) return { litros: num(v.cajuela_l), metodo: ZONA_VAN };
  return null;
}
const cajuelaUtil = (v, r) => cajuelaPara(v, r)?.litros ?? null;
const mismaCajuela = vs => { const m = vs.map(v => valor(v.cajuela_metodo)); return m.every(Boolean) && new Set(m).size === 1; };
// ---------- Pickups: para el trabajo o ligeras ----------
// Las ligeras están hechas sobre la base de un auto. Es una clasificación de esta guía, no de las marcas.
const PICKUPS_LIGERAS = new Set(["Oroch", "Montana", "700", "Ram 700", "Saveiro", "Maverick"]);
const esLigera = v => valor(v.carroceria) === "Pickup" && PICKUPS_LIGERAS.has(v.modelo);
const esChasis = v => valor(v.carroceria) === "Pickup" && /chasis/i.test(`${v.modelo} ${v.version || ""}`);
const pideCarga = r => (r.carga || []).includes("pesada");
// Con carga pesada, primero manda cuánto aguanta: van de más a menos carga útil.
// Luego los chasis (hay que ponerles caja), luego las de trabajo sin el dato y al final las ligeras sin el dato.
function ordenCarga(v) {
  const kg = num(v.carga_util_kg);
  return kg == null ? (esLigera(v) ? 30000 : 20000) : (esChasis(v) ? 10000 : 0) + 9000 - kg;
}
// Qué va antes de los puntos: con seguridad o familia, los de 2 bolsas de aire se van al final; con carga pesada, la carga útil.
// En pista, las SUV van debajo de coupés, convertibles, sedanes y hatchbacks, salvo que tú hayas marcado SUV.
const suvEnPista = (v, r) => enPista(r) && valor(v.carroceria) === "SUV" && !(r.tipo || []).includes("SUV");
const escalon = (v, r) => (pideSeguridad(r) && pocasBolsas(v) ? 1e6 : 0) + (suvEnPista(v, r) ? 1e5 : 0) + (pideCarga(r) ? ordenCarga(v) : 0);
// Lo que conviene saber antes de elegirlo: sale en la tarjeta, con otro color si le resta.
function alertas(v, r) {
  const out = [], s = avisoSeguridad(v);
  if (s && (s.malo || pideSeguridad(r))) out.push({ ...s, texto: s.texto + (pideSeguridad(r) && pocasBolsas(v) ? " Lo mandamos al final porque te importa la seguridad o llevas a la familia." : "") });
  if (pideCarga(r)) {
    if (esLigera(v)) out.push({ malo: false, texto: `Pickup ligera, hecha sobre la base de un auto${num(v.carga_util_kg) ? `: carga ${miles(num(v.carga_util_kg))} kg` : ""}.` });
    if (esChasis(v)) out.push({ malo: false, texto: "Es chasis, sin caja: la caja se compra aparte y su peso se resta de la carga útil." });
    if (num(v.carga_util_kg) == null) out.push({ malo: false, texto: "No encontramos su carga útil; pídela en la agencia." });
  }
  return out;
}
// ---------- Cuánto cuesta moverlo (pesos por km) ----------
// Sirve para poner en la misma lista a uno de gasolina y a uno eléctrico. Precios promedio nacionales; se cambian aquí.
const ENERGIA = { fecha: "2026-12-18", gasolina: 23.7, diesel: 26.98, kwh: 6.5,
  nota: "gasolina regular a $23.70 y diésel a $26.98 el litro (promedios de Profeco, dic 2026) y luz a $6.50 el kWh, lo que cuesta en casa con la tarifa cara de CFE (DAC, de 6 a 7 pesos)" };
// Al cargar en casa se pierde luz entre el enchufe y la batería. ADAC midió de 5% a 7% con cargador de pared y de 13% a 24% con un contacto normal;
// usamos 10%. Solo se suma cuando el consumo es un cálculo nuestro (batería entre autonomía): el que publican las marcas ya la incluye.
const PERDIDA_CARGA = 0.10;
const calculado = (bat, km) => (bat && km ? Math.round(bat / km * (1 + PERDIDA_CARGA) * 1000) / 10 : null);
// kWh cada 100 km: el que publica la marca o, si no lo da, su batería entre su autonomía más lo que se pierde al cargar.
const kwh100 = v => num(v.consumo_kwh_100km) ?? calculado(num(v.bateria_kwh), num(v.autonomia_km));
const esConectable = v => familiaCombustible(v) === "Híbrido conectable";
// El km/l de un conectable solo sirve si se midió con la batería baja. Si la marca no lo aclara, no se usa.
const kmlServible = v => !esConectable(v) || !!valor(v.rendimiento_modo);
// Un conectable cuesta dos cosas: pura luz si lo cargas a diario y pura gasolina si nunca lo cargas.
function costosConectable(v, campo = "rendimiento_combinado_kml") {
  const k = num(v.consumo_kwh_100km) ?? calculado(num(v.bateria_kwh), num(v.autonomia_electrica_km)), g = num(v[campo]);
  return { cargado: k == null ? null : k / 100 * ENERGIA.kwh, sin: g && kmlServible(v) ? ENERGIA.gasolina / g : null, calculado: num(v.consumo_kwh_100km) == null };
}
// «r» son tus respuestas: si tienes dónde cargar, el conectable cuenta con luz los km que alcanza su batería y con gasolina el resto.
// Sin enchufe (o si no contestaste), cuenta como si nunca lo cargaras: no gana por una electricidad que no se pagó.
function costoKm(v, campo = "rendimiento_combinado_kml", r = null) {
  const f = familiaCombustible(v);
  if (f === "Eléctrico") return kwh100(v) == null ? null : kwh100(v) / 100 * ENERGIA.kwh;
  if (f === "Híbrido conectable") {
    const c = costosConectable(v, campo); if (r?.cargador !== "si") return c.sin;
    if (c.cargado == null) return null;
    const alDia = r.km ? Number(r.km) / 7 : 0, parte = alDia ? Math.min(1, num(v.autonomia_electrica_km) / alDia) : 1;
    return parte >= 1 ? c.cargado : c.sin == null ? null : c.cargado * parte + c.sin * (1 - parte);
  }
  const x = num(v[campo]);
  return x ? (f === "Diésel" ? ENERGIA.diesel : ENERGIA.gasolina) / x : null;
}
const pesosKm = n => "$" + n.toFixed(2);
const normaDe = v => (valor(v.autonomia_norma) ? " " + valor(v.autonomia_norma) : "");
const textoConectable = (v, campo) => { const c = costosConectable(v, campo);
  return [c.cargado == null ? "si lo cargas diario: N/D" : `${pesosKm(c.cargado)} por km si lo cargas diario`, c.sin == null ? "si nunca lo cargas: N/D" : `${pesosKm(c.sin)} si nunca lo cargas`].join(", "); };
const verConsumo = (v, n, campo = "rendimiento_combinado_kml", donde = "") => (familiaCombustible(v) === "Eléctrico"
  ? `${kwh100(v)} kWh cada 100 km, unos ${pesosKm(n)} por km${num(v.consumo_kwh_100km) == null ? ` (es un cálculo: su batería entre su autonomía${normaDe(v)}, más 10% que se pierde al cargar)` : ""}`
  : esConectable(v) ? textoConectable(v, campo) : `${num(v[campo])} km/l${donde}`);
// Entre dos eléctricos medidos con normas distintas, menos de 15% de diferencia no dice nada: es empate.
const MARGEN_NORMAS = 0.15;
const normasDistintas = (a, b) => [a, b].every(v => familiaCombustible(v) === "Eléctrico") && (!valor(a.autonomia_norma) || valor(a.autonomia_norma) !== valor(b.autonomia_norma));
const empateNormas = (a, x, b, y) => normasDistintas(a, b) && Math.max(x, y) / Math.min(x, y) - 1 < MARGEN_NORMAS;
// El presupuesto es un tope, pero también dice qué nivel de carro buscas: con $1,200,000 no buscas uno de $400,000.
// De 35% para abajo del presupuesto vale 0, de 85% para arriba vale 1 y en medio sube parejo.
const PRESUPUESTO_BAJO = 0.35, PRESUPUESTO_LLENO = 0.85, PESO_PRESUPUESTO = 0.5;
const aprovecha = (p, r) => (p == null || !r?.presupuesto ? null : Math.max(0, Math.min(1, (p / r.presupuesto - PRESUPUESTO_BAJO) / (PRESUPUESTO_LLENO - PRESUPUESTO_BAJO))));
// No aplica a quien pidió gastar menos: precio entre sus prioridades, primer carro, plataformas o manejo económico. Ni en carga pesada, donde manda la carga útil.
const buscaAhorrar = r => (r.prioridad || []).includes("precio") || (r.uso || []).some(u => u === "primero" || u === "plataformas") || r.manejo === "economico";
const usaPresupuesto = r => !!r.presupuesto && !buscaAhorrar(r) && !pideCarga(r);
const CRITERIOS = {
  // El precio se compara en escala logarítmica: de $300 mil a $600 mil pesa igual que de $1.5 a $3 millones.
  precio: { texto: "precio", mejor: "menor", leer: v => num(v.precio_lista_mxn), mostrar: pesos, escala: Math.log },
  // Qué tanto aprovecha el presupuesto que pusiste. Desde 85% ya cuenta completo, para no empujarte hasta el último peso.
  presupuesto: { texto: "tu presupuesto", sinLugar: true, mejor: "mayor", leer: (v, r) => aprovecha(num(v.precio_lista_mxn), r),
    mostrar: (n, v, r) => { const p = num(v?.precio_lista_mxn), sobra = r?.presupuesto - p; return p == null || !r?.presupuesto ? "" : `usa ${Math.round(p / r.presupuesto * 100)}% de lo que puedes pagar${sobra >= 1000 ? `; te sobran ${pesos(sobra)}` : ""}`; } },
  potencia: { texto: "potencia", mejor: "mayor", leer: v => num(v.potencia_hp), mostrar: n => n + " hp" },
  aceleracion: { texto: "aceleración", mejor: "menor", leer: v => num(v.aceleracion_0_100_s), mostrar: n => segundos(n) + " s de 0 a 100" },
  // Gastar poco se compara en pesos por km, para que los eléctricos entren parejo con los de gasolina.
  consumo: { texto: "gasto por km", mejor: "menor", empata: empateNormas, leer: (v, r) => costoKm(v, "rendimiento_combinado_kml", r), mostrar: (n, v) => verConsumo(v, n) },
  consumo_ciudad: { texto: "gasto en ciudad", mejor: "menor", empata: empateNormas, leer: (v, r) => costoKm(v, "rendimiento_ciudad_kml", r), mostrar: (n, v) => verConsumo(v, n, "rendimiento_ciudad_kml", " en ciudad") },
  consumo_carretera: { texto: "gasto en carretera", mejor: "menor", empata: empateNormas, leer: (v, r) => costoKm(v, "rendimiento_carretera_kml", r), mostrar: (n, v) => verConsumo(v, n, "rendimiento_carretera_kml", " en carretera") },
  espacio: { texto: "cajuela", mejor: "mayor", leer: cajuelaUtil, grupo: (v, r) => cajuelaPara(v, r)?.metodo,
    mostrar: (n, v, r) => { const m = cajuelaPara(v, r)?.metodo; return n + " L de cajuela" + (m ? ` (${minusc(m)})` : ""); } },
  carga_util: { texto: "carga útil", mejor: "mayor", grupo: v => (esChasis(v) ? "en chasis" : "con caja"), leer: v => num(v.carga_util_kg), mostrar: n => miles(n) + " kg de carga útil" },
  pasajeros: { texto: "pasajeros", mejor: "mayor", leer: v => num(v.pasajeros), mostrar: n => n + " pasajeros" },
  seguridad: { texto: "seguridad", mejor: "mayor", leer: puntosSeguridad, mostrar: (n, v) => (v ? textoSeguridad(v) : `${Math.round(n * 100)} de 100`) },
  equipo: { texto: "tecnología y equipo", mejor: "mayor", leer: v => contar(v, ["carplay", "android_auto", "quemacocos"]), mostrar: n => `trae ${n} de 3 (CarPlay, Android Auto y quemacocos)` },
  ligereza: { texto: "peso", mejor: "menor", leer: v => num(v.peso_kg), mostrar: n => miles(n) + " kg" },
  peso_potencia: { texto: "peso por caballo", mejor: "menor", leer: v => (num(v.peso_kg) && num(v.potencia_hp) ? num(v.peso_kg) / num(v.potencia_hp) : null), mostrar: n => n.toFixed(1) + " kg por hp" },
  compacto: { texto: "tamaño", mejor: "menor", leer: v => num(v.largo_mm), mostrar: n => miles(n) + " mm de largo" },
  integral: { texto: "tracción integral", mejor: "mayor", leer: v => (familiaTraccion(v) ? (familiaTraccion(v) === "Integral" ? 1 : 0) : null), mostrar: n => (n ? "tracción integral" : "sin tracción integral") },
  forma: { texto: "forma", sinLugar: true, mejor: "mayor", leer: v => ({ "Coupé": 1, "Convertible": 1, "Hatchback": 0.5, "Sedán": 0.5, "SUV": 0.15, "Pickup": 0, "Van": 0 })[valor(v.carroceria)] ?? null,
    mostrar: n => (n >= 1 ? "coupé o convertible, de deportivo" : n >= 0.5 ? "sedán o hatchback, bajito" : "no es de forma deportiva") },
  pref_tipo: { texto: "forma de carro", sinLugar: true, mejor: "mayor", leer: (v, r) => (esND(v.carroceria) ? null : r.tipo.includes(valor(v.carroceria)) ? 1 : 0), mostrar: n => (n ? "la que prefieres" : "no es la que prefieres") },
  pref_transmision: { texto: "transmisión", sinLugar: true, mejor: "mayor", leer: (v, r) => (esND(v.transmision) ? null : r.transmision.includes(familiaTransmision(v)) ? 1 : 0), mostrar: n => (n ? "la que prefieres" : "no es la que prefieres") },
  pref_combustible: { texto: "combustible", sinLugar: true, mejor: "mayor", leer: (v, r) => (esND(v.combustible) ? null : r.combustible.includes(familiaCombustible(v)) ? 1 : 0), mostrar: n => (n ? "el que prefieres" : "no es el que prefieres") },
  pref_traccion: { texto: "tracción", sinLugar: true, mejor: "mayor", leer: (v, r) => (!familiaTraccion(v) ? null : r.traccion.includes(familiaTraccion(v)) ? 1 : 0), mostrar: n => (n ? "la que prefieres" : "no es la que prefieres") },
  // Que quepan los que ocupas, sin pasarse: para 7, una SUV de 7 gana a una van de 14.
  pasajeros_justo: { texto: "lugares que ocupas", sinLugar: true, mejor: "mayor", leer: (v, r) => { const n = num(v.pasajeros), need = Number(r.pasajeros) || 5; return n == null ? null : n < need ? 0 : Math.max(0, 1 - (n - need) * 0.15); },
    mostrar: (n, v) => (n >= 1 ? "justo los lugares que ocupas" : n > 0 ? "más lugares de los que ocupas" : "le faltan lugares") },
  alto: { texto: "altura para caminos malos", sinLugar: true, mejor: "mayor", leer: v => ({ SUV: 1, Pickup: 1, Van: 0.4 })[valor(v.carroceria)] ?? (esND(v.carroceria) ? null : 0),
    mostrar: n => (n >= 1 ? "SUV o pickup, más alta del piso" : "va más pegado al piso") },
  // 4x4 de verdad (la marca lo anuncia como 4x4 o 4WD) gana a la tracción integral de una SUV de ciudad.
  todoterreno: { texto: "4x4", sinLugar: true, mejor: "mayor", leer: v => { const f = familiaTraccion(v); if (!f) return null; return f !== "Integral" ? 0 : /4x4|4wd/i.test(valor(v.traccion)) ? 1 : 0.4; },
    mostrar: n => (n >= 1 ? "la marca lo anuncia como 4x4" : n > 0 ? "tracción integral, no 4x4" : "sin tracción integral") },
  detalle: { texto: "lo que escribiste", sinLugar: true, mejor: "mayor", leer: (v, r) => {
      const ds = leerDetalle(r.detalle).filter(d => d.leer);
      // Si la marca no publica uno, ese cuenta a la mitad (ni suma ni resta).
      const vals = ds.map(d => { const x = d.leer(v); return x == null ? null : d.quiere ? x : 1 - x; });
      return vals.every(x => x == null) ? null : vals.reduce((a, b) => a + (b ?? 0.5), 0) / vals.length; },
    mostrar: n => (n >= 1 ? "tiene lo que escribiste" : n > 0 ? "tiene parte de lo que escribiste" : "no tiene lo que escribiste") },
  extra: { texto: "lugares para cuando llevas a más", sinLugar: true, mejor: "mayor", leer: (v, r) => (num(v.pasajeros) == null ? null : num(v.pasajeros) >= Number(r.ocasional) ? 1 : 0),
    mostrar: n => (n ? "le caben los que llevas de vez en cuando" : "no le caben los que llevas de vez en cuando") },
  puertas: { texto: "4 puertas", sinLugar: true, mejor: "mayor", leer: v => (esND(v.carroceria) ? null : ["Coupé", "Convertible"].includes(valor(v.carroceria)) ? 0 : 1),
    mostrar: n => (n ? "fácil subir atrás" : "2 puertas: difícil subir atrás") },
  vmax: { texto: "velocidad máxima", mejor: "mayor", leer: v => num(v.velocidad_max_kmh), mostrar: n => n + " km/h de velocidad máxima" },
};
// Qué criterios suma cada uso (pesan menos que tus prioridades).
const USOS = {
  ciudad: ["consumo_ciudad", "compacto"], carretera: ["consumo_carretera", "seguridad"], familia: ["pasajeros_justo", "espacio", "seguridad"],
  primero: ["precio", "consumo", "seguridad"], trabajo: ["espacio", "consumo"], plataformas: ["consumo", "precio", "espacio"], pista: ["potencia", "peso_potencia", "aceleracion", "vmax"],
};
function pesosCriterios(r) {
  r = soloVisibles(r);
  const w = {}, suma = (c, n) => { w[c] = (w[c] || 0) + n; };
  // Tus 3 prioridades pesan más que todo.
  (r.prioridad || []).forEach((c, i) => suma(c, [3, 2, 1][i]));
  // Cada uso suma; el más importante (o el único) suma el doble.
  const usos = r.uso || [], principal = usos.length === 1 ? usos[0] : usos.includes(r.principal) ? r.principal : null;
  for (const u of usos) for (const c of USOS[u] || []) suma(c, u === principal ? 1.5 : 0.75);
  // Si manejas mucho, pesa más que gaste poco.
  const extra = { 200: 0.5, 450: 1, 800: 1.5 }[r.km];
  if (extra) suma("consumo", extra);
  const caminos = r.caminos || [], carga = r.carga || [];
  if (caminos.includes("baches")) suma("alto", 1);
  if (caminos.includes("terraceria_ligera")) { suma("integral", 1.5); suma("alto", 1); }
  if (caminos.includes("terraceria")) { suma("integral", 3); suma("todoterreno", 1); }
  if (caminos.includes("4x4")) suma("todoterreno", 3);
  if (carga.includes("pesada")) suma("carga_util", 4);
  if (carga.some(c => ["maletas", "deportes", "chica"].includes(c))) suma("espacio", 1.5);
  if (r.estacionar === "apretado") suma("compacto", 1.5);
  if (r.ocasional && r.ocasional !== "no" && Number(r.ocasional) > Number(r.pasajeros || 0)) suma("extra", r.ocasional === "7" ? 2.5 : 1.5);
  // Si alguien va atrás seguido, mejor 4 puertas.
  if (pideAtras(r) && r.atras !== "casi_nadie") suma("puertas", 2);
  if (r.manejo === "economico") suma("consumo", 1.5);
  if (r.manejo === "fuerza") suma("potencia", 1.5);
  // Deportivo: pesa mucho que la forma sea de deportivo (que no gane una SUV solo por potente).
  if (r.manejo === "deportivo") { suma("potencia", 1); suma("aceleracion", 1); suma("peso_potencia", 1); suma("forma", 3); }
  if (usos.includes("pista")) suma("forma", 3);
  // Lo que escribiste con tus palabras pesa casi como una prioridad.
  const ds = leerDetalle(r.detalle);
  if (ds.some(d => d.leer)) suma("detalle", Math.min(6, 2.5 + ds.filter(d => d.leer).length));
  for (const d of ds) if (d.crit && d.quiere) for (const [c, n] of Object.entries(d.crit)) suma(c, n * d.fuerza);
  // Lo que marcaste como «lo prefiero, pero no descarto»: suma puntos al que lo cumple.
  for (const id of ["tipo", "transmision", "combustible", "traccion"]) if (r.flex?.[id] && r[id]?.length) w["pref_" + id] = 2.5;
  // Sin límite de precio, el precio cuenta poquito: entre dos carros que te sirven igual, sube el que cuesta menos.
  if (!r.presupuesto && !w.precio) suma("precio", Object.keys(w).length ? 0.75 : 1);
  // Con presupuesto: pesa la mitad de todo lo demás junto (un tercio del total). Un carro mejor y más caro le gana a uno barato,
  // pero uno caro que cumple mal con lo que pediste no gana solo por caro.
  if (usaPresupuesto(r)) w.presupuesto = PESO_PRESUPUESTO * (Object.values(w).reduce((a, b) => a + b, 0) || 2);
  return w;
}
// Si menos de 40% de los candidatos publica un dato, ese criterio no sirve para ordenarlos: casi todos quedarían a la mitad.
// Se cambia por el más parecido que sí tengan (0 a 100 → peso por caballo → potencia) y se avisa una sola vez arriba de la lista.
// Si es una de tus prioridades, basta con 25%: el que no la publica baja, pero no se quita lo que pediste.
const COBERTURA_MINIMA = 0.4, COBERTURA_PRIORIDAD = 0.25;
const SUSTITUTOS = { aceleracion: ["peso_potencia", "potencia"], peso_potencia: ["potencia"], vmax: ["potencia"], consumo_ciudad: ["consumo"], consumo_carretera: ["consumo"] };
const SIEMPRE_CUENTA = new Set(["detalle"]);
function pesosUsables(vs, r) {
  const w = pesosCriterios(r), cambios = [], total = Object.values(w).reduce((a, b) => a + b, 0) || 1;
  if (vs.length < 3) return { w, cambios, total, prioridad: [...(soloVisibles(r).prioridad || [])] };
  const cob = c => vs.filter(v => CRITERIOS[c].leer(v, r) != null).length / vs.length;
  const out = {}, por = {}, pri = new Set(soloVisibles(r).prioridad || []), alcanza = c => cob(c) >= (pri.has(c) ? COBERTURA_PRIORIDAD : COBERTURA_MINIMA);
  for (const [c, n] of Object.entries(w)) {
    if (SIEMPRE_CUENTA.has(c) || alcanza(c)) { out[c] = (out[c] || 0) + n; por[c] = c; continue; }
    const s = (SUSTITUTOS[c] || []).find(x => cob(x) >= COBERTURA_MINIMA);
    if (s) { out[s] = (out[s] || 0) + n; por[c] = s; }
    cambios.push({ de: c, a: s || null, con: Math.round(cob(c) * 100) });
  }
  if (!Object.keys(out).length) return { w, cambios: [], total, prioridad: [...(soloVisibles(r).prioridad || [])] };
  return { w: out, cambios, total, prioridad: (soloVisibles(r).prioridad || []).map(c => por[c]).filter(Boolean) };
}
// Qué tan confiable es el resultado: de lo que te importa, cuánto sí publican los primeros 5 (pesado por importancia).
// Lo que se cambió por un dato parecido cuenta a la mitad; lo que se quitó, como faltante.
function confianzaTop(top, u) {
  const l = top.slice(0, 5); if (!l.length) return null;
  const quitado = u.cambios.filter(c => !c.a).reduce((s, c) => s + (u.original?.[c.de] || 0), 0), cambiado = u.cambios.filter(c => c.a).reduce((s, c) => s + (u.original?.[c.de] || 0), 0);
  // El presupuesto no entra: el precio siempre se sabe y subiría la confianza sin razón.
  const con = l.reduce((s, x) => s + x.detalle.reduce((a, d) => a + (d.criterio === "presupuesto" ? 0 : d.peso), 0), 0) / l.length;
  const pct = Math.max(0, Math.min(1, (con - cambiado / 2) / (Object.entries(u.w).reduce((a, [c, b]) => a + (c === "presupuesto" ? 0 : b), 0) + quitado || 1)));
  return { nivel: pct >= 0.85 ? "alta" : pct >= 0.65 ? "media" : "baja", pct: Math.round(pct * 100) };
}
// Devuelve [{ v, puntos (0-100), detalle: [{ criterio, peso, valor, lugar, de }], faltan: [...] }] ordenado, con .usado = qué criterios se usaron.
function puntuar(vs, r) {
  const u = pesosUsables(vs, r), w = u.w; u.original = pesosCriterios(r);
  const total = Object.values(w).reduce((a, b) => a + b, 0);
  const totalSin = total - (w.presupuesto || 0) || 1;
  const res = vs.map(v => ({ v, puntos: 0, puntosSin: 0, detalle: [], faltan: [], faltanImportantes: [] }));
  // Tus 3 prioridades: si la marca no publica ese dato, cuenta un poco por debajo de la mitad,
  // para que nadie gane por no publicar.
  const importantes = new Set(u.prioridad);
  for (const [c, peso] of Object.entries(w)) {
    const k = CRITERIOS[c];
    const vals = res.map(x => k.leer(x.v, r));
    const f = k.escala || (x => x);
    const nums = vals.filter(x => x != null);
    const fn = nums.map(f), fmin = Math.min(...fn), fmax = Math.max(...fn);
    const min = Math.min(...nums), max = Math.max(...nums);
    const orden = [...new Set(nums)].sort((a, b) => (k.mejor === "menor" ? a - b : b - a));
    // Sin dato: cuenta como un carro típico de esta lista (la mediana); si es una de tus prioridades,
    // como uno del cuarto de abajo. Así nadie gana por no publicar, aunque unos pocos tengan cifras enormes.
    // Calificación de 0 a 1: mitad por posición (a cuántos de la lista les gana) y mitad por distancia
    // entre el peor y el mejor. Así 3 vans con cajuela gigante no aplastan a todos los demás.
    const asc = nums.slice().sort((a, b) => a - b), N = asc.length;
    const menores = n => { let lo = 0, hi = N; while (lo < hi) { const m = (lo + hi) >> 1; asc[m] < n ? lo = m + 1 : hi = m; } return lo; };
    const mayores = n => { let lo = 0, hi = N; while (lo < hi) { const m = (lo + hi) >> 1; asc[m] <= n ? lo = m + 1 : hi = m; } return N - lo; };
    const relDe = n => {
      if (N <= 1 || fmax === fmin) return 1;
      const fv = f(n), dist = k.mejor === "menor" ? (fmax - fv) / (fmax - fmin) : (fv - fmin) / (fmax - fmin);
      const pos = (k.mejor === "menor" ? mayores(n) : menores(n)) / (N - 1);
      return k.sinLugar ? dist : 0.5 * pos + 0.5 * dist;
    };
    const rels = nums.map(relDe).sort((a, b) => a - b);
    // El 0 a 100 que no se publica no se toma como malo: si hay peso y potencia, se estima su lugar con los kg por caballo.
    const kgs = c === "aceleracion" ? res.map(x => CRITERIOS.peso_potencia.leer(x.v, r)) : null, kgsAsc = kgs && kgs.filter(x => x != null).sort((a, b) => a - b);
    const porPeso = i => { const n = kgs?.[i]; if (n == null || kgsAsc.length < 2) return null; const peores = kgsAsc.filter(y => y > n).length / (kgsAsc.length - 1), dist = (kgsAsc.at(-1) - n) / (kgsAsc.at(-1) - kgsAsc[0] || 1); return Math.min(1, 0.5 * peores + 0.5 * dist); };
    const cuantil = q => (rels.length ? rels[Math.floor((rels.length - 1) * q)] : 0.5);
    const sinDato = importantes.has(c) ? Math.min(0.3, cuantil(0.25)) : Math.min(0.5, cuantil(0.5));
    // «El mejor de N» se dice solo entre los que se midieron igual. Y dos eléctricos con normas distintas y casi el mismo gasto quedan empatados.
    const grupos = k.grupo && res.map(x => k.grupo(x.v, r));
    const luces = k.empata ? res.map((x, i) => ({ v: x.v, n: vals[i] })).filter(o => o.n != null && familiaCombustible(o.v) === "Eléctrico") : [];
    const lugarDe = (x, i, val) => {
      if (grupos) { const o = [...new Set(vals.filter((y, j) => y != null && grupos[j] === grupos[i]))].sort((a, b) => (k.mejor === "menor" ? a - b : b - a)); return { lugar: o.indexOf(val) + 1, de: o.length, grupo: grupos[i] }; }
      const empates = luces.length ? luces.filter(o => o.v !== x.v && k.empata(x.v, val, o.v, o.n)).length : 0;
      return { lugar: orden.indexOf(val) + 1, de: orden.length, ...(empates ? { empates } : {}) };
    };
    res.forEach((x, i) => {
      const val = vals[i];
      // Sin dato no se castiga ni se premia: cuenta como término medio, y se avisa.
      const suple = val == null ? porPeso(i) : null;
      if (suple != null) {
        x.puntos += (suple * peso) / total; x.puntosSin += (suple * peso) / totalSin;
        x.detalle.push({ criterio: c, peso, valor: kgs[i], rel: suple, estimado: true, lugar: 0, de: 0, texto: `0 a 100 N/D; por peso y potencia: ${kgs[i].toFixed(1)} kg por hp` }); return;
      }
      if (val == null) {
        x.faltan.push(k.texto);
        if (importantes.has(c)) x.faltanImportantes.push(k.texto);
        x.puntos += (sinDato * peso) / total; if (c !== "presupuesto") x.puntosSin += (sinDato * peso) / totalSin; return;
      }
      const rel = relDe(val);
      x.puntos += (rel * peso) / total; if (c !== "presupuesto") x.puntosSin += (rel * peso) / totalSin;
      x.detalle.push({ criterio: c, peso, valor: val, rel, ...lugarDe(x, i, val), texto: k.mostrar(val, x.v, r) });
    });
  }
  res.forEach(x => { x.puntos = Math.round(x.puntos * 100); x.puntosSin = Math.round(x.puntosSin * 100); x.detalle.sort((a, b) => b.peso - a.peso); });
  res.forEach(x => { x.escalon = escalon(x.v, r); });
  const caroPrimero = !!w.presupuesto, precioDe = x => num(x.v.precio_lista_mxn);
  // Empate en puntos: gana el más barato, salvo que el presupuesto cuente; ahí gana el de más nivel.
  res.sort((a, b) => a.escalon - b.escalon || b.puntos - a.puntos || (caroPrimero ? (precioDe(b) ?? 0) - (precioDe(a) ?? 0) : (precioDe(a) ?? 1e12) - (precioDe(b) ?? 1e12)));
  res.forEach((x, i) => { x.orden = i; });
  res.usado = u; return res;
}
// «Casi igual por menos»: el mejor de otro modelo que cueste al menos 20% menos que el ganador y quede a 8 puntos o menos,
// sin contar el presupuesto. Nunca uno que mandamos al final por seguridad o por carga.
// Una diferencia que se pueda comparar: mismo método de medición, misma norma y textos distintos. Si no, null.
function diferencia(d, e, a, b) {
  if (d.estimado || e.estimado || (d.grupo || null) !== (e.grupo || null)) return null;
  const k = CRITERIOS[d.criterio], dos = (primero, este) => ({ criterio: d.criterio, primero, este });
  if (d.criterio === "espacio" && !d.grupo) return null;
  if (k.empata && normasDistintas(a, b)) return null;
  if (d.criterio === "seguridad") {
    const n = numBolsas(a), m = numBolsas(b); if (n && m && n > m) return dos(`${n} bolsas de aire`, `${m}`);
    const p = estrellasNcap(a), q = estrellasNcap(b); if (p != null && q != null && p > q) return dos(`${conEstrellas(p)} en Latin NCAP`, `${q}`);
    const s = contar(a, AYUDAS), t = contar(b, AYUDAS); return s != null && t != null && s > t ? dos(`${s} de 4 ayudas de manejo`, `${t}`) : null;
  }
  return d.texto && e.texto && d.texto !== e.texto ? dos(d.texto, e.texto) : null;
}
const AHORRO_MINIMO = 0.2, PUNTOS_CERCA = 8;
function casiIgual(l, mismo = (a, b) => a.marca === b.marca && a.modelo === b.modelo) {
  const g = l[0], p = g && num(g.v.precio_lista_mxn); if (!p) return null;
  const x = l.filter(x => { const q = num(x.v.precio_lista_mxn); return q && q <= p * (1 - AHORRO_MINIMO) && g.puntosSin - x.puntosSin <= PUNTOS_CERCA && x.escalon <= g.escalon && !mismo(x.v, g.v); })
    .sort((a, b) => b.puntosSin - a.puntosSin || num(a.v.precio_lista_mxn) - num(b.v.precio_lista_mxn))[0];
  if (!x) return null;
  const q = num(x.v.precio_lista_mxn), de = o => new Map(o.detalle.map(d => [d.criterio, d])), a = de(g), b = de(x);
  // En qué gana el primero: lo que más puntos le da de ventaja. Solo datos medidos igual y que de verdad cambian.
  const pierde = [...a.values()].filter(d => d.criterio !== "presupuesto" && b.has(d.criterio) && d.rel - b.get(d.criterio).rel > 0.05)
    .sort((m, n) => (n.rel - b.get(n.criterio).rel) * n.peso - (m.rel - b.get(m.criterio).rel) * m.peso).map(d => diferencia(d, b.get(d.criterio), g.v, x.v)).filter(Boolean).slice(0, 2);
  return { x, ahorro: p - q, pct: Math.round((1 - q / p) * 100), puntos: Math.max(0, g.puntosSin - x.puntosSin), pierde };
}

// Litros de gasolina al mes con tus km a la semana y el rendimiento combinado de la marca.
function litrosMes(v, kmSemana) {
  const r = num(v.rendimiento_combinado_kml);
  return r && kmSemana && kmlServible(v) && familiaCombustible(v) !== "Eléctrico" ? Math.round((Number(kmSemana) * 52 / 12) / r) : null;
}

// ---------- 9. Referencias [1], [2]... a las fuentes ----------
// Con { discreto: true } no se pone el [n] junto a cada dato: la fuente va en una línea
// al final de cada sección (pie) y en la lista completa de abajo.
// De quién es cada fuente: la marca en México, un distribuidor o el sitio de Estados Unidos.
const etqFuente = f => (f.tipo ? `<span class="tipo-fuente">${esc(f.tipo)}</span> ` : "");
function crearReferencias(datos, { discreto = false } = {}) {
  const orden = [];
  const fuenteDe = d => (!esND(d) && d.fuente && datos.fuentes[d.fuente] ? d.fuente : null);
  return {
    marca(d) {
      const c = fuenteDe(d);
      if (!c) return "";
      if (!orden.includes(c)) orden.push(c);
      if (discreto) return "";
      const n = orden.indexOf(d.fuente) + 1;
      return `<sup><a class="ref" href="#fuente-${n}" data-ref="fuente-${n}" title="${esc(datos.fuentes[d.fuente].titulo)}">[${n}]</a></sup>`;
    },
    marcaClave(clave) { return this.marca({ valor: 1, fuente: clave }); },
    // Una sola línea por sección, «Ver fuente», que al tocarla abre las ligas.
    pie(ds) {
      const cs = [...new Set(ds.map(fuenteDe).filter(Boolean))];
      cs.forEach(c => { if (!orden.includes(c)) orden.push(c); });
      return cs.length ? `<details class="fuente-pie"><summary>Ver ${cs.length > 1 ? `las ${cs.length} fuentes` : "fuente"}</summary><ul>${cs.map(c =>
        `<li>${etqFuente(datos.fuentes[c])}<a href="${esc(datos.fuentes[c].url)}" target="_blank" rel="noopener">${esc(datos.fuentes[c].titulo)}</a></li>`).join("")}</ul></details>` : "";
    },
    lista() {
      return orden.length ? `<ol class="fuentes">${orden.map((c, i) => {
        const f = datos.fuentes[c];
        return `<li id="fuente-${i + 1}">${etqFuente(f)}<a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.titulo)}</a> <span class="nota">consultado ${esc(fechaCorta(f.consultado))}</span></li>`;
      }).join("")}</ol>` : "";
    },
  };
}

// ---------- 10. Lo que se guarda en el navegador ----------
// try/catch: en modo privado algunos navegadores no dejan guardar, y la página sigue funcionando.
const MAX_COMPARAR = 3;
function leer(clave, porDefecto) {
  try { return JSON.parse(localStorage.getItem("guia-carros-" + clave)) ?? porDefecto; } catch { return porDefecto; }
}
function guardar(clave, dato) {
  try { localStorage.setItem("guia-carros-" + clave, JSON.stringify(dato)); } catch {}
}

// ---------- 9. Crédito automotriz ----------
// Amortización francesa: misma mensualidad todos los meses.
// En México el banco cobra IVA (16%) sobre los intereses; con iva = true se suma a la mensualidad.
const IVA_INTERESES = 0.16;
// Rango de tasas de un crédito de auto. Fuente: simulador de la Condusef, 24 cotizaciones a 36 meses con 20% de enganche,
// publicado por Expansión el 15 dic 2026: la más baja 13.99%, el promedio 19.74%. Aquí van redondeadas.
const TASAS = { baja: 14, media: 20, fecha: "2026-12-15", fuente: "Condusef, vía Expansión", url: "https://expansion.mx/finanzas-personales/2026/12/15/credito-automotriz-mexico-tasas-de-interes-condusef",
  texto: "La más baja fue 13.99% y el promedio 19.74%, en 24 cotizaciones a 36 meses con 20% de enganche" };
function tasaMes(tasaAnual, iva) { return (tasaAnual / 100 / 12) * (iva ? 1 + IVA_INTERESES : 1); }
function mensualidad(prestamo, tasaAnual, meses, iva) {
  if (prestamo <= 0) return 0;
  const i = tasaMes(tasaAnual, iva);
  return i === 0 ? prestamo / meses : prestamo * i / (1 - (1 + i) ** -meses);
}
function prestamoMaximo(pago, tasaAnual, meses, iva) {
  if (pago <= 0) return 0;
  const i = tasaMes(tasaAnual, iva);
  return i === 0 ? pago * meses : pago * (1 - (1 + i) ** -meses) / i;
}
// Mes por mes: cuánto va a capital, a intereses y a IVA, y cuánto se debe al final.
function tablaPagos(prestamo, tasaAnual, meses, iva) {
  const m = mensualidad(prestamo, tasaAnual, meses, iva), i = tasaAnual / 100 / 12, filas = [];
  let saldo = prestamo;
  for (let k = 1; k <= meses && prestamo > 0; k++) {
    const interes = saldo * i, impuesto = iva ? interes * IVA_INTERESES : 0;
    const capital = k === meses ? saldo : m - interes - impuesto;
    saldo = Math.max(0, saldo - capital);
    filas.push({ mes: k, capital, interes, iva: impuesto, saldo });
  }
  return filas;
}

// ---------- Buscador tolerante ----------
// Encuentra el carro aunque lo escribas como suena o con un error: «thao» → Taos, «corola» → Corolla, «chevy» → Chevrolet.
const APODOS = { chery: "chirey", mitsu: "mitsubishi", peyo: "peugeot", great: "gwm", wall: "gwm", vw: "volkswagen", volks: "volkswagen", chevy: "chevrolet", chevi: "chevrolet", mercedes: "mercedes-benz", benz: "mercedes-benz", mb: "mercedes-benz",
  camionetas: "suv", trocas: "pickup", trokas: "pickup", gladiator: "jt", landrover: "land rover", rangerover: "range rover", rr: "range rover", camioneta: "suv", troca: "pickup", troka: "pickup", pick: "pickup",
  sedan: "sedán", hatch: "hatchback", electrico: "eléctrico", hibrido: "híbrido" };
const sinAcentos = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
// Cómo suena en español: la h no suena, v=b, z/ce/ci=s, qu/k=c, ll=y, letras dobles = una.
const sonido = w => w.replace(/h/g, "").replace(/v/g, "b").replace(/z/g, "s").replace(/c([ei])/g, "s$1").replace(/qu/g, "c").replace(/k/g, "c").replace(/ll/g, "y").replace(/(.)\1+/g, "$1");
const palabras = s => sinAcentos(s).split(/[^a-z0-9]+/).filter(Boolean);
function distancia(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
// Qué tan bien una palabra buscada coincide con una palabra del carro (0 = no coincide).
function parecido(t, w) {
  if (w === t) return 5;
  if (w.startsWith(t)) return 4;
  // Dentro de otra palabra solo con 4 letras o más: «ram» no es Teramont.
  if (t.length >= 4 && w.includes(t)) return 3;
  if (t.length < 4 || /^\d+$/.test(t)) return 0;
  const st = sonido(t), sw = sonido(w);
  if (st.length < 3) return 0;
  if (sw === st) return 4;
  if (st.length >= 3 && sw.startsWith(st)) return 3;
  const k = t.length >= 7 ? 2 : 1;
  if (distancia(st, sw) <= k || distancia(t, w) <= k) return 2;
  if (t.length >= 4 && (distancia(st, sw.slice(0, st.length)) <= 1)) return 1;
  return 0;
}
// Marcas que se venden en México y todavía no están en la guía. Al agregar una, quítala de aquí.
const MARCAS_FALTAN = ["Omoda", "Jaecoo", "JAC", "Fiat", "Dodge", "Mercedes-Benz", "Tesla", "Porsche", "Changan", "GAC", "Jetour", "Zeekr", "Foton", "Isuzu", "Lincoln", "Alfa Romeo"];
const ALIAS_FALTAN = { mercedes: "Mercedes-Benz", benz: "Mercedes-Benz", alfa: "Alfa Romeo" };
function marcaQueFalta(q) {
  const t = palabras(q).join(" "); if (!t) return null;
  const es = m => { const x = palabras(m).join(" "); return t === x || t.startsWith(x + " "); };
  const alias = Object.keys(ALIAS_FALTAN).find(es);
  return MARCAS_FALTAN.find(es) || (alias && ALIAS_FALTAN[alias]) || (t.length >= 5 && MARCAS_FALTAN.find(m => m.length >= 5 && distancia(t.split(" ")[0], sinAcentos(m)) <= 1)) || null;
}
const textoBusqueda = v => [v.marca, v.modelo, v.version, typeof v.anio_modelo === "number" ? v.anio_modelo : "", valor(v.carroceria), valor(v.combustible)].join(" ");
// Frases que son filtros, no nombres: «camioneta 7 pasajeros», «eléctrico barato», «troca diésel», «suv de menos de 500 mil».
const NUMEROS = { dos: 2, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9 };
const FRASES = [
  [/\b(\d{1,2}|dos|cuatro|cinco|seis|siete|ocho|nueve) (?:o mas )?(?:pasajeros?|personas?|plazas?|asientos?|lugares)\b/, m => { const n = Number(m[1]) || NUMEROS[m[1]]; return [`${n} o más pasajeros`, v => num(v.pasajeros) >= n]; }],
  [/\b(?:3|tres) filas\b/, () => ["6 o más pasajeros", v => num(v.pasajeros) >= 6]],
  [/\b(?:de )?(?:menos de|hasta|maximo) (\d+(?: \d{3})*) ?(mil|k|millon|millones|pesos)?\b/, m => { let n = Number(m[1].replace(/ /g, "")); n *= /^millon/.test(m[2] || "") ? 1e6 : m[2] === "mil" || m[2] === "k" || n < 5000 ? 1e3 : 1; return [`Hasta ${pesos(n)}`, v => num(v.precio_lista_mxn) != null && num(v.precio_lista_mxn) <= n]; }],
  [/\b(?:mas )?(?:barat[oa]s?|economic[oa]s?)\b/, () => ["Del más barato al más caro", v => num(v.precio_lista_mxn) != null, "precio"]],
  [/\b(?:camionetas?|suvs?)\b/, () => ["SUV", v => valor(v.carroceria) === "SUV"]],
  [/\b(?:tro[ck]as?|pick ?ups?)\b/, () => ["Pickup", v => valor(v.carroceria) === "Pickup"]],
  [/\b(?:sedan|sedanes)\b/, () => ["Sedán", v => valor(v.carroceria) === "Sedán"]],
  [/\b(?:hatchbacks?|hatch)\b/, () => ["Hatchback", v => valor(v.carroceria) === "Hatchback"]],
  [/\bcoupes?\b/, () => ["Coupé", v => valor(v.carroceria) === "Coupé"]],
  [/\b(?:convertibles?|descapotables?)\b/, () => ["Convertible", v => valor(v.carroceria) === "Convertible"]],
  [/\b(?:minivans?|vans)\b/, () => ["Van", v => valor(v.carroceria) === "Van"]],
  [/\belectric[oa]s?\b/, () => ["Eléctrico", v => familiaCombustible(v) === "Eléctrico"]],
  [/\bhibrid[oa]s? (?:enchufables?|conectables?)\b/, () => ["Híbrido conectable", v => familiaCombustible(v) === "Híbrido conectable"]],
  [/\bhibrid[oa]s?\b/, () => ["Híbrido", v => /^Híbrido/.test(familiaCombustible(v) || "")]],
  [/\bdiesel\b/, () => ["Diésel", v => familiaCombustible(v) === "Diésel"]],
  [/\bautomatic[oa]s?\b/, () => ["Automática", v => familiaTransmision(v) === "Automática"]],
  [/\b(?:manual|manuales|estandar)\b/, () => ["Manual", v => familiaTransmision(v) === "Manual"]],
];
const RELLENO = new Set("de del la las el los un una unos unas con para por y o que en mas mejor carro carros auto autos coche coches vehiculo nuevo nuevos familiar pesos".split(" "));
let ultimaFrase = {};
function leerBusqueda(q) {
  if (ultimaFrase.q === q) return ultimaFrase;
  let t = " " + palabras(q).join(" ") + " "; const filtros = []; let orden = null;
  for (const [re, da] of FRASES) { const m = t.match(re); if (!m) continue; const [nombre, pasa, o] = da(m); filtros.push({ nombre, pasa }); orden = orden || o || null; t = t.replace(m[0], " "); }
  const resto = filtros.length ? t.split(" ").filter(x => x && !RELLENO.has(x)).join(" ") : q;
  return (ultimaFrase = { q, filtros, orden, resto });
}
// Puntaje de una versión para lo que escribiste: 0 = no sale. Primero los filtros; lo que sobre tiene que coincidir con su nombre.
function puntajeBusqueda(v, q) {
  const { filtros, resto } = leerBusqueda(q);
  if (!filtros.length) return puntajeNombre(v, q);
  if (filtros.every(f => f.pasa(v))) return resto ? puntajeNombre(v, resto) : 5;
  // «Tornado Van», «Mustang convertible»: si la palabra es parte de su nombre, también sale.
  const n = palabras(v.marca + " " + v.modelo + " " + v.version); return palabras(q).every(t => n.includes(t)) ? puntajeNombre(v, q) : 0;
}
// Cada palabra que escribas tiene que coincidir con algo.
function puntajeNombre(v, q) {
  const ts = palabras(q).flatMap(t => palabras(APODOS[t] || t));
  if (!ts.length) return 1;
  const base = palabras(textoBusqueda(v));
  // También «rav 4» = «rav4» y «crv» = «cr-v»: se juntan palabras vecinas.
  const ws = [...base, ...base.slice(1).map((w, i) => base[i] + w)];
  const cuenta = lista => { let total = 0; for (const t of lista) { const p = Math.max(0, ...ws.map(w => parecido(t, w))); if (!p) return 0; total += p; } return total; };
  const junto = ts.length > 1 ? cuenta([ts.join("")]) : 0;
  return Math.max(cuenta(ts), junto ? junto * 2 + 1 : 0);
}
// Si no sale nada: los modelos que más se parecen a lo que escribiste.
function sugerenciasBusqueda(q, grupos, max = 4) {
  const ts = palabras(q).map(t => sonido(APODOS[t] || t)).filter(t => t.length >= 3);
  if (!ts.length) return [];
  return [...grupos.entries()].map(([mid, g]) => {
    const ws = palabras(g[0].marca + " " + g[0].modelo).map(sonido);
    return { mid, g, d: Math.min(...ts.map(t => Math.min(...ws.map(w => distancia(t, w))))) };
  }).filter(x => x.d <= Math.max(1, Math.floor(Math.max(...ts.map(t => t.length)) / 3))).sort((a, b) => a.d - b.d).slice(0, max);
}
