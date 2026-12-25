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
async function cargarIndice() {
  let ix = window.INDICE_INCRUSTADO;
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
  return { actualizado: ix.actualizado, nota: ix.nota, n_fuentes: ix.n_fuentes, versiones };
}
const FICHAS_LISTAS = new Map(), FICHAS_PEDIDAS = new Map();
const fichaLista = mid => FICHAS_LISTAS.get(mid) || null;
function cargarFicha(mid) {
  if (FICHAS_LISTAS.has(mid)) return Promise.resolve(FICHAS_LISTAS.get(mid));
  if (!FICHAS_PEDIDAS.has(mid)) {
    const p = (window.FICHAS_INCRUSTADAS ? Promise.resolve(window.FICHAS_INCRUSTADAS[mid])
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
    opciones: [["precio", "Que sea barato", ""], ["consumo", "Que gaste poca gasolina", ""], ["seguridad", "Seguridad", "Frenado de emergencia, cámara, punto ciego y crucero."], ["espacio", "Cajuela grande", ""],
      ["potencia", "Potencia", ""], ["aceleracion", "Aceleración", "Solo cuenta en carros que publican su 0 a 100."], ["equipo", "Tecnología y equipo", "CarPlay, Android Auto y quemacocos."],
      ["pasajeros", "Que quepan muchos", "Más asientos."], ["compacto", "Fácil de estacionar", "Que sea corto."]] },
  { id: "detalle", tipo: "texto", titulo: "¿Hay algún detalle que te importe mucho?", ayuda: "Escríbelo como lo dirías. Lo que podamos revisar con los datos de las marcas sube en tu top a los carros que lo tienen. Lo demás te lo recordamos para que lo preguntes en la agencia.",
    ejemplo: "Ej.: que tenga CarPlay y quemacocos, que no sea diésel, cajuela grande para la carriola" },
  { id: "marca", tipo: "varios", titulo: "¿Solo te interesan ciertas marcas?", ayuda: "Si no marcas ninguna, entran todas. Si marcas alguna, solo salen esas." },
  // El dinero va al final: así arranca en el carro más barato que cumple con todo lo demás.
  { id: "presupuesto", tipo: "pago", titulo: "¿Cómo lo vas a pagar?", ayuda: "De contado pones lo máximo que quieres gastar. A crédito pones tu enganche y la mensualidad que puedes pagar, y calculamos hasta cuánto te alcanza." },
];

// ---------- El detalle que escribes con tus palabras ----------
// Cada detalle: [clave, cómo se escribe, nombre, qué tiene el carro (1 sí, 0 no, null sin dato)].
const siNo = d => (esND(d) ? null : tiene(d) ? 1 : 0);
const DETALLES = [
  ["carplay", /car ?play|iphone/, "Apple CarPlay", v => siNo(v.carplay)],
  ["android_auto", /android/, "Android Auto", v => siNo(v.android_auto)],
  ["camara", /c[aá]mara|reversa/, "Cámara de reversa", v => siNo(v.camara)],
  ["frenado_emergencia", /fren(e|a|ado)? (de emergencia|autom[aá]tic|sol[oa])/, "Frenado de emergencia", v => siNo(v.frenado_emergencia)],
  ["punto_ciego", /punto ciego/, "Alerta de punto ciego", v => siNo(v.punto_ciego)],
  ["crucero_adaptativo", /crucero|cruise/, "Crucero adaptativo", v => siNo(v.crucero_adaptativo)],
  ["quemacocos", /quemacocos|techo (solar|panor[aá]mico|corredizo)|sunroof/, "Quemacocos o techo solar", v => siNo(v.quemacocos)],
  ["piel", /piel|cuero/, "Asientos de piel", v => (esND(v.vestiduras) ? null : /piel/i.test(valor(v.vestiduras)) ? 1 : 0)],
  ["pantalla", /pantalla (grande|de 1\d)/, 'Pantalla de 10" o más', v => (num(v.pantalla_pulg) == null ? null : num(v.pantalla_pulg) >= 10 ? 1 : 0)],
  ["manual", /\bmanual|est[aá]ndar|clutch/, "Transmisión manual", v => (esND(v.transmision) ? null : esManual(v) ? 1 : 0)],
  ["automatico", /autom[aá]tic/, "Transmisión automática", v => (esND(v.transmision) ? null : esManual(v) ? 0 : 1)],
  ["hibrido", /h[ií]brid/, "Híbrido", v => (esND(v.combustible) ? null : /^H[ií]brido/.test(familiaCombustible(v)) ? 1 : 0)],
  ["electrico", /el[eé]ctric/, "Eléctrico", v => (esND(v.combustible) ? null : familiaCombustible(v) === "Eléctrico" ? 1 : 0)],
  ["diesel", /di[eé]sel/, "Diésel", v => (esND(v.combustible) ? null : familiaCombustible(v) === "Diésel" ? 1 : 0)],
  ["integral", /4x4|awd|4wd|integral|doble tracci[oó]n/, "Tracción integral o 4x4", v => (familiaTraccion(v) ? (familiaTraccion(v) === "Integral" ? 1 : 0) : null)],
  ["trasera", /tracci[oó]n trasera|rwd/, "Tracción trasera", v => (familiaTraccion(v) ? (familiaTraccion(v) === "Trasera" ? 1 : 0) : null)],
  ["tercera", /tercera fila|(7|siete|8|ocho) (pasajeros|lugares|asientos|personas)/, "Tercera fila", v => (num(v.pasajeros) == null ? null : num(v.pasajeros) >= 7 ? 1 : 0)],
  // Estos no son «lo tiene o no»: suben un criterio del top.
  ["cajuela", /cajuela|maleter|carriola|espacio atr[aá]s/, "Cajuela grande", null, "espacio"],
  ["consumo", /gast(e|a) poc|rend(imiento|ir)|econ[oó]mic|gasolina barat/, "Que gaste poco", null, "consumo"],
  ["potencia", /potencia|potente|fuerza|r[aá]pid|acelere|caballos|hp\b/, "Potencia", null, "potencia"],
  ["seguridad", /seguridad|bolsas de aire|airbag|muy seguro/, "Seguridad", null, "seguridad"],
  ["compacto", /estacionar|compacto/, "Fácil de estacionar", null, "compacto"],
  ["barato", /barat|econ[oó]mico de precio|no (muy )?caro|precio/, "Precio bajo", null, "precio"],
];
// Lee lo que escribiste. «no quiero diésel» o «sin quemacocos» cuentan como que NO lo quieres.
// Devuelve [{ clave, nombre, quiere, leer, criterio }] y también las marcas que nombraste.
function leerDetalle(texto) {
  const out = [];
  const t = sinAcentos(texto || "");
  if (!t.trim()) return out;
  for (const frase of t.split(/[,.;\n]|\by\b|\bpero\b|\bo\b/)) {
    const no = /\b(no|sin|nada de|evitar|odio)\b/.test(frase);
    for (const [clave, re, nombre, leer, criterio] of DETALLES) {
      const reSin = new RegExp(sinAcentos(re.source), "i");
      if (reSin.test(frase) && !out.some(x => x.clave === clave)) out.push({ clave, nombre, quiere: !no, leer, criterio });
    }
  }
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
  if (r.presupuesto) revisa(p <= r.presupuesto, p == null, `Cuesta ${p != null ? pesos(p) : ""}, más que tu presupuesto.`, "La marca no publica el precio.");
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
  if (!exige("tipo")) for (const [formas, motivo] of formasQueSirven(r))
    revisa(formas.includes(valor(v.carroceria)), esND(v.carroceria), `Es ${valor(v.carroceria)}: ${motivo}`, "La marca no dice el tipo de carrocería.");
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

// [formas que sirven, por qué]. Un carro tiene que cumplir con todas.
function formasQueSirven(r) {
  const out = [], caminos = r.caminos || [], carga = r.carga || [];
  if (caminos.includes("terraceria") || caminos.includes("4x4")) out.push([["SUV", "Pickup"], "para terracería seguido o brechas solo sirven SUVs y pickups."]);
  if (carga.includes("pesada") && carga.includes("volumen")) out.push([["Pickup", "Van"], "para carga pesada y paquetería sirven pickups y vans."]);
  else if (carga.includes("pesada")) out.push([["Pickup"], "para carga pesada ocupas una pickup."]);
  else if (carga.includes("volumen")) out.push([["Van", "Pickup"], "para mucha mercancía ocupas una van o una pickup."]);
  if (pideAtras(r) && ATRAS_ADULTOS.includes(r.atras)) out.push([["Sedán", "Hatchback", "SUV", "Pickup", "Van"], r.atras === "silla" ? "con 2 puertas es muy difícil subir a niños con silla." : "atrás no caben bien los adultos."]);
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
const CRITERIOS = {
  // El precio se compara en escala logarítmica: de $300 mil a $600 mil pesa igual que de $1.5 a $3 millones.
  precio: { texto: "precio", mejor: "menor", leer: v => num(v.precio_lista_mxn), mostrar: pesos, escala: Math.log },
  potencia: { texto: "potencia", mejor: "mayor", leer: v => num(v.potencia_hp), mostrar: n => n + " hp" },
  aceleracion: { texto: "aceleración", mejor: "menor", leer: v => num(v.aceleracion_0_100_s), mostrar: n => segundos(n) + " s de 0 a 100" },
  consumo: { texto: "rendimiento", mejor: "mayor", leer: v => num(v.rendimiento_combinado_kml), mostrar: n => n + " km/l" },
  consumo_ciudad: { texto: "rendimiento en ciudad", mejor: "mayor", leer: v => num(v.rendimiento_ciudad_kml), mostrar: n => n + " km/l en ciudad" },
  consumo_carretera: { texto: "rendimiento en carretera", mejor: "mayor", leer: v => num(v.rendimiento_carretera_kml), mostrar: n => n + " km/l en carretera" },
  espacio: { texto: "cajuela", mejor: "mayor", leer: v => num(v.cajuela_l), mostrar: n => n + " L de cajuela" },
  pasajeros: { texto: "pasajeros", mejor: "mayor", leer: v => num(v.pasajeros), mostrar: n => n + " pasajeros" },
  seguridad: { texto: "seguridad", mejor: "mayor", leer: v => contar(v, ["frenado_emergencia", "camara", "punto_ciego", "crucero_adaptativo"]), mostrar: n => `trae ${n} de 4 ayudas (frenado de emergencia, cámara, punto ciego y crucero adaptativo)` },
  equipo: { texto: "tecnología y equipo", mejor: "mayor", leer: v => contar(v, ["carplay", "android_auto", "quemacocos"]), mostrar: n => `trae ${n} de 3 (CarPlay, Android Auto y quemacocos)` },
  ligereza: { texto: "peso", mejor: "menor", leer: v => num(v.peso_kg), mostrar: n => miles(n) + " kg" },
  peso_potencia: { texto: "peso por caballo", mejor: "menor", leer: v => (num(v.peso_kg) && num(v.potencia_hp) ? num(v.peso_kg) / num(v.potencia_hp) : null), mostrar: n => n.toFixed(1) + " kg por hp" },
  compacto: { texto: "tamaño", mejor: "menor", leer: v => num(v.largo_mm), mostrar: n => miles(n) + " mm de largo" },
  integral: { texto: "tracción integral", mejor: "mayor", leer: v => (familiaTraccion(v) ? (familiaTraccion(v) === "Integral" ? 1 : 0) : null), mostrar: n => (n ? "tracción integral" : "sin tracción integral") },
  forma: { texto: "forma", sinLugar: true, mejor: "mayor", leer: v => ({ "Coupé": 1, "Convertible": 1, "Hatchback": 0.5, "Sedán": 0.5, "SUV": 0.15, "Pickup": 0, "Van": 0 })[valor(v.carroceria)] ?? null,
    mostrar: n => (n >= 1 ? "coupé o convertible, de deportivo" : n >= 0.5 ? "sedán o hatchback, bajito" : "no es de forma deportiva") },
  pref_tipo: { texto: "forma de carro", sinLugar: true, mejor: "mayor", leer: (v, r) => (esND(v.carroceria) ? null : r.tipo.includes(valor(v.carroceria)) ? 1 : 0), mostrar: n => (n ? "la que prefieres" : "no es la que prefieres") },
  pref_transmision: { texto: "transmisión", sinLugar: true, mejor: "mayor", leer: (v, r) => (esND(v.transmision) ? null : r.transmision.includes(familiaTransmision(v)) ? 1 : 0), mostrar: n => (n ? "la que prefieres" : "no es la que prefieres") },
  pref_combustible: { texto: "combustible", sinLugar: true, mejor: "mayor", leer: (v, r) => (esND(v.combustible) ? null : r.combustible.includes(familiaCombustible(v)) ? 1 : 0), mostrar: n => (n ? "la que prefieres" : "no es la que prefieres") },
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
  for (const d of ds) if (d.criterio && d.quiere) suma(d.criterio, 2);
  // Lo que marcaste como «lo prefiero, pero no descarto»: suma puntos al que lo cumple.
  for (const id of ["tipo", "transmision", "combustible", "traccion"]) if (r.flex?.[id] && r[id]?.length) w["pref_" + id] = 2.5;
  // Sin límite de precio, el precio cuenta poquito: entre dos carros que te sirven igual, sube el que cuesta menos.
  if (!r.presupuesto && !w.precio) suma("precio", Object.keys(w).length ? 0.75 : 1);
  return w;
}
// Devuelve [{ v, puntos (0-100), detalle: [{ criterio, peso, valor, lugar, de }], faltan: [...] }] ordenado.
function puntuar(vs, r) {
  const w = pesosCriterios(r);
  const total = Object.values(w).reduce((a, b) => a + b, 0);
  const res = vs.map(v => ({ v, puntos: 0, detalle: [], faltan: [] }));
  for (const [c, peso] of Object.entries(w)) {
    const k = CRITERIOS[c];
    const vals = res.map(x => k.leer(x.v, r));
    const f = k.escala || (x => x);
    const nums = vals.filter(x => x != null);
    const fn = nums.map(f), fmin = Math.min(...fn), fmax = Math.max(...fn);
    const min = Math.min(...nums), max = Math.max(...nums);
    const orden = [...new Set(nums)].sort((a, b) => (k.mejor === "menor" ? a - b : b - a));
    res.forEach((x, i) => {
      const val = vals[i];
      // Sin dato no se castiga ni se premia: cuenta como término medio, y se avisa.
      if (val == null) { x.faltan.push(k.texto); x.puntos += (0.5 * peso) / total; return; }
      const fv = f(val), rel = fmax === fmin ? 1 : k.mejor === "menor" ? (fmax - fv) / (fmax - fmin) : (fv - fmin) / (fmax - fmin);
      x.puntos += (rel * peso) / total;
      x.detalle.push({ criterio: c, peso, valor: val, lugar: orden.indexOf(val) + 1, de: orden.length });
    });
  }
  res.forEach(x => { x.puntos = Math.round(x.puntos * 100); x.detalle.sort((a, b) => b.peso - a.peso); });
  return res.sort((a, b) => b.puntos - a.puntos || (num(a.v.precio_lista_mxn) ?? 1e12) - (num(b.v.precio_lista_mxn) ?? 1e12));
}

// Litros de gasolina al mes con tus km a la semana y el rendimiento combinado de la marca.
function litrosMes(v, kmSemana) {
  const r = num(v.rendimiento_combinado_kml);
  return r && kmSemana && familiaCombustible(v) !== "Eléctrico" ? Math.round((Number(kmSemana) * 52 / 12) / r) : null;
}

// ---------- 9. Referencias [1], [2]... a las fuentes ----------
// Con { discreto: true } no se pone el [n] junto a cada dato: la fuente va en una línea
// al final de cada sección (pie) y en la lista completa de abajo.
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
    // Una línea con las fuentes de un grupo de datos: «Fuente: Toyota México: RAV4 HEV 2026».
    pie(ds) {
      const cs = [...new Set(ds.map(fuenteDe).filter(Boolean))];
      cs.forEach(c => { if (!orden.includes(c)) orden.push(c); });
      return cs.length ? `<p class="fuente-pie">${cs.length > 1 ? "Fuentes" : "Fuente"}: ${cs.map(c =>
        `<a href="${esc(datos.fuentes[c].url)}" target="_blank" rel="noopener">${esc(datos.fuentes[c].titulo)}</a>`).join(" · ")}</p>` : "";
    },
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

// ---------- Buscador tolerante ----------
// Encuentra el carro aunque lo escribas como suena o con un error: «thao» → Taos, «corola» → Corolla, «chevy» → Chevrolet.
const APODOS = { vw: "volkswagen", volks: "volkswagen", chevy: "chevrolet", chevi: "chevrolet", mercedes: "mercedes-benz", benz: "mercedes-benz", mb: "mercedes-benz",
  gladiator: "jt", landrover: "land rover", rangerover: "range rover", rr: "range rover", camioneta: "suv", troca: "pickup", troka: "pickup", pick: "pickup",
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
  if (t.length >= 3 && w.includes(t)) return 3;
  if (t.length < 3 || /^\d+$/.test(t)) return 0;
  const st = sonido(t), sw = sonido(w);
  if (st.length < 3) return 0;
  if (sw === st) return 4;
  if (st.length >= 3 && sw.startsWith(st)) return 3;
  const k = t.length >= 7 ? 2 : 1;
  if (distancia(st, sw) <= k || distancia(t, w) <= k) return 2;
  if (t.length >= 4 && (distancia(st, sw.slice(0, st.length)) <= 1)) return 1;
  return 0;
}
const textoBusqueda = v => [v.marca, v.modelo, v.version, typeof v.anio_modelo === "number" ? v.anio_modelo : "", valor(v.carroceria), valor(v.combustible)].join(" ");
// Puntaje de una versión para lo que escribiste: 0 = no sale. Cada palabra que escribas tiene que coincidir con algo.
function puntajeBusqueda(v, q) {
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
