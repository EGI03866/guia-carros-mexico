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
function nombreVersion(v) {
  const anio = typeof v.anio_modelo === "number" ? " " + v.anio_modelo : "";
  const conVersion = v.version && v.version !== "N/D";
  if (conVersion && v.version.startsWith(v.modelo)) return `${v.marca} ${v.version}${anio}`;
  return `${v.marca} ${v.modelo}${conVersion ? " " + v.version : ""}${anio}`;
}
function agruparPorModelo(vs) {
  const g = new Map();
  for (const v of vs) { if (!g.has(v.modelo_id)) g.set(v.modelo_id, []); g.get(v.modelo_id).push(v); }
  return g;
}
function precioDesde(vs) {
  const p = vs.map(v => num(v.precio_lista_mxn)).filter(x => x != null);
  return p.length ? Math.min(...p) : null;
}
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
  return /^integral|awd|4x4/i.test(t) ? "Integral" : /^trasera/i.test(t) ? "Trasera" : /^delantera/i.test(t) ? "Delantera" : null;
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
// [título, campo, formato, quién gana al comparar]
const SECCIONES = [
  ["Precio y tipo", [
    ["Precio de lista", "precio_lista_mxn", { formato: pesos }, "menor"],
    ["Carrocería", "carroceria"],
    ["Pasajeros", "pasajeros", {}, "mayor"],
    ["Combustible", "combustible"],
  ]],
  ["Motor y transmisión", [
    ["Motor", "motor"],
    ["Cilindrada", "cilindrada_cc", { formato: miles, sufijo: " cm³" }],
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
    ["Tanque", "tanque_l", { sufijo: " L" }, "mayor"],
  ]],
  ["Medidas y espacio", [
    ["Largo", "largo_mm", { formato: miles, sufijo: " mm" }],
    ["Ancho", "ancho_mm", { formato: miles, sufijo: " mm" }],
    ["Alto", "alto_mm", { formato: miles, sufijo: " mm" }],
    ["Distancia entre ejes", "distancia_ejes_mm", { formato: miles, sufijo: " mm" }],
    ["Cajuela", "cajuela_l", { sufijo: " L" }, "mayor"],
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
];
const FILAS = SECCIONES.flatMap(([, filas]) => filas);

// ---------- 6. El cuestionario ----------
// tipo: "rango" (barra), "uno" (una opción) o "varios" (puedes marcar varias).
// Ninguna es obligatoria: "Saltar" = me da igual.
const ORDEN_TIPOS = ["Sedán", "Hatchback", "Coupé", "Convertible", "SUV", "Pickup", "Van"];
const PREGUNTAS = [
  { id: "uso", tipo: "varios", titulo: "¿Para qué lo vas a usar?", ayuda: "Marca todo lo que aplique. Esto ajusta el orden de tu top.",
    opciones: [["ciudad", "Ciudad"], ["carretera", "Carretera"], ["familia", "Familia"], ["trabajo", "Trabajo y carga"], ["terraceria", "Terracería"], ["diversion", "Manejo deportivo"], ["pista", "Ir a pista"]] },
  { id: "tipo", tipo: "varios", titulo: "¿Qué tipo de carro buscas?", ayuda: "Si no marcas ninguno, te mostramos todos." },
  { id: "combustible", tipo: "varios", titulo: "¿Qué combustible?", ayuda: "Puedes marcar varios." },
  { id: "marca", tipo: "varios", titulo: "¿Alguna marca en especial?", ayuda: "Si no marcas ninguna, entran todas." },
  { id: "pasajeros", tipo: "uno", titulo: "¿Cuántas personas ocupas llevar, contándote?",
    opciones: [["2", "2 o más"], ["4", "4 o más"], ["5", "5 o más"], ["7", "7 o más"]] },
  { id: "transmision", tipo: "varios", titulo: "¿Qué transmisión?", opciones: [["Manual", "Manual"], ["Automática", "Automática"]] },
  { id: "traccion", tipo: "varios", titulo: "¿Qué tracción?", opciones: [["Delantera", "Delantera"], ["Trasera", "Trasera"], ["Integral", "Integral (AWD / 4x4)"]] },
  { id: "deportivo", tipo: "varios", titulo: "¿Qué le pides a un deportivo?", ayuda: "Solo cuentan datos publicados por la marca.",
    mostrarSi: r => (r.uso || []).some(u => u === "diversion" || u === "pista") || (r.tipo || []).some(t => t === "Coupé" || t === "Convertible"),
    opciones: [["hp300", "Más de 300 hp"], ["acel5", "0 a 100 en menos de 5 s"], ["ligero", "Menos de 1,400 kg"], ["manual", "Que sea manual"], ["trasera", "Tracción trasera"]] },
  { id: "equipo", tipo: "varios", titulo: "¿Qué no le puede faltar?", ayuda: "Si la marca no publica si lo trae, el carro sale como \"por confirmar\".",
    opciones: [["carplay", "Apple CarPlay"], ["android_auto", "Android Auto"], ["camara", "Cámara de reversa"], ["frenado_emergencia", "Frenado de emergencia"],
      ["punto_ciego", "Alerta de punto ciego"], ["crucero_adaptativo", "Crucero adaptativo"], ["quemacocos", "Quemacocos o techo solar"], ["piel", "Asientos de piel"], ["pantalla10", 'Pantalla de 10" o más']] },
  { id: "prioridad", tipo: "varios", max: 3, ordenada: true, titulo: "¿Qué es lo que más te importa?", ayuda: "Elige hasta 3, en orden: la primera que toques pesa más.",
    opciones: [["precio", "Gastar menos"], ["potencia", "Potencia"], ["aceleracion", "Aceleración"], ["consumo", "Gastar menos gasolina"], ["espacio", "Espacio y cajuela"],
      ["seguridad", "Seguridad"], ["equipo", "Tecnología y equipo"], ["ligereza", "Que sea ligero"]] },
  { id: "anio", tipo: "uno", titulo: "¿De qué año modelo?", ayuda: "Cuando se venden dos años del mismo modelo, salen los dos." },
  // El presupuesto va al final: así la barra empieza en el carro más barato que cumple con todo lo demás.
  { id: "presupuesto", tipo: "rango", titulo: "¿Cuánto es lo máximo que quieres gastar?", ayuda: "Precio de lista. La barra va del carro más barato que cumple con todo lo que contestaste hasta sin límite." },
];

// Opciones que salen de los datos (tipos, combustibles, marcas, años), con cuántas versiones hay.
function opcionesDeDatos(id, vs) {
  const cuenta = (fn, orden) => {
    const c = {};
    for (const v of vs) { const k = fn(v); if (k != null) c[k] = (c[k] || 0) + 1; }
    const claves = orden ? [...new Set([...orden, ...Object.keys(c)])] : Object.keys(c).sort();
    return claves.map(k => [k, k, c[k] || 0]);
  };
  if (id === "tipo") return cuenta(v => valor(v.carroceria), ORDEN_TIPOS);
  if (id === "combustible") return cuenta(familiaCombustible, ["Gasolina", "Híbrido", "Híbrido conectable", "Eléctrico", "Diésel"]);
  if (id === "marca") return cuenta(v => v.marca);
  if (id === "anio") return cuenta(v => (typeof v.anio_modelo === "number" ? String(v.anio_modelo) : null)).reverse();
  return null;
}

// ---------- 7. ¿Cumple lo que pediste? ----------
// Devuelve { estado: "si" | "duda" | "no", razones: [...] }.
// "duda" = no falla en nada, pero la marca no publica algo que preguntaste.
function cumple(v, r) {
  if (enPausa(v)) return { estado: "no", razones: ["Ya no se vende en agencia."] };
  const no = [], duda = [];
  const revisa = (ok, sinDato, textoNo, textoDuda) => { if (sinDato) duda.push(textoDuda); else if (!ok) no.push(textoNo); };
  const p = num(v.precio_lista_mxn);
  if (r.presupuesto) revisa(p <= r.presupuesto, p == null, `Cuesta ${p != null ? pesos(p) : ""}, más que tu presupuesto.`, "La marca no publica el precio.");
  if (r.tipo?.length) revisa(r.tipo.includes(valor(v.carroceria)), esND(v.carroceria), `Es ${valor(v.carroceria)}.`, "La marca no dice el tipo de carrocería.");
  if (r.combustible?.length) revisa(r.combustible.includes(familiaCombustible(v)), esND(v.combustible), `Usa ${familiaCombustible(v)?.toLowerCase()}.`, "La marca no dice el combustible.");
  if (r.marca?.length && !r.marca.includes(v.marca)) no.push(`Es ${v.marca}.`);
  if (r.pasajeros) revisa(num(v.pasajeros) >= Number(r.pasajeros), num(v.pasajeros) == null, `Es para ${num(v.pasajeros)} personas.`, "La marca no publica para cuántas personas es.");
  if (r.transmision?.length) revisa(r.transmision.includes(familiaTransmision(v)), esND(v.transmision), `Es ${familiaTransmision(v)?.toLowerCase()}.`, "La marca no dice la transmisión.");
  if (r.traccion?.length) revisa(r.traccion.includes(familiaTraccion(v)), !familiaTraccion(v), `Tracción ${familiaTraccion(v)?.toLowerCase()}.`, "La marca no dice la tracción.");
  if (r.anio && String(v.anio_modelo) !== r.anio) no.push(`Es modelo ${v.anio_modelo}.`);
  for (const d of r.deportivo || []) {
    if (d === "hp300") revisa(num(v.potencia_hp) > 300, num(v.potencia_hp) == null, `Tiene ${num(v.potencia_hp)} hp.`, "La marca no publica la potencia.");
    if (d === "acel5") revisa(num(v.aceleracion_0_100_s) < 5, num(v.aceleracion_0_100_s) == null, `Hace 0 a 100 en ${segundos(num(v.aceleracion_0_100_s) || 0)} s.`, "La marca no publica el 0 a 100.");
    if (d === "ligero") revisa(num(v.peso_kg) < 1400, num(v.peso_kg) == null, `Pesa ${miles(num(v.peso_kg) || 0)} kg.`, "La marca no publica el peso.");
    if (d === "manual") revisa(esManual(v), esND(v.transmision), "No es manual.", "La marca no dice la transmisión.");
    if (d === "trasera") revisa(familiaTraccion(v) === "Trasera", !familiaTraccion(v), "No es de tracción trasera.", "La marca no dice la tracción.");
  }
  const nombreEquipo = Object.fromEntries(PREGUNTAS.find(q => q.id === "equipo").opciones);
  for (const e of r.equipo || []) {
    const n = nombreEquipo[e];
    if (e === "piel") revisa(/piel/i.test(valor(v.vestiduras) || ""), esND(v.vestiduras), "No trae asientos de piel.", "La marca no dice las vestiduras.");
    else if (e === "pantalla10") revisa(num(v.pantalla_pulg) >= 10, num(v.pantalla_pulg) == null, `Su pantalla es de ${num(v.pantalla_pulg)}".`, "La marca no publica el tamaño de pantalla.");
    else revisa(tiene(v[e]), esND(v[e]), `${n}: ${valor(v[e]) === "No aparece" ? "no aparece en la ficha" : valor(v[e])?.toLowerCase()}.`, `${n}: la marca no lo publica.`);
  }
  if (no.length) return { estado: "no", razones: no };
  if (duda.length) return { estado: "duda", razones: duda };
  return { estado: "si", razones: [] };
}

// ---------- 8. Puntaje para ordenar el top ----------
// Cada criterio compara al carro contra los demás que cumplen: 100 = el mejor, 0 = el peor.
// Si la marca no publica el dato, ese criterio cuenta 0 y se avisa.
const contar = (v, campos) => {
  const ds = campos.map(c => v[c]);
  return ds.every(esND) ? null : ds.filter(tiene).length;
};
const CRITERIOS = {
  precio: { texto: "precio", mejor: "menor", leer: v => num(v.precio_lista_mxn), mostrar: pesos },
  potencia: { texto: "potencia", mejor: "mayor", leer: v => num(v.potencia_hp), mostrar: n => n + " hp" },
  aceleracion: { texto: "aceleración", mejor: "menor", leer: v => num(v.aceleracion_0_100_s), mostrar: n => segundos(n) + " s de 0 a 100" },
  consumo: { texto: "rendimiento", mejor: "mayor", leer: v => num(v.rendimiento_combinado_kml), mostrar: n => n + " km/l" },
  consumo_ciudad: { texto: "rendimiento en ciudad", mejor: "mayor", leer: v => num(v.rendimiento_ciudad_kml), mostrar: n => n + " km/l en ciudad" },
  consumo_carretera: { texto: "rendimiento en carretera", mejor: "mayor", leer: v => num(v.rendimiento_carretera_kml), mostrar: n => n + " km/l en carretera" },
  espacio: { texto: "cajuela", mejor: "mayor", leer: v => num(v.cajuela_l), mostrar: n => n + " L de cajuela" },
  pasajeros: { texto: "pasajeros", mejor: "mayor", leer: v => num(v.pasajeros), mostrar: n => n + " pasajeros" },
  seguridad: { texto: "seguridad", mejor: "mayor", leer: v => contar(v, ["frenado_emergencia", "camara", "punto_ciego", "crucero_adaptativo"]), mostrar: n => n + " de 4 (frenado de emergencia, cámara, punto ciego, crucero adaptativo)" },
  equipo: { texto: "tecnología y equipo", mejor: "mayor", leer: v => contar(v, ["carplay", "android_auto", "quemacocos"]), mostrar: n => n + " de 3 (CarPlay, Android Auto, quemacocos)" },
  ligereza: { texto: "peso", mejor: "menor", leer: v => num(v.peso_kg), mostrar: n => miles(n) + " kg" },
  peso_potencia: { texto: "peso por caballo", mejor: "menor", leer: v => (num(v.peso_kg) && num(v.potencia_hp) ? num(v.peso_kg) / num(v.potencia_hp) : null), mostrar: n => n.toFixed(1) + " kg por hp" },
  compacto: { texto: "tamaño", mejor: "menor", leer: v => num(v.largo_mm), mostrar: n => miles(n) + " mm de largo" },
  integral: { texto: "tracción integral", mejor: "mayor", leer: v => (familiaTraccion(v) ? (familiaTraccion(v) === "Integral" ? 1 : 0) : null), mostrar: n => (n ? "tracción integral" : "sin tracción integral") },
  vmax: { texto: "velocidad máxima", mejor: "mayor", leer: v => num(v.velocidad_max_kmh), mostrar: n => n + " km/h de velocidad máxima" },
};
// Qué criterios suma cada uso (pesan menos que tus prioridades).
const USOS = {
  ciudad: ["consumo_ciudad", "compacto"], carretera: ["consumo_carretera", "seguridad"], familia: ["pasajeros", "espacio", "seguridad"],
  trabajo: ["espacio"], terraceria: ["integral"], diversion: ["peso_potencia", "aceleracion"], pista: ["potencia", "aceleracion", "vmax"],
};
function pesosCriterios(r) {
  const w = {};
  (r.prioridad || []).forEach((c, i) => { w[c] = (w[c] || 0) + [3, 2, 1][i]; });
  for (const u of r.uso || []) for (const c of USOS[u] || []) w[c] = (w[c] || 0) + 0.75;
  if (!Object.keys(w).length) w.precio = 1;
  return w;
}
// Devuelve [{ v, puntos (0-100), detalle: [{ criterio, peso, valor, lugar, de }], faltan: [...] }] ordenado.
function puntuar(vs, r) {
  const w = pesosCriterios(r);
  const total = Object.values(w).reduce((a, b) => a + b, 0);
  const res = vs.map(v => ({ v, puntos: 0, detalle: [], faltan: [] }));
  for (const [c, peso] of Object.entries(w)) {
    const k = CRITERIOS[c];
    const vals = res.map(x => k.leer(x.v));
    const nums = vals.filter(x => x != null);
    const min = Math.min(...nums), max = Math.max(...nums);
    const orden = [...new Set(nums)].sort((a, b) => (k.mejor === "menor" ? a - b : b - a));
    res.forEach((x, i) => {
      const val = vals[i];
      if (val == null) { x.faltan.push(k.texto); return; }
      const rel = max === min ? 1 : k.mejor === "menor" ? (max - val) / (max - min) : (val - min) / (max - min);
      x.puntos += (rel * peso) / total;
      x.detalle.push({ criterio: c, peso, valor: val, lugar: orden.indexOf(val) + 1, de: orden.length });
    });
  }
  res.forEach(x => { x.puntos = Math.round(x.puntos * 100); x.detalle.sort((a, b) => b.peso - a.peso); });
  return res.sort((a, b) => b.puntos - a.puntos || (num(a.v.precio_lista_mxn) ?? 1e12) - (num(b.v.precio_lista_mxn) ?? 1e12));
}

// ---------- 9. Referencias [1], [2]... a las fuentes ----------
function crearReferencias(datos) {
  const orden = [];
  return {
    marca(d) {
      if (esND(d) || !d.fuente || !datos.fuentes[d.fuente]) return "";
      if (!orden.includes(d.fuente)) orden.push(d.fuente);
      const n = orden.indexOf(d.fuente) + 1;
      return `<sup><a class="ref" href="#fuente-${n}" data-ref="fuente-${n}" title="${esc(datos.fuentes[d.fuente].titulo)}">[${n}]</a></sup>`;
    },
    marcaClave(clave) { return this.marca({ valor: 1, fuente: clave }); },
    lista() {
      return orden.length ? `<ol class="fuentes">${orden.map((c, i) => {
        const f = datos.fuentes[c];
        return `<li id="fuente-${i + 1}"><a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.titulo)}</a> <span class="nota">consultado ${esc(f.consultado)}</span></li>`;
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
