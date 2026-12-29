// 12 perfiles fijos con reglas de lo que nunca debe salir en su top 5.
// Córrelo cada vez que cambies pesos, reglas o datos:  node herramientas/pruebas.js
// (con --ver enseña el top 5 de cada perfil). Si algo falla, termina con error.
const fs = require("fs"), path = require("path"), vm = require("vm");
const raiz = path.join(__dirname, "..");
const caja = { window: {}, console, localStorage: { getItem: () => null, setItem() {} } }; vm.createContext(caja);
vm.runInContext(fs.readFileSync(path.join(raiz, "js/comun.js"), "utf8") + `;Object.assign(globalThis, { cumple, puntuar, confianzaTop, num, valor, familiaCombustible, familiaTraccion, esManual, nombreVersion, enPausa, seccionesDe, puntajeBusqueda, marcaQueFalta, CRITERIOS });`, caja);
const { cumple, puntuar, confianzaTop, num, valor, familiaCombustible, familiaTraccion, esManual, nombreVersion, enPausa, puntajeBusqueda, marcaQueFalta, CRITERIOS } = caja;
const ix = JSON.parse(fs.readFileSync(path.join(raiz, "data/indice.json"), "utf8"));
const VS = ix.versiones.map(([b, vals]) => { const v = { ...b }; ix.campos.forEach((c, i) => { const x = vals[i]; v[c] = x == null ? { valor: "N/D" } : Array.isArray(x) ? { valor: x[0], unidad: x[1] } : { valor: x }; }); return v; });
const VENTA = VS.filter(v => !enPausa(v));
const forma = v => valor(v.carroceria), precio = v => num(v.precio_lista_mxn), pago = { modo: "contado" };
const NO = (...f) => [v => f.includes(forma(v)), "forma " + f.join("/")], CARO = n => [v => precio(v) > n, "más de $" + n.toLocaleString("es-MX")];

const PERFILES = [
  { n: "Primer carro", r: { uso: ["primero"], presupuesto: 400000, prioridad: ["precio", "consumo", "seguridad"] }, nunca: [NO("Pickup", "Van", "Coupé", "Convertible"), CARO(400000)] },
  { n: "Familia de 7", r: { uso: ["familia"], pasajeros: "7", prioridad: ["espacio", "seguridad"] }, nunca: [[v => num(v.pasajeros) < 7, "menos de 7 lugares"], NO("Sedán", "Hatchback", "Coupé", "Convertible", "Pickup")] },
  { n: "Plataformas (Uber, DiDi)", r: { uso: ["plataformas"], presupuesto: 450000, km: "800", prioridad: ["consumo", "precio"] }, nunca: [NO("Pickup", "Coupé", "Convertible"), CARO(450000)] },
  { n: "Obra y carga pesada", r: { uso: ["trabajo"], carga: ["pesada"], prioridad: ["precio"] }, nunca: [NO("Sedán", "Hatchback", "Coupé", "Convertible", "SUV", "Van")] },
  { n: "Pista, manual, $900,000", r: { uso: ["pista"], manejo: "deportivo", transmision: ["Manual"], presupuesto: 900000, prioridad: ["aceleracion", "potencia"] }, nunca: [NO("Van", "Pickup"), [v => !esManual(v), "automático"], [v => num(v.potencia_hp) < 150, "menos de 150 hp"]] },
  { n: "Pista sin límite", r: { uso: ["pista"], prioridad: ["potencia", "aceleracion"] }, nunca: [NO("Van", "Pickup"), [v => num(v.potencia_hp) < 300, "menos de 300 hp"]] },
  { n: "Eléctrico para la ciudad", r: { uso: ["ciudad"], combustible: ["Eléctrico"], cargador: "si", presupuesto: 900000, prioridad: ["precio", "consumo"] }, nunca: [[v => familiaCombustible(v) !== "Eléctrico", "no es eléctrico"], NO("Van", "Pickup")] },
  { n: "Carretera", r: { uso: ["carretera"], km: "800", presupuesto: 700000, prioridad: ["seguridad", "consumo"] }, nunca: [NO("Van", "Pickup", "Convertible"), CARO(700000)] },
  { n: "Brecha y 4x4", r: { caminos: ["4x4"], prioridad: ["precio"] }, nunca: [NO("Sedán", "Hatchback", "Coupé", "Convertible", "Van"), [v => familiaTraccion(v) !== "Integral", "sin tracción integral"]] },
  { n: "Ciudad y estacionamiento apretado", r: { uso: ["ciudad"], estacionar: "apretado", presupuesto: 500000, prioridad: ["consumo"] }, nunca: [NO("Van", "Pickup"), [v => num(v.largo_mm) > 4700, "más de 4.70 m"]] },
  { n: "Niños con silla", r: { uso: ["familia"], pasajeros: "4", atras: "silla", presupuesto: 600000, prioridad: ["seguridad", "espacio"] }, nunca: [NO("Coupé", "Convertible", "Pickup")] },
  { n: "Gastar lo menos posible, sin enchufe", r: { uso: ["ciudad"], cargador: "no", km: "450", manejo: "economico", prioridad: ["consumo"] }, nunca: [[v => familiaCombustible(v) === "Eléctrico", "eléctrico sin cargador"], NO("Van", "Pickup", "Coupé", "Convertible"), [v => num(v.rendimiento_combinado_kml) < 18, "menos de 18 km/l"]] },
];
let fallas = 0;
const falla = t => { fallas++; console.log("  ✕ " + t); };
for (const p of PERFILES) {
  const r = { pago, flex: {}, ...p.r }, si = VENTA.filter(v => cumple(v, r).estado === "si"), todos = puntuar(si, r), vistos = new Set();
  const top = todos.filter(x => { const k = x.v.marca + x.v.modelo; return vistos.has(k) ? false : vistos.add(k); }).slice(0, 5);
  const conf = confianzaTop(top, todos.usado);
  console.log(`${p.n}: ${si.length} versiones, confianza ${conf?.nivel ?? "—"} (${conf?.pct ?? 0}%)${todos.usado.cambios.map(c => ` · ${CRITERIOS[c.de].texto} → ${c.a ? CRITERIOS[c.a].texto : "se quita"} (${c.con}%)`).join("")}`);
  if (process.argv.includes("--ver")) top.forEach((x, i) => console.log(`   ${i + 1}. ${nombreVersion(x.v)} · ${forma(x.v)} · $${precio(x.v)?.toLocaleString("es-MX")} · ${x.puntos}`));
  if (top.length < 3) falla("salen menos de 3 carros");
  for (const x of top) for (const [malo, que] of p.nunca) if (malo(x.v)) falla(`${nombreVersion(x.v)}: ${que}`);
}
// Otras reglas que ya fallaron una vez.
const exige = (ok, t) => { if (!ok) falla(t); };
exige(!VENTA.some(v => /teramont|terramar/i.test(v.modelo) && puntajeBusqueda(v, "ram") > 0), "«ram» encuentra Teramont o Terramar");
exige(marcaQueFalta("tesla") === "Tesla" && marcaQueFalta("mg 5") === "MG" && marcaQueFalta("ram 1200") == null && marcaQueFalta("suzuki swift") == null && marcaQueFalta("rav4") == null, "marcas que faltan");
exige(!VS.some(v => forma(v) == null), "hay versiones sin carrocería"); exige(!VS.some(v => familiaCombustible(v) == null), "hay versiones sin combustible");
exige(!VS.some(v => { const n = nombreVersion(v).toLowerCase().split(" "); return /type s type s|mazda mazda/.test(n.join(" ")); }), "nombres con palabras repetidas");
console.log(fallas ? `\n${fallas} fallas` : "\nLos 12 perfiles pasan."); process.exit(fallas ? 1 : 0);
