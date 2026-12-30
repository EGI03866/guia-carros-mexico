// 12 perfiles fijos con reglas de lo que nunca debe salir en su top 5.
// Córrelo cada vez que cambies pesos, reglas o datos:  node herramientas/pruebas.js
// (con --ver enseña el top 5 de cada perfil). Si algo falla, termina con error.
const fs = require("fs"), path = require("path"), vm = require("vm");
const raiz = path.join(__dirname, "..");
const caja = { window: {}, console, localStorage: { getItem: () => null, setItem() {} } }; vm.createContext(caja);
vm.runInContext(fs.readFileSync(path.join(raiz, "js/comun.js"), "utf8") + `;Object.assign(globalThis, { datoFila, cumple, puntuar, casiIgual, usaPresupuesto, avisoFoto, confianzaTop, num, valor, familiaCombustible, familiaTraccion, esManual, nombreVersion, enPausa, seccionesDe, puntajeBusqueda, leerBusqueda, fotoCorta, marcaQueFalta, CRITERIOS, cajuelaPara, cajuela3, puntosSeguridad, avisoSeguridad, pruebaMala, pocasBolsas, esLigera, esChasis, costoKm, costosConectable, esConectable, alertas, promoVigente, textoPromo, hoySonora });`, caja);
const { datoFila, cumple, puntuar, casiIgual, usaPresupuesto, avisoFoto, confianzaTop, num, valor, familiaCombustible, familiaTraccion, esManual, nombreVersion, enPausa, puntajeBusqueda, leerBusqueda, fotoCorta, marcaQueFalta, CRITERIOS, cajuelaPara, cajuela3, puntosSeguridad, avisoSeguridad, pruebaMala, pocasBolsas, esLigera, esChasis, costoKm, costosConectable, esConectable, alertas, promoVigente, textoPromo, hoySonora } = caja;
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
// Marcas que ya están: se encuentran por su nombre y ya no salen como faltantes.
for (const [q, m] of [["chirey", "Chirey"], ["chery", "Chirey"], ["geely", "Geely"], ["gwm", "GWM"], ["haval", "GWM"], ["mitsubishi l200", "Mitsubishi"], ["peugeot", "Peugeot"], ["seat ibiza", "SEAT"]])
  exige(marcaQueFalta(q) == null && VENTA.some(v => v.marca === m && puntajeBusqueda(v, q) > 0), "se encuentra " + q);
exige(marcaQueFalta("mercedes") === "Mercedes-Benz", "mercedes sigue faltando");
// Choques: el Tiggo 2 Pro lleva sus 0 estrellas de 2026.
exige(VENTA.filter(v => v.modelo === "Tiggo 2 Pro").every(v => /^0 estrellas/.test(valor(v.latin_ncap)) && avisoSeguridad(v)?.malo), "Tiggo 2 Pro con 0 estrellas");
{ const ex = VENTA.filter(v => v.modelo === "EX30"); exige(ex.length && ex.every(v => /km/.test(valor(datoFila(v, "autonomia_km")))), "Volvo EX30 muestra su rango de km en la ficha y el comparador"); }
exige(marcaQueFalta("tesla") === "Tesla" && marcaQueFalta("mg 5") == null && VENTA.some(v => v.modelo === "MG5" && puntajeBusqueda(v, "mg 5") > 0) && marcaQueFalta("ram 1200") == null && marcaQueFalta("suzuki swift") == null && marcaQueFalta("rav4") == null, "marcas que faltan");
exige(!VS.some(v => forma(v) == null), "hay versiones sin carrocería"); exige(!VS.some(v => familiaCombustible(v) == null), "hay versiones sin combustible");
exige(!VS.some(v => { const n = nombreVersion(v).toLowerCase().split(" "); return /type s type s|mazda mazda|mg mg/.test(n.join(" ")); }), "nombres con palabras repetidas");
// ---------- Casos del segundo borrador ----------
const caso = (n, r) => { r = { pago, flex: {}, ...r }; const ds = VENTA.map(v => [v, cumple(v, r).estado]), l = puntuar(ds.filter(([, e]) => e === "si").map(([v]) => v), r), dudas = ds.filter(([, e]) => e === "duda").map(([v]) => v);
  console.log(`${n}: ${l.length} versiones`); if (process.argv.includes("--ver")) { const s = new Set(); l.filter(x => !s.has(x.v.marca + x.v.modelo) && s.add(x.v.marca + x.v.modelo)).slice(0, 8).forEach((x, i) => console.log(`   ${i + 1}. ${nombreVersion(x.v)} · $${precio(x.v)?.toLocaleString("es-MX")} · ${x.puntos} · ${x.detalle.map(d => d.texto).slice(0, 3).join(" | ")}`)); }
  return { r, l, dudas }; };
{ // 1.1 Con 7 lugares, la cajuela es la de la 3ª fila en uso, y no se mezclan métodos.
  const { r, l } = caso("Familia de 7, $900,000, cajuela", { uso: ["familia"], pasajeros: "7", presupuesto: 900000, prioridad: ["espacio", "seguridad"] });
  for (const x of l) { const d = x.detalle.find(d => d.criterio === "espacio"); if (d) exige(d.valor === cajuela3(x.v) && d.grupo === "Detrás de la 3ª fila", `${nombreVersion(x.v)} compite con ${d.valor} L que no son con la 3ª fila en uso`); }
  const com = l.find(x => x.v.modelo === "Commander"); exige(com && com.detalle.some(d => d.criterio === "espacio" && d.valor === 233), "Commander no usa sus 233 L"); exige(l[0].v.modelo !== "Commander", "gana el Commander");
  const cinco = VENTA.map(v => [v, cajuelaPara(v, { pasajeros: "5" })]).filter(([, c]) => c); exige(cinco.every(([, c]) => ["Detrás de la 2ª fila", "VDA", "SAE"].includes(c.metodo)), "con 5 lugares se cuela otra forma de medir");
}
{ // 1.2 Prueba reciente de 0 a 2 estrellas: baja puntos y se avisa.
  const { l } = caso("Seguridad, $350,000", { presupuesto: 350000, prioridad: ["seguridad"] });
  const y = l.filter(x => /Yaris/.test(x.v.modelo)); exige(y.length && y.every(x => pruebaMala(x.v) && avisoSeguridad(x.v)?.malo), "el Yaris no avisa de sus 2 estrellas");
  for (const x of y) exige(puntosSeguridad(x.v) < puntosSeguridad({ ...x.v, latin_ncap_parecido: { valor: "N/D" } }), "al Yaris no le bajan puntos sus 2 estrellas");
  const s = VENTA.find(v => v.modelo === "Swift"); exige(!pruebaMala(s) && avisoSeguridad(s) && !avisoSeguridad(s).malo, "al Swift le resta la prueba de la generación anterior");
  const fam = caso("Familia, seguridad", { uso: ["familia"], prioridad: ["seguridad"] }), pri = fam.l.findIndex(x => pocasBolsas(x.v)); exige(pri > 0 && fam.l.slice(pri).every(x => pocasBolsas(x.v)), "hay carros de 2 bolsas de aire antes del final"); exige(fam.l.filter(x => pocasBolsas(x.v)).every(x => alertas(x.v, fam.r).some(a => /al final/.test(a.texto))), "no se explica por qué van al final");
}
{ // 1.3 Con carga pesada mandan los kilos, no los caballos.
  const { l } = caso("Carga pesada, $700,000", { uso: ["trabajo"], carga: ["pesada"], presupuesto: 700000, prioridad: ["potencia"] });
  const kg = v => num(v.carga_util_kg), normales = l.filter(x => kg(x.v) != null && !esChasis(x.v)); exige(normales.every((x, i) => !i || kg(normales[i - 1].v) >= kg(x.v)), "no van de más a menos carga útil");
  const liga = l.findIndex(x => esLigera(x.v)), top5 = l.slice(0, 15); exige(liga > 0 && !top5.some(x => esLigera(x.v)), "una pickup ligera sale entre las primeras");
  const sinDato = l.filter(x => kg(x.v) == null), pl = sinDato.findIndex(x => esLigera(x.v)); exige(pl < 0 || sinDato.slice(pl).every(x => esLigera(x.v)), "sin el dato, una ligera va antes que una de trabajo");
}
{ const { l } = caso("Pista manual, $900,000", { uso: ["pista"], transmision: ["Manual"], presupuesto: 900000, prioridad: ["potencia"] }); exige(l.length && !l.some(x => ["Van", "Pickup"].includes(forma(x.v))), "salen vans o pickups para pista"); }
{ // 1.4 Lo que no publica precio no se sugiere si ese modelo ya rebasa el presupuesto.
  const { l, dudas } = caso("Coupé, $700,000", { tipo: ["Coupé"], presupuesto: 700000 }); exige(!l.some(x => precio(x.v) > 700000), "se pasa del presupuesto"); exige(!dudas.some(v => num(v.precio_minimo_mxn) > 700000), "sugiere por confirmar algo que rebasa el presupuesto");
  exige(cumple({ ...VENTA.find(v => v.modelo === "Nissan Z" || v.modelo === "Z"), precio_lista_mxn: { valor: "N/D" }, precio_minimo_mxn: { valor: 1380100 } }, { pago, presupuesto: 700000 }).estado === "no", "un Z sin precio se queda como por confirmar");
}
{ // 1.5 Un conectable no gana sin contar la electricidad.
  const base = { uso: ["ciudad"], prioridad: ["consumo"], combustible: ["Híbrido", "Híbrido conectable"] }, sin = caso("Ahorro, híbridos, sin decir si hay enchufe", base), con = caso("Ahorro, híbridos, con enchufe", { ...base, cargador: "si" });
  for (const x of sin.l.filter(x => esConectable(x.v))) { const d = x.detalle.find(d => d.criterio.startsWith("consumo")); if (d) exige(valor(x.v.rendimiento_modo), `${nombreVersion(x.v)} compite con un km/l que no se sabe en qué modo es`); }
  for (const x of con.l.filter(x => esConectable(x.v))) { const d = x.detalle.find(d => d.criterio.startsWith("consumo")); if (d) exige(costosConectable(x.v).cargado > 0 && d.valor >= costosConectable(x.v).cargado, `${nombreVersion(x.v)} no cuenta la electricidad`); }
  const cx = VENTA.find(v => v.modelo === "CX-90 PHEV"); exige(costoKm(cx) == null, "la CX-90 PHEV vuelve a costar $0.78 por km");
}
{ // 2.1 Promociones: se ven con su condición, se quitan solas al vencer y no mueven el orden ni los filtros.
  const m = VENTA.find(v => v.id === "nissan-march-2026-sense"), p = promoVigente(m, "2027-01-04");
  exige(p && textoPromo(p) === "Promoción: $259,990 solo a crédito con CrediNissan, hasta el 4 ene 2027.", "el March no enseña su promoción: " + (p && textoPromo(p)));
  exige(!promoVigente(m, "2027-01-05"), "la promoción del March sigue un día después de vencer");
  exige(!VENTA.some(v => promoVigente(v, "2027-03-01")), "queda alguna promoción en marzo de 2027");
  exige(cumple(m, { pago, presupuesto: 270000 }).estado === "no", "el filtro usa el precio con promoción en vez del de lista");
  exige(VENTA.every(v => num(v.precio_promo) == null || num(v.precio_promo) < precio(v)), "hay promociones más caras que el precio de lista");
  const todo = JSON.parse(fs.readFileSync(path.join(raiz, "data/carros.json"), "utf8"));
  exige(!todo.versiones.some(v => /anuncia un precio menor|puede haber descuento/i.test(JSON.stringify([v.precio_lista_mxn, v.notas]))), "quedan notas que hablan de un precio menor sin decir cuál");
  // 5.1 La fecha se cuenta en Sonora: 28 de diciembre a las 8 de la noche allá ya es 29 en UTC.
  exige(hoySonora(new Date("2026-12-29T03:00:00Z")) === "2026-12-28", "la fecha sale en UTC"); exige(ix.precios_fechas?.length === 2 && ix.precios_fechas[1] <= hoySonora(), "hay precios con fecha de mañana");
}
{ // Tercer borrador, bloque 0: el presupuesto también dice qué nivel de carro buscas.
  const alto = caso("Ciudad, $1,200,000", { uso: ["ciudad"], presupuesto: 1200000 });
  exige(precio(alto.l[0].v) >= 0.6 * 1200000, `con $1,200,000 gana ${nombreVersion(alto.l[0].v)} de $${precio(alto.l[0].v)}`);
  // 255 búsquedas al azar (siempre las mismas: el azar sale de una semilla fija).
  let s = 20261229; const azar = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32), uno = a => a[Math.floor(azar() * a.length)];
  const PRI = ["potencia", "aceleracion", "consumo", "espacio", "seguridad", "equipo"], cuenta = { antes: 0, bajos: 0, peores: 0, casi: 0 }, malos = [];
  for (let i = 0; i < 255; i++) {
    const p1 = uno(PRI), p2 = uno(PRI.filter(x => x !== p1));
    const r = { pago, flex: {}, uso: [uno(["ciudad", "carretera", "familia", "trabajo", "pista"])], presupuesto: 350000 + Math.floor(azar() * 34) * 50000, prioridad: azar() < 0.5 ? [p1] : [p1, p2], ...(azar() < 0.4 ? { tipo: [uno(["SUV", "Sedán", "Hatchback", "Pickup"])] } : {}) };
    const si = VENTA.filter(v => cumple(v, r).estado === "si"), l = puntuar(si, r); if (!l.length) continue;
    const g = l[0], sin = l.slice().sort((a, b) => a.escalon - b.escalon || b.puntosSin - a.puntosSin || precio(a.v) - precio(b.v))[0];
    // Solo cuenta como bajo si sí había algo más caro que cumpliera.
    const hay = l.some(x => precio(x.v) >= 0.6 * r.presupuesto), bajo = x => hay && precio(x.v) < 0.6 * r.presupuesto;
    if (bajo(sin)) cuenta.antes++; if (bajo(g)) { cuenta.bajos++; malos.push(`${nombreVersion(g.v)} con $${r.presupuesto.toLocaleString("es-MX")} (${JSON.stringify({ uso: r.uso, tipo: r.tipo, prioridad: r.prioridad })})`); }
    const crit = Object.keys(l.usado.w).filter(c => c !== "presupuesto"), val = (x, c) => x.detalle.find(d => d.criterio === c)?.rel;
    if (l.some(x => precio(x.v) > precio(g.v) && x.escalon <= g.escalon && crit.every(c => val(g, c) != null && val(x, c) != null && val(x, c) >= val(g, c)))) cuenta.peores++;
    const c = casiIgual(l); if (c) { cuenta.casi++; exige(precio(c.x.v) <= precio(g.v) * 0.8 && g.puntosSin - c.x.puntosSin <= 8, "«Casi igual por menos» no cumple su regla"); }
  }
  console.log(`255 búsquedas: ganador de menos de 60% del presupuesto, ${cuenta.antes} sin la regla y ${cuenta.bajos} con ella; con uno más caro igual o mejor, ${cuenta.peores}; «Casi igual por menos» sale en ${cuenta.casi}`);
  if (process.argv.includes("--ver")) malos.forEach(m => console.log("   " + m));
  // Los pocos que quedan son hatchbacks con $1,450,000 o más: casi no hay más caros de esa forma.
  exige(cuenta.bajos <= 5, "ganan carros muy por debajo del presupuesto"); exige(cuenta.peores === 0, "gana uno que otro más caro iguala o mejora en todo");
  // Y no aplica a quien busca gastar menos.
  for (const r of [{ presupuesto: 900000, prioridad: ["precio"] }, { presupuesto: 900000, uso: ["primero"] }, { presupuesto: 900000, uso: ["plataformas"] }, { presupuesto: 900000, manejo: "economico" }, { presupuesto: 900000, uso: ["trabajo"], carga: ["pesada"] }]) exige(!usaPresupuesto(r), "el presupuesto empuja a quien busca gastar menos: " + JSON.stringify(r));
}
const maestro = JSON.parse(fs.readFileSync(path.join(raiz, "data/carros.json"), "utf8"));
{ // Bloque 1: cada foto dice de qué año, versión y mercado es, y si no es el carro de aquí, lleva leyenda.
  const fotos = maestro.versiones.flatMap(v => [v.foto, ...(Array.isArray(v.galeria) ? v.galeria : [])].filter(f => f?.url).map(f => [v, f]));
  for (const [v, f] of fotos) {
    exige((typeof f.foto_anio === "number" || f.foto_anio === "N/D") && f.foto_version && f.foto_mercado, `${v.id}: a su foto le falta año, versión o mercado`);
    const igual = f.foto_mercado === "México" && f.foto_anio === v.anio_modelo, a = avisoFoto({ ...v, foto: f });
    exige(igual ? a === "" : /puede cambiar en detalles\.$/.test(a), `${v.id}: la leyenda de su foto no corresponde: «${a}»`);
    exige(fs.existsSync(path.join(raiz, f.url)), `${v.id}: no existe ${f.url}`);
  }
  const x = (foto, anio_modelo = 2026) => avisoFoto({ anio_modelo, foto: { url: "x", ...foto } });
  exige(x({ foto_anio: 2022, foto_mercado: "EE. UU." }) === "Foto de un modelo 2022, versión de EE. UU.; el de México puede cambiar en detalles.", "la leyenda no dice lo pedido");
  exige(x({ foto_anio: 2022, foto_mercado: "México" }, 2027) === "Foto de un modelo 2022; el 2027 puede cambiar en detalles.", "la leyenda de una foto de México");
  exige(x({ foto_anio: "N/D", foto_mercado: "Alemania", foto_tomada: 2024 }) === "Foto tomada en Alemania en 2024; el de México puede cambiar en detalles.", "la leyenda sin año modelo");
  exige(x({ foto_anio: 2026, foto_mercado: "México" }) === "", "una foto del mismo carro no lleva leyenda");
  // Fuera: la Montana de antes del rediseño y la E-Transit de pasajeros (aquí se vende la de carga).
  exige(!fotos.some(([v]) => /montana|e-transit/.test(v.id)), "regresó una foto que no es del carro");
}
{ // Bloque 2.5: una promoción sin fecha de fin dice cuándo se vio.
  const s = maestro.versiones.map(v => promoVigente(v)).filter(p => p && !p.vence);
  exige(s.length > 0 && s.every(p => /sin fecha de fin publicada; vista el \d{1,2} [a-z]{3}\.?$/.test(textoPromo(p))), "una promoción sin fin no dice cuándo se vio: " + (s[0] && textoPromo(s[0])));
  console.log(`${s.length} versiones con promoción sin fecha de fin, por ejemplo: ${s[0] && textoPromo(s[0])}`);
}
{ // Cuarto borrador. Pista: ninguna SUV en los primeros 5, salvo que se haya marcado SUV.
  const base = { uso: ["pista"], manejo: "deportivo", pasajeros: "2", presupuesto: 1200000, prioridad: ["aceleracion", "potencia"] };
  const top = r => { const s = new Set(); return caso("Pista cuarto borrador", r).l.filter(x => { const k = x.v.marca + x.v.modelo; return s.has(k) ? false : s.add(k); }); };
  for (const r of [base, { ...base, presupuesto: 2500000 }, { ...base, presupuesto: null }, { ...base, manejo: undefined, prioridad: ["potencia"] }]) exige(!top(r).slice(0, 5).some(x => forma(x.v) === "SUV"), "sale una SUV en los primeros 5 para pista: " + JSON.stringify(r));
  exige(top({ ...base, tipo: ["SUV"] }).slice(0, 5).some(x => forma(x.v) === "SUV"), "marcaste SUV para pista y no sale ninguna");
  const l = top(base), lugar = re => l.findIndex(x => re.test(x.v.marca + " " + x.v.modelo)) + 1;
  exige(lugar(/Integra Type S/) <= 10 || l.slice(0, 10).some(x => /Integra/.test(x.v.modelo)), "el Integra Type S queda abajo del 10");
  exige(l.filter(x => num(x.v.aceleracion_0_100_s) == null && num(x.v.peso_kg) && num(x.v.potencia_hp)).every(x => !x.faltanImportantes.includes("aceleración")), "se castiga a quien no publica el 0 a 100 aunque tenga peso y potencia");
}
{ // «Casi igual por menos» solo enseña datos medidos igual y que cambian.
  let n = 0; const s = new Set();
  for (const u of ["ciudad", "carretera", "familia", "trabajo", "pista"]) for (const p of ["seguridad", "espacio", "consumo", "potencia", "aceleracion"]) for (const m of [null, 600000, 900000, 1300000]) {
    const r = { pago, flex: {}, uso: [u], prioridad: [p], presupuesto: m }, l = puntuar(VENTA.filter(v => cumple(v, r).estado === "si"), r), c = l.length && casiIgual(l); if (!c) continue;
    for (const d of c.pierde) { n++; s.add(`${d.primero} contra ${d.este}`); const met = t => t.match(/cajuela \((.+)\)/)?.[1];
      exige(d.primero !== d.este && !/N\/D|sin evaluar/.test(d.primero + d.este) && met(d.primero) === met(d.este), `«Casi igual por menos» compara «${d.primero}» contra «${d.este}»`); }
  }
  exige(n > 10, "«Casi igual por menos» se quedó sin diferencias"); if (process.argv.includes("--ver")) [...s].slice(0, 12).forEach(t => console.log("   " + t));
}
{ // Buscador: las frases son filtros.
  const sale = q => VENTA.filter(v => puntajeBusqueda(v, q) > 0), modelos = l => new Set(l.map(v => v.marca + v.modelo)).size;
  const c7 = sale("camioneta 7 pasajeros"); exige(modelos(c7) > 20 && c7.every(v => forma(v) === "SUV" && num(v.pasajeros) >= 7), "«camioneta 7 pasajeros»");
  const eb = sale("eléctrico barato"); exige(modelos(eb) > 20 && eb.every(v => familiaCombustible(v) === "Eléctrico") && leerBusqueda("eléctrico barato").orden === "precio", "«eléctrico barato»");
  const td = sale("troca diésel"); exige(td.length && td.every(v => forma(v) === "Pickup" && familiaCombustible(v) === "Diésel"), "«troca diésel»");
  exige(sale("suv de menos de 500 mil").every(v => precio(v) <= 500000) && sale("suv de menos de 500 mil").length, "«suv de menos de 500 mil»");
  exige(sale("tornado van").some(v => v.modelo === "Tornado Van") && !leerBusqueda("express max 2026").filtros.length && sale("mazda 3").some(v => /Mazda3/.test(v.modelo)), "un nombre se tomó como filtro");
  for (const v of VENTA) exige(puntajeBusqueda(v, v.marca + " " + v.modelo) > 0, `buscar «${v.marca} ${v.modelo}» no lo encuentra`);
}
{ // Sobre la foto va una línea corta.
  exige(fotoCorta({ foto_anio: 2024, foto_mercado: "Alemania" }) === "Foto: 2024, Alemania" && fotoCorta({ foto_anio: "N/D", foto_mercado: "N/D" }) === "Foto: año y país N/D", "la línea corta de la foto");
}
console.log(fallas ? `\n${fallas} fallas` : "\nLos 12 perfiles y los casos del segundo, tercer y cuarto borrador pasan."); process.exit(fallas ? 1 : 0);
