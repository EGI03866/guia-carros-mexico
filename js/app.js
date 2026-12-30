// =========================================================
// app.js: las pantallas de la guía.
// Es una "app de una sola página": index.html no cambia, solo cambia lo que va
// después del # en la dirección, y este archivo dibuja la pantalla que toca:
//   #/                 inicio
//   #/preguntas/3      pregunta 3 del cuestionario
//   #/resumen          tus respuestas
//   #/top              tu top
//   #/catalogo         todos los carros
//   #/ficha/<modelo>/<versión>
//   #/simulador/capacidad o /mensualidad[/<versión>]   simulador de crédito
//   #/comparar         comparador
//   #/guardados        carros guardados
// Usa las funciones de comun.js, que se carga antes.
// =========================================================
(async () => {
  const app = document.getElementById("app");
  const $ = s => app.querySelector(s);
  // ---------- Movimiento: ayudantes ----------
  // Si la persona pidió "reducir movimiento", todo funciona igual pero sin animar.
  const MOV = matchMedia("(prefers-reduced-motion: reduce)");
  const sinMov = () => MOV.matches;
  // Vuelve a correr una animación CSS de un elemento (quita la clase, fuerza el cálculo, la pone).
  const latido = (el, clase = "late") => { if (!el || sinMov()) return; el.classList.remove(clase); void el.offsetWidth; el.classList.add(clase); };
  // Barra delgada arriba mientras se baja algo (02: progreso).
  const BARRA = document.createElement("div"); BARRA.className = "barra-carga"; BARRA.setAttribute("aria-hidden", "true"); document.body.append(BARRA);
  let barraT = 0;
  const cargaEmpieza = () => { clearTimeout(barraT); BARRA.className = "barra-carga"; void BARRA.offsetWidth; BARRA.classList.add("anda"); };
  const cargaTermina = () => { if (!BARRA.classList.contains("anda")) return; BARRA.classList.add("lista"); barraT = setTimeout(() => { BARRA.className = "barra-carga"; }, 500); };

  let DATOS;
  try { DATOS = await cargarIndice(); } catch (e) {
    app.innerHTML = `<div class="contenedor pantalla"><p class="aviso error">No se pudieron cargar los datos: ${esc(e.message)}</p></div>`;
    return;
  }
  const VS = DATOS.versiones;
  const VENTA = VS.filter(v => !enPausa(v));
  const GRUPOS = agruparPorModelo(VS);
  const porId = id => VS.find(v => v.id === id);
  // Mismos números en todas las pantallas: modelos a la venta (con al menos una versión en agencia) y en pausa.
  // Un modelo que se vende en 2025, 2026 y 2027 cuenta una vez; el año se escoge dentro de la ficha.
  const FAMILIAS = agruparFamilias(VS), FAM_DE = new Map(FAMILIAS.flatMap(f => f.anios.map(m => [m, f])));
  const famDe = v => FAM_DE.get(v.modelo_id).mid;
  const MODELOS_VENTA = FAMILIAS.filter(f => f.g.some(v => !enPausa(v))).length;
  const MODELOS_PAUSA = FAMILIAS.length - MODELOS_VENTA;
  const CON_PRECIO = VENTA.filter(v => num(v.precio_lista_mxn) != null).length;
  // Qué contestó de verdad: solo cuentan las preguntas del cuestionario, no lo que la página guarda aparte (cómo pagas, qué tan en serio).
  const contestoEsta = q => { const x = R[q.id]; return q.id === "presupuesto" ? x != null || R.pago?.modo === "credito" : q.tipo === "texto" ? !!x?.trim() : Array.isArray(x) ? x.length > 0 : !!x; };
  const contestadas = () => visibles().filter(contestoEsta).length;

  // Lo que se guarda en el navegador: respuestas, carros para comparar y guardados.
  let R = leer("respuestas", {});
  let SEL = leer("comparar", []).filter(porId);
  let FAV = leer("guardados", []).filter(porId);
  const guardarR = () => guardar("respuestas", R);
  delete R.anio; // ya no se pregunta
  // «Manual» y «Tracción trasera» ya no van en la pregunta de deportivos: se pasan a su propia pregunta.
  if (R.deportivo?.includes("manual") && !R.transmision?.length) R.transmision = ["Manual"];
  if (R.deportivo?.includes("trasera") && !R.traccion?.length) R.traccion = ["Trasera"];
  delete R.deportivo; // esa pregunta ya no existe: potencia y aceleración van en «qué pesa más»
  // «Terracería» y «Disfrutar al manejar» salieron de los usos: ahora van en «por dónde manejas» y «cómo se sienta».
  if (R.uso?.includes("terraceria") && !R.caminos?.length) R.caminos = ["terraceria_ligera"];
  if (R.uso?.includes("diversion") && !R.manejo) R.manejo = "deportivo";
  if (R.uso) R.uso = R.uso.filter(u => USOS_TEXTO.some(([k]) => k === u));
  if (R.carga) R.carga = R.carga.filter(c => c !== "personal");
  // «Qué no le puede faltar» se quitó: lo que habías marcado pasa a «algún detalle que te importe».
  const VIEJO_EQUIPO = { carplay: "CarPlay", android_auto: "Android Auto", camara: "cámara de reversa", frenado_emergencia: "frenado de emergencia", punto_ciego: "punto ciego", crucero_adaptativo: "crucero adaptativo", quemacocos: "quemacocos", piel: "asientos de piel", pantalla10: "pantalla grande" };
  if (R.equipo?.length && !R.detalle) R.detalle = "Que tenga " + R.equipo.map(e => VIEJO_EQUIPO[e] || e).join(", ");
  delete R.equipo;
  R.flex = R.flex || {};
  for (const q of PREGUNTAS) if (q.opciones && Array.isArray(R[q.id])) { const ok = new Set(q.opciones.map(o => o[0])); R[q.id] = R[q.id].filter(x => ok.has(x)); }
  R.pago = R.pago || { modo: "contado", enganche: 100000, mensual: 8000, plazo: 60 };

  // ---------- Íconos (dibujados con SVG, sin imágenes externas) ----------
  const ic = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ICONOS = {
    basura: ic('<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13"/>'),
    reiniciar: ic('<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/>'),
    buscar: ic('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
    top: ic('<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>'),
    comparar: ic('<path d="M16 3h5v5M21 3l-7 7M8 21H3v-5M3 21l7-7"/>'),
    guardar: ic('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'),
    atras: ic('<path d="m15 18-6-6 6-6"/>'),
    sig: ic('<path d="m9 18 6-6-6-6"/>'),
    diag: ic('<path d="M7 17 17 7M9 7h8v8"/>'),
    abajo: ic('<path d="M12 5v14M6 13l6 6 6-6"/>'),
    palomita: ic('<path d="m5 12 5 5 9-10"/>'),
    casa: ic('<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>'),
    abajo: ic('<path d="m6 9 6 6 6-6"/>'),
    lista: ic('<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'),
    ajustes: ic('<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>'),
    catalogo: ic('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'),
    compartir: ic('<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>'),
    credito: ic('<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M8 6h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 18h4"/>'),
  };

  // ---------- Dibujos de cada carro ----------
  // No son fotos ni retratos: es una ilustración genérica por tipo, proporcionada con las medidas de la marca (largo, alto,
  // distancia entre ejes y rin) y la forma de su carrocería (cabina sencilla o doble, van de carga o
  // de pasajeros, SUV de 3 filas, todoterreno, deportivo de motor central...). Así un Grand i10 se ve
  // chico, una Suburban larga y una Transit alta. Cuando hay foto con licencia libre, se usa la foto.
  // Cada forma: [u, h, esquina] con u = de atrás (0) a adelante (1) y h = alto sobre el piso (1 = el techo).
  const PERFILES = {
    sedan: { cuerpo: [[0, .52], [.02, .63], [.16, .66], [.27, .7], [.4, .96], [.47, 1], [.6, 1], [.67, .95], [.77, .7], [.92, .63], [.99, .56], [1, .42]],
      vidrio: [[.29, .69, 1], [.41, .93], [.47, .955], [.6, .955], [.66, .92], [.75, .69, 1]], postes: [.52], puertas: [.36, .53, .72] },
    // Hatchback: cola corta y parada, techo que baja hacia atrás y cofre corto (antes parecía van).
    hatch: { cuerpo: [[0, .5], [.01, .62], [.035, .7], [.075, .755], [.17, .915], [.235, .955], [.4, 1], [.5, .99], [.575, .945], [.735, .7], [.9, .635], [.975, .56], [1, .42]],
      vidrio: [[.135, .715, 1], [.205, .875], [.25, .905], [.4, .952], [.5, .942], [.565, .9], [.705, .69, 1]], postes: [.27, .47], puertas: [.3, .49, .69] },
    wagon: { cuerpo: [[0, .6], [.01, .88], [.04, .99], [.08, 1], [.56, 1], [.63, .96], [.75, .7], [.92, .63], [.99, .56], [1, .42]],
      vidrio: [[.02, .69, 1], [.03, .88], [.07, .95], [.55, .955], [.61, .92], [.73, .69, 1]], postes: [.14, .3, .5], puertas: [.32, .51, .71] },
    coupe: { cuerpo: [[0, .55], [.03, .66], [.14, .69], [.24, .78], [.4, .98], [.48, 1], [.58, 1], [.66, .94], [.76, .7], [.93, .62], [.995, .52], [1, .4]],
      vidrio: [[.27, .76, 1], [.41, .94], [.48, .955], [.58, .955], [.645, .91], [.74, .69, 1]], postes: [.37], puertas: [.38, .72] },
    central: { cuerpo: [[0, .62], [.04, .7], [.22, .74], [.34, .86], [.44, .99], [.5, 1], [.56, 1], [.66, .86], [.8, .64], [.95, .52], [1, .42]],
      vidrio: [[.37, .84, 1], [.45, .95], [.5, .96], [.56, .96], [.64, .86], [.76, .66, 1]], postes: [], puertas: [.36, .7], toma: true },
    convertible: { cuerpo: [[0, .55], [.03, .68], [.4, .7], [.76, .7], [.93, .62], [.995, .52], [1, .4]],
      vidrio: [[.7, .7, 1], [.645, .93, 1], [.675, .935, 1], [.785, .7, 1]], postes: [], puertas: [.38, .72], cabeceras: [.42, .56] },
    suv: { cuerpo: [[0, .55], [.01, .85], [.04, .97], [.08, 1], [.62, 1], [.69, .94], [.79, .65], [.95, .61], [1, .53]],
      vidrio: [[.03, .62, 1], [.05, .88], [.09, .955], [.61, .955], [.67, .9], [.76, .62, 1]], postes: [.21, .47], puertas: [.24, .48, .74], plastico: true, rieles: true },
    suv3: { cuerpo: [[0, .55], [.005, .87], [.03, .98], [.07, 1], [.64, 1], [.71, .94], [.8, .65], [.95, .61], [1, .53]],
      vidrio: [[.02, .62, 1], [.035, .9], [.075, .955], [.63, .955], [.69, .9], [.77, .62, 1]], postes: [.18, .38, .56], puertas: [.4, .58, .76], plastico: true, rieles: true },
    todoterreno: { cuerpo: [[0, .93, 1], [.01, 1, 1], [.66, 1, 1], [.72, .96], [.76, .7], [.97, .66, 1], [1, .6]],
      vidrio: [[.02, .68, 1], [.02, .94, 1], [.65, .955, 1], [.7, .92], [.74, .68, 1]], postes: [.23, .48], puertas: [.25, .5, .75], plastico: true, refaccion: true },
    suvcoupe: { cuerpo: [[0, .55], [.03, .7], [.14, .82], [.28, .96], [.38, 1], [.6, 1], [.67, .95], [.78, .68], [.95, .62], [1, .54]],
      vidrio: [[.1, .68, 1], [.18, .82], [.3, .94], [.38, .955], [.6, .955], [.66, .91], [.75, .67, 1]], postes: [.25, .48], puertas: [.26, .49, .74], plastico: true },
    minivan: { cuerpo: [[0, .86], [.02, .97], [.06, 1], [.66, 1], [.76, .86], [.84, .68], [.96, .6], [1, .52]],
      vidrio: [[.02, .64, 1], [.03, .9], [.07, .955], [.66, .955], [.74, .84], [.81, .66, 1]], postes: [.2, .42, .62], puertas: [.42, .62, .82], riel: true },
    van: { cuerpo: [[0, .97, 1], [.01, 1, 1], [.8, 1], [.86, .94], [.9, .66], [.97, .56], [1, .48]],
      vidrio: [[.02, .64, 1], [.02, .9, 1], [.8, .92], [.84, .86], [.88, .64, 1]], postes: [.2, .4, .6, .78], puertas: [.6, .79, .9] },
    vancarga: { cuerpo: [[0, .97, 1], [.01, 1, 1], [.8, 1], [.86, .94], [.9, .66], [.97, .56], [1, .48]],
      vidrio: [[.72, .64, 1], [.72, .9, 1], [.8, .92], [.84, .86], [.88, .64, 1]], postes: [], puertas: [.42, .7, .9] },
    doble: { cuerpo: [[0, .66, 1], [.4, .66, 1], [.41, .97], [.44, 1], [.66, 1], [.72, .95], [.76, .7], [.96, .64, 1], [1, .58]],
      vidrio: [[.425, .68, 1], [.43, .93], [.45, .955], [.655, .955], [.7, .92], [.745, .67, 1]], postes: [.56], puertas: [.42, .57, .75], plastico: true, caja: .4 },
    sencilla: { cuerpo: [[0, .66, 1], [.52, .66, 1], [.53, .97], [.56, 1], [.66, 1], [.72, .95], [.76, .7], [.96, .64, 1], [1, .58]],
      vidrio: [[.545, .68, 1], [.55, .93], [.57, .955], [.655, .955], [.7, .92], [.745, .67, 1]], postes: [], puertas: [.54, .75], plastico: true, caja: .52 },
  };
  // Medidas de referencia cuando la marca no publica alguna: [largo, alto, entre ejes, rin, despeje] en mm y pulgadas.
  const MEDIDAS = { Sedán: [4600, 1450, 2700, 16, 140], Hatchback: [4150, 1480, 2580, 15, 140], Coupé: [4500, 1350, 2650, 18, 115], Convertible: [4450, 1330, 2620, 18, 115],
    SUV: [4600, 1700, 2720, 17, 190], Pickup: [5350, 1830, 3180, 17, 225], Van: [5300, 2050, 3300, 16, 170] };
  function formaDe(v) {
    const tipo = MEDIDAS[valor(v?.carroceria)] ? valor(v.carroceria) : "Sedán";
    const txt = sinAcentos([v?.modelo, v?.version].join(" "));
    const alto = num(v?.alto_mm), pas = num(v?.pasajeros);
    if (tipo === "Sedán") return "sedan";
    if (tipo === "Hatchback") return /avant|wagon|estate|touring|cross country|sportwagen|shooting/.test(txt) ? "wagon" : "hatch";
    if (tipo === "Coupé") return /corvette/.test(txt) ? "central" : "coupe";
    if (tipo === "Convertible") return "convertible";
    if (tipo === "Pickup") return /sencilla|regular|chasis|simple|single|robust|saveiro|tornado/.test(txt) && !/doble|crew/.test(txt) ? "sencilla" : "doble";
    if (tipo === "Van") return (alto && alto < 1900) || /sienna|odyssey|carnival|pacifica/.test(txt) ? "minivan" : /cargo|carga|panel|furgon|e-transit|brightdrop|express max/.test(txt) ? "vancarga" : "van";
    if (/wrangler|bronco(?! sport)|4runner|defender|clase g|g 5|land cruiser|\bgx\b|jimny/.test(txt)) return "todoterreno";
    if (/coupe|sportback|\bx2\b|\bx4\b|\bx6\b/.test(txt)) return "suvcoupe";
    const largo = num(v?.largo_mm);
    return pas >= 7 || (pas == null && (largo >= 4950 || /suburban|tahoe|yukon|escalade|expedition|sequoia|navigator|qx80|wagoneer|traverse|telluride|palisade|pilot|grand highlander/.test(txt))) ? "suv3" : "suv";
  }
  const PINTURAS = { plata: ["#f5f7fa", "#b6bfcb", "#5f6a78"], blanco: ["#ffffff", "#e4e7eb", "#98a0ab"], grafito: ["#99a1ac", "#4a525d", "#1f242b"],
    azul: ["#7d97c4", "#24406f", "#0e1b33"], rojo: ["#ee7b82", "#a8141e", "#560910"], arena: ["#efe4d2", "#b9a586", "#6d5e48"], verde: ["#9bb5a6", "#3c5c4c", "#1a2a22"] };
  const ORDEN_PINTURA = ["plata", "grafito", "azul", "blanco", "rojo", "arena", "verde"];
  const pinturaDe = id => ORDEN_PINTURA[[...String(id || "")].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7) % ORDEN_PINTURA.length];
  function rueda(x, cy, r, todoterreno) {
    const n = todoterreno ? 6 : 10;
    const rayos = Array.from({ length: n }, (_, i) => `<path d="M${x} ${cy - r * 0.2}L${x} ${cy - r * 0.6}" transform="rotate(${i * 360 / n} ${x} ${cy})"/>`).join("");
    return `<circle cx="${x}" cy="${cy}" r="${r}" fill="#121418"/><circle cx="${x}" cy="${cy}" r="${r * 0.94}" fill="none" stroke="#2a2e35" stroke-width="${r * 0.05}"/>
      <circle cx="${x}" cy="${cy}" r="${r * 0.66}" fill="url(#rin)"/><circle cx="${x}" cy="${cy}" r="${r * 0.58}" fill="#2b3038"/>
      <g stroke="#c3c9d1" stroke-width="${r * (todoterreno ? 0.16 : 0.1)}" stroke-linecap="round">${rayos}</g>
      <circle cx="${x}" cy="${cy}" r="${r * 0.18}" fill="url(#rin)"/><circle cx="${x}" cy="${cy}" r="${r * 0.06}" fill="#2b3038"/>`;
  }
  // Une los puntos con curvas suaves; los marcados como esquina quedan en punta.
  function trazo(pts) {
    let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for (let i = 1; i < pts.length; i++) {
      const [x, y, esq] = pts[i], sig = pts[i + 1];
      if (esq || !sig) d += `L${x.toFixed(1)} ${y.toFixed(1)}`;
      else d += `Q${x.toFixed(1)} ${y.toFixed(1)} ${((x + sig[0]) / 2).toFixed(1)} ${((y + sig[1]) / 2).toFixed(1)}`;
    }
    return d;
  }
  let idDibujo = 0;
  function dibujo(v, pintura, clase = "") {
    const tipo = MEDIDAS[valor(v?.carroceria)] ? valor(v.carroceria) : "Sedán";
    const forma = formaDe(v), P = PERFILES[forma], M = MEDIDAS[tipo];
    const rinTxt = String(valor(v?.rines) || ""), rin = Number((rinTxt.match(/(\d{2})(?:\s*(?:"|”|pulg|''))/) || [])[1]) || M[3];
    const REF = { suv3: [5050, 1790, 2950], van: [5600, 2400, 3500], minivan: [5150, 1760, 3050], todoterreno: [4800, 1850, 2900] }[forma] || M;
    let largo = num(v?.largo_mm) || REF[0], alto = num(v?.alto_mm) || REF[1], ejes = num(v?.distancia_ejes_mm) || REF[2];
    largo = Math.min(Math.max(largo, 3400), 6400); alto = Math.min(Math.max(alto, 1050, largo * 0.24), 3000, largo * 0.5);
    ejes = Math.min(Math.max(ejes, largo * 0.5), largo * 0.68);
    // Más largo el carro, más largo el dibujo: de 230 px (un subcompacto) a 370 px (una van grande).
    const L = 230 + 140 * Math.min(Math.max((largo - 3500) / 2700, 0), 1), s = L / largo, H = alto * s;
    const G = 150, x0 = 200 - L / 2, X = u => x0 + u * L, Y = h => G - h * H;
    const grande = ["SUV", "Pickup", "Van"].includes(tipo);
    const r = ((rin * 25.4) + (grande ? 300 : 230)) * s / 2;
    const despeje = M[4] * s, yb = G - despeje;
    const voladoDel = (L - ejes * s) * (forma === "doble" || forma === "sencilla" ? 0.42 : forma === "central" ? 0.46 : 0.56);
    const xf = x0 + L - voladoDel, xr = xf - ejes * s, cy = G - r;
    const ra = r * 1.13, dx = Math.sqrt(Math.max(ra * ra - (yb - cy) ** 2, 1));
    const hb = despeje / H;
    const arriba = P.cuerpo.map(([u, h, e]) => [X(u), Y(h), e]);
    const cuerpo = trazo([[X(0), Y(hb + 0.04), 1], [X(0), Y(hb + 0.12)], ...arriba, [X(1), Y(hb + 0.12)], [X(1), Y(hb + 0.04), 1]])
      + `L${(X(1) - 4).toFixed(1)} ${yb.toFixed(1)}L${(xf + dx).toFixed(1)} ${yb.toFixed(1)}A${ra.toFixed(1)} ${ra.toFixed(1)} 0 1 0 ${(xf - dx).toFixed(1)} ${yb.toFixed(1)}`
      + `L${(xr + dx).toFixed(1)} ${yb.toFixed(1)}A${ra.toFixed(1)} ${ra.toFixed(1)} 0 1 0 ${(xr - dx).toFixed(1)} ${yb.toFixed(1)}L${(X(0) + 4).toFixed(1)} ${yb.toFixed(1)}Z`;
    const vidrio = trazo(P.vidrio.map(([u, h, e]) => [X(u), Y(h), e])) + "Z";
    // Cartel: carro claro, plano, con la luz de su escena. Se nota que es dibujo y usa las medidas publicadas.
    if (!clase.includes("color")) {
      const top = Math.min(Y(1) - 8, 50), k = `s${++idDibujo}`, f = x => x.toFixed(1), cin = Y(P.vidrio[0][1]), hf = P.cuerpo.at(-1)[1], hc = P.cuerpo[0][1];
      const rayos = forma === "todoterreno" || tipo === "Pickup" ? 6 : 5;
      return `<svg class="silueta ${clase}" viewBox="${(X(0) - 16).toFixed(0)} ${top.toFixed(0)} ${(L + 32).toFixed(0)} ${(G + 6 - top).toFixed(0)}" role="img" aria-label="Ilustración genérica, no es foto">
        <defs><clipPath id="${k}"><path d="${cuerpo}"/></clipPath><clipPath id="${k}v"><path d="${vidrio}"/></clipPath></defs>
        <ellipse cx="200" cy="${G + 1}" rx="${f(L / 2 + 4)}" ry="4" class="s-piso"/>
        ${[xr, xf].map(x => `<circle cx="${f(x)}" cy="${f(cy)}" r="${f(ra)}" class="s-hueco"/>`).join("")}
        ${P.refaccion ? `<rect x="${f(X(0) - 6)}" y="${f(Y(0.74))}" width="9" height="${f(Y(0.34) - Y(0.74))}" rx="3" class="s-hueco"/>` : ""}
        <path d="${cuerpo}" class="s-cuerpo"/>
        <g clip-path="url(#${k})">
          <path d="M0 ${f(cin + (yb - cin) * .5)}Q200 ${f(cin + (yb - cin) * .4)} 400 ${f(cin + (yb - cin) * .56)}V200H0Z" class="s-sombra"/>
          <rect x="0" y="${f(yb - (P.plastico ? r * .42 : 4))}" width="400" height="${f(r)}" class="s-faldon"/>
          ${P.plastico ? [xr, xf].map(x => `<circle cx="${f(x)}" cy="${f(cy)}" r="${f(ra + r * .12)}" class="s-faldon"/>`).join("") : ""}
          <g class="s-linea">${P.puertas.map(u => `<path d="M${f(X(u))} ${f(cin)}V${f(yb - 3)}"/>`).join("")}</g>
          ${P.puertas.slice(0, -1).map(u => `<rect x="${f(X(u) + 6)}" y="${f(cin + 7)}" width="10" height="2.2" rx="1.1" class="s-manija"/>`).join("")}
          ${P.caja ? `<path d="M${f(X(.005))} ${f(Y(.66) + 2.5)}H${f(X(P.caja - .01))}" class="s-linea"/>` : ""}
          <path d="M${f(X(1) + 2)} ${f(Y(hf + .1))}L${f(X(1) - 17)} ${f(Y(hf + .1) + 1.5)}L${f(X(1) - 12)} ${f(Y(hf + .1) + 6)}H${f(X(1) + 2)}Z" class="s-faro"/>
          <rect x="${f(X(0) - 2)}" y="${f(Y(hc - .04))}" width="9" height="${f(Math.max(4, H * .06))}" rx="1.5" class="s-calavera"/>
        </g>
        <path d="${vidrio}" class="s-vidrio"/>
        <g clip-path="url(#${k}v)"><path d="M${f(X(.36))} ${G}L${f(X(.54))} 0H${f(X(.62))}L${f(X(.44))} ${G}Z" class="s-brillo"/>${P.postes.map(u => `<rect x="${f(X(u) - 2)}" y="0" width="4" height="200" class="s-poste"/>`).join("")}</g>
        ${P.rieles ? `<path d="M${f(X(.1))} ${f(Y(1) - 1.4)}H${f(X(.56))}" class="s-riel"/>` : ""}
        <rect x="${f(X(P.vidrio.at(-1)[0]) - 9)}" y="${f(Y(P.vidrio.at(-1)[1]) - 5.5)}" width="10" height="5.6" rx="2.6" class="s-espejo"/>
        ${[xr, xf].map(x => `<circle cx="${f(x)}" cy="${f(cy)}" r="${f(r)}" class="s-rueda"/><circle cx="${f(x)}" cy="${f(cy)}" r="${f(r * .66)}" class="s-rin"/><g class="s-rayo" stroke-width="${f(r * .13)}">${Array.from({ length: rayos }, (_, i) => `<path d="M${f(x)} ${f(cy)}V${f(cy - r * .6)}" transform="rotate(${i * 360 / rayos} ${f(x)} ${f(cy)})"/>`).join("")}</g><circle cx="${f(x)}" cy="${f(cy)}" r="${f(r * .13)}" class="s-rueda"/>`).join("")}</svg>`;
    }
    const cintura = Y(P.vidrio[0][1]), p = pintura || pinturaDe(v?.modelo_id || tipo), [c1, c2, c3] = PINTURAS[p];
    const n = ++idDibujo, g = `g${n}`, k = `k${n}`, kv = `v${n}`;
    const altoFaro = Y(P.cuerpo.at(-1)[1] + 0.07), faroX = X(1);
    const caja = P.caja ? `<path d="M${X(0.005)} ${Y(0.66) + 1.5}L${X(P.caja - 0.01)} ${Y(0.66) + 1.5}" stroke="${c3}" stroke-width="2.2" opacity=".7"/><path d="M${X(0.03)} ${Y(0.6)}L${X(P.caja - 0.03)} ${Y(0.6)}" stroke="${c3}" stroke-width=".8" opacity=".5"/>` : "";
    const extras = [
      P.rieles ? `<path d="M${X(0.08)} ${Y(1) - 1.5}L${X(0.58)} ${Y(1) - 1.5}" stroke="#23272e" stroke-width="2.4" stroke-linecap="round"/>` : "",
      P.refaccion ? `<rect x="${X(0) - 7}" y="${Y(0.72)}" width="8" height="${Y(0.32) - Y(0.72)}" rx="3" fill="#15181d"/>` : "",
      P.cabeceras ? P.cabeceras.map(u => `<rect x="${X(u) - 4}" y="${Y(0.82)}" width="8" height="${Y(0.7) - Y(0.82) + 2}" rx="3.5" fill="#1d2128"/>`).join("") : "",
      P.toma ? `<path d="M${X(0.3)} ${Y(0.52)}L${X(0.38)} ${Y(0.6)}L${X(0.38)} ${Y(0.46)}Z" fill="#15181d"/>` : "",
      P.riel ? `<path d="M${X(0.2)} ${Y(0.6)}L${X(0.6)} ${Y(0.6)}" stroke="${c3}" stroke-width="1" opacity=".6"/>` : "",
    ].join("");
    return `<svg class="${clase}" viewBox="0 ${Math.min(Y(1) - 8, 50).toFixed(0)} 400 ${(G + 10 - Math.min(Y(1) - 8, 50)).toFixed(0)}" role="img" aria-label="Ilustración genérica, no es foto">
      <defs>
        <linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset=".42" stop-color="${c2}"/><stop offset=".72" stop-color="${c2}"/><stop offset="1" stop-color="${c3}"/></linearGradient>
        <linearGradient id="vid${n}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7a90ae"/><stop offset=".45" stop-color="#2c3a4f"/><stop offset="1" stop-color="#101824"/></linearGradient>
        <radialGradient id="rin" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#f2f4f7"/><stop offset="1" stop-color="#7f8893"/></radialGradient>
        <clipPath id="${k}"><path d="${cuerpo}"/></clipPath><clipPath id="${kv}"><path d="${vidrio}"/></clipPath>
      </defs>
      <ellipse cx="200" cy="${G}" rx="${L / 2 + 14}" ry="5" fill="#000" opacity=".32"/>
      ${[xr, xf].map(x => `<circle cx="${x}" cy="${cy}" r="${ra}" fill="#14171c"/>`).join("")}
      <path d="${cuerpo}" fill="url(#${g})"/>
      <g clip-path="url(#${k})">
        ${P.plastico ? `<rect x="0" y="${yb - r * 0.42}" width="400" height="${r}" fill="#262b32"/>` : `<rect x="0" y="${yb - 4}" width="400" height="8" fill="${c3}" opacity=".45"/>`}
        <path d="M0 ${cintura + 4}L400 ${cintura + 3}" stroke="#fff" stroke-width="1.4" opacity=".55"/>
        <path d="M0 ${cintura + 5}L400 ${cintura + 4}" stroke="${c3}" stroke-width=".9" opacity=".35"/>
        <g stroke="${c3}" stroke-width=".9" opacity=".55">${P.puertas.map(u => `<path d="M${X(u)} ${cintura}L${X(u) + 0.5} ${yb - 3}"/>`).join("")}</g>
        ${P.puertas.slice(0, -1).map(u => `<rect x="${X(u) + 6}" y="${cintura + 8}" width="10" height="2.6" rx="1.3" fill="${c3}" opacity=".75"/>`).join("")}
        ${caja}
        ${P.plastico ? [xr, xf].map(x => `<circle cx="${x}" cy="${cy}" r="${ra + r * 0.1}" fill="none" stroke="#23272e" stroke-width="${r * 0.22}"/>`).join("") : ""}
      </g>
      <path d="${cuerpo}" fill="none" stroke="${c3}" stroke-width=".7" opacity=".6"/>
      <path d="${vidrio}" fill="url(#vid${n})"/>
      <g clip-path="url(#${kv})">${P.postes.map(u => `<rect x="${X(u) - 3}" y="0" width="6" height="200" fill="#161b23"/>`).join("")}
        <path d="M${X(0.3)} ${G}L${X(0.55)} 0L${X(0.62)} 0L${X(0.37)} ${G}Z" fill="#fff" opacity=".1"/></g>
      <path d="M${faroX - 15} ${altoFaro - 3}Q${faroX - 1} ${altoFaro - 2} ${faroX} ${altoFaro + 3}L${faroX - 14} ${altoFaro + 3}Z" fill="#f4f7fb" stroke="#7d8692" stroke-width=".7"/>
      <rect x="${X(0) - 0.5}" y="${Y(P.cuerpo[0][1] - 0.05)}" width="4" height="${Math.max(6, H * 0.1)}" rx="1" fill="#a8121c"/>
      <rect x="${X(P.vidrio.at(-1)[0]) - 8}" y="${Y(P.vidrio.at(-1)[1]) - 6}" width="11" height="6" rx="3" fill="url(#${g})" stroke="${c3}" stroke-width=".7"/>
      ${extras}
      ${[xr, xf].map(x => rueda(x, cy, r, forma === "todoterreno")).join("")}
    </svg>`;
  }

  // Mientras un carro no tiene foto: su dibujo con sus medidas, sobre su color.
  const sinFoto = (v, grande = false) => `<span class="sin-foto con-dibujo${grande ? " grande" : ""}" style="${pinta(v)}" role="img" aria-label="${esc(v.marca + " " + v.modelo)}: ilustración genérica, aún sin foto">
    <span class="sf-etq"><i aria-hidden="true"></i>Ilustración genérica</span>
    ${dibujo(v)}<span class="sf-nombre" aria-hidden="true"><small>${esc(v.marca || "")}</small>${esc(v.modelo || "")}</span></span>`;
  // En listas va la foto chica (img/fotos/m/); la grande solo en la ficha.
  const chica = u => String(u).replace(/^img\/fotos\/(?!m\/)/, "img/fotos/m/");
  // ---------- Color: cada carro tiene el suyo ----------
  // [color de la escena, tinta que se lee encima]. Medidos: la tinta pasa 4.5:1 en todos.
  const TONOS = { rojo: ["#d42c1a", "#fff"], ambar: ["#f7bd1d", "#140d08"], azul: ["#1d52e0", "#fff"], rosa: ["#f48aa6", "#140d08"], verde: ["#0b7d52", "#fff"],
    naranja: ["#f58a1f", "#140d08"], violeta: ["#6a3cda", "#fff"], turquesa: ["#1fb0a4", "#140d08"], lima: ["#b7d433", "#140d08"] };
  // Los recortes (js/recortes.js): el carro sin fondo, sacado de su misma foto, y el color que mejor le queda.
  const RECORTES = window.RECORTES || {};
  const recorteDe = v => { const n = v?.foto?.url && v.foto.url.split("/").pop().replace(/\.\w+$/, ""), x = n && RECORTES[n];
    return x ? { src: `img/recortes/${n}.webp`, mini: `img/recortes/m/${n}.webp`, r: x[0], tono: x[1] } : null; };
  // Los que no tienen color propio (blancos, grises, sin foto) se turnan, sin repetir el del vecino.
  const TONO_DE = (() => { const m = new Map(), ks = Object.keys(TONOS); let i = 0, antes = "";
    for (const [mid, g] of GRUPOS) { let t = recorteDe(g[0])?.tono; if (!t) do t = ks[i++ % ks.length]; while (t === antes); m.set(mid, antes = t); } return m; })();
  const tonoDe = v => TONOS[TONO_DE.get(v?.modelo_id)] || TONOS.rojo;
  const pinta = v => { const [e, ti] = tonoDe(v); return `--e:${e};--ti:${ti}`; };
  const imgRecorte = (c, alt = "", extra = "") => `<img class="t-carro" src="${esc(c.src)}" alt="${esc(alt)}" style="--r:${c.r}" ${extra}>`;
  // El teatro: palabra gigante, sombra y carro parado enfrente. Los nombres largos se parten en dos renglones parejos.
  const renglones = t => { const p = String(t).split(" "); if (t.length < 10 || p.length < 2) return [t];
    let mejor = [t], largo = Infinity; for (let i = 1; i < p.length; i++) { const x = [p.slice(0, i).join(" "), p.slice(i).join(" ")], l = Math.max(x[0].length, x[1].length); if (l < largo) { largo = l; mejor = x; } } return mejor; };
  function teatro(v, palabra, { etq = "div", chico = "", carga = "" } = {}) {
    const c = recorteDe(v), ls = renglones(palabra), n = Math.max(...ls.map((x, i) => x.length + (chico && i === ls.length - 1 ? .9 : 0)));
    return `<div class="teatro${c ? "" : v.foto?.url ? " con-foto" : " con-dibujo"}" style="--n:${n};--l:${ls.length};--r:${c ? c.r : v.foto?.url ? 1.33 : 2.3}">
      <${etq} class="t-palabra"${etq === "div" ? ' aria-hidden="true"' : ""}>${ls.map((x, i) => `<span class="t-ren${i && /[ÁÉÍÓÚÑ]/i.test(x) ? " con-acento" : ""}"><span>${esc(x)}${i === ls.length - 1 && chico ? `<small> ${esc(chico)}</small>` : ""}</span></span>`).join(" ")}</${etq}>
      <div class="t-pieza">${c ? imgRecorte(c, nombreVersion(v), carga) : v.foto?.url ? `<img class="t-carro" src="${esc(v.foto.url)}" alt="${esc(nombreVersion(v))}" ${carga}>` : `<span class="t-carro t-dibujo" role="img" aria-label="${esc(v.marca + " " + v.modelo)}: ilustración genérica, aún sin foto">${dibujo(v)}</span>`}</div>
    </div>`;
  }
  const creditoCorto = v => { const c = recorteDe(v), a = avisoFoto(v); return v.foto?.url ? `${a ? a + " " : ""}Foto: ${v.foto.autor}, ${v.foto.licencia}, Wikimedia Commons${v.foto.nota ? `. ${v.foto.nota}` : ""}${c ? ". Fondo recortado" : ""}` : "Ilustración genérica; aún no tenemos foto"; };
  // Pie de foto: una línea dentro de la imagen; al tocarla se abre la leyenda completa con licencia.
  const ICONO_INFO = '<svg class="info-i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.2"/><path d="M12 11v5.6"/><path d="M12 7.4v.2"/></svg>';
  const pieFoto = (f, largo) => f?.url ? `<details class="credito pie-foto"><summary aria-label="${esc(fotoCorta(f))}, ${esc(f.autor)}. Ver la información completa de la foto"><span>${esc(fotoCorta(f))} · ${esc(f.autor)}</span>${ICONO_INFO}</summary><p>${esc(largo)}${f.pagina ? ` <a href="${esc(f.pagina)}" target="_blank" rel="noopener">Ver la foto original</a>` : ""}</p></details>` : `<p class="credito">${esc(largo)}</p>`;
  document.addEventListener("click", e => document.querySelectorAll(".pie-foto[open]").forEach(d => { if (!d.contains(e.target)) d.open = false; }));
  document.addEventListener("keydown", e => { if (e.key === "Escape") document.querySelectorAll(".pie-foto[open]").forEach(d => { d.open = false; }); });
  // La barra de arriba toma el color de la escena mientras la escena se ve.
  let quitarEscena = null;
  function ponerEscena(tono, el) {
    quitarEscena?.(); if (!tono) return;
    const b = document.body, pon = ([e, ti]) => { b.style.setProperty("--e", e); b.style.setProperty("--ti", ti); }; pon(tono);
    const ver = () => { if (!document.contains(el)) return quitarEscena?.(); b.classList.toggle("en-escena", el.getBoundingClientRect().bottom > 70); };
    addEventListener("scroll", ver, { passive: true }); ver();
    quitarEscena = () => { removeEventListener("scroll", ver); b.classList.remove("en-escena"); quitarEscena = null; };
    return pon;
  }
  const miniatura = v => { const c = recorteDe(v); return c ? `<span class="mini-rec" style="${pinta(v)}"><img src="${esc(c.mini)}" alt="" loading="lazy" decoding="async"></span>` : v.foto?.url ? miniFoto(v) : sinFoto(v); };
  const miniFoto = v => (v.foto?.url ? `<img src="${esc(chica(v.foto.url))}" alt="" loading="lazy" decoding="async">` : sinFoto(v));
  function imagen(v, extra = "", palabra = "") {
    if (palabra || recorteDe(v)) return `<div class="imagen im-escena${palabra ? " con-palabra" : ""}" style="${pinta(v)}">${teatro(v, palabra || " ")}${extra}${pieFoto(v.foto, creditoCorto(v))}</div>`;
    return fotoReal(v, extra);
  }
  function fotoReal(v, extra = "") {
    if (v.foto?.url) { const a = avisoFoto(v), cr = `${a ? a + " " : ""}Foto: ${v.foto.autor}, ${v.foto.licencia}, Wikimedia Commons${v.foto.nota ? `. ${v.foto.nota}` : ""}`;
      return `<div class="imagen"><img src="${esc(v.foto.url)}" alt="${esc(nombreVersion(v))}" loading="lazy">${extra}${pieFoto(v.foto, cr)}</div>`; }
    return `<div class="imagen">${sinFoto(v, true)}${extra}</div>`;
  }

  // Ficha con varias fotos: se desliza con el dedo; cada foto trae su propio crédito.
  const creditoDe = (f, v) => `${avisoFoto({ ...v, foto: f }) ? avisoFoto({ ...v, foto: f }) + " " : ""}Foto: ${f.autor}, ${f.licencia}, Wikimedia Commons${f.nota ? `. ${f.nota}` : ""}`;
  function galeria(v) {
    const fotos = v.foto?.url ? [v.foto, ...(Array.isArray(v.galeria) ? v.galeria.filter(f => f?.url) : [])] : [];
    if (fotos.length < 2) return fotoReal(v);
    const n = fotos.length, nombre = nombreVersion(v);
    return `<div class="galeria" data-n="${n}">
      <div class="imagen galeria-pista" tabindex="0" aria-label="Fotos de ${esc(nombre)}, desliza para ver más">${fotos.map((f, i) =>
        `<figure class="galeria-foto"><img src="${esc(f.url)}" alt="${esc(nombre)}, foto ${i + 1} de ${n}" loading="${i ? "lazy" : "eager"}" decoding="async"></figure>`).join("")}</div>
      <button class="galeria-flecha ant" type="button" aria-label="Foto anterior" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button>
      <button class="galeria-flecha sig" type="button" aria-label="Foto siguiente"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button>
      <span class="galeria-cuenta" aria-live="polite">1 / ${n}</span>
      <div class="galeria-pie">${fotos.map((f, i) => `<div${i ? " hidden" : ""}>${pieFoto(f, creditoDe(f, v))}</div>`).join("")}</div>
    </div>`;
  }
  function activarGaleria(raiz) {
    const g = raiz.querySelector(".galeria"); if (!g) return;
    const pista = g.querySelector(".galeria-pista"), fotos = [...pista.children], n = fotos.length;
    const cuenta = g.querySelector(".galeria-cuenta"), pies = [...g.querySelectorAll(".galeria-pie > div")], ant = g.querySelector(".ant"), sig = g.querySelector(".sig");
    let actual = 0;
    const marcar = () => {
      const i = Math.max(0, Math.min(n - 1, Math.round(pista.scrollLeft / pista.clientWidth)));
      if (i === actual && cuenta.dataset.listo) return;
      actual = i; cuenta.dataset.listo = 1; cuenta.textContent = `${i + 1} / ${n}`;
      pies.forEach((x, j) => { x.hidden = j !== i; }); ant.hidden = i === 0; sig.hidden = i === n - 1;
    };
    const ir = d => pista.scrollTo({ left: (actual + d) * pista.clientWidth, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    pista.addEventListener("scroll", () => requestAnimationFrame(marcar), { passive: true });
    ant.addEventListener("click", () => ir(-1)); sig.addEventListener("click", () => ir(1));
    pista.addEventListener("keydown", e => { if (e.key === "ArrowRight") { e.preventDefault(); ir(1); } if (e.key === "ArrowLeft") { e.preventDefault(); ir(-1); } });
    marcar();
  }

  // ---------- Avisos cortos ----------
  let tiempoToast;
  function toast(texto, deshacer) {
    document.querySelector(".toast")?.remove();
    const t = document.createElement("div");
    t.className = "toast"; t.setAttribute("role", "status"); t.textContent = texto;
    if (deshacer) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "toast-deshacer"; b.textContent = "Deshacer";
      b.onclick = () => { t.remove(); deshacer(); };
      t.append(b);
    }
    document.body.append(t);
    clearTimeout(tiempoToast); tiempoToast = setTimeout(() => t.remove(), deshacer ? 6000 : 2600);
  }

  // ---------- Comparar y guardar ----------
  function alternarComparar(id) {
    if (SEL.includes(id)) SEL = SEL.filter(x => x !== id);
    else if (SEL.length >= MAX_COMPARAR) { toast(`Puedes comparar máximo ${MAX_COMPARAR}. Quita uno en Comparar.`); return false; }
    else { SEL = [...SEL, id]; toast(SEL.length === 1 ? "Agregado. Elige otro para comparar." : `${SEL.length} carros para comparar.`); }
    guardar("comparar", SEL); pintarMenu(); return true;
  }
  function alternarGuardado(id) {
    FAV = FAV.includes(id) ? FAV.filter(x => x !== id) : [...FAV, id];
    guardar("guardados", FAV); pintarMenu();
    toast(FAV.includes(id) ? "Guardado." : "Quitado de guardados.");
  }
  const botonComparar = (id, texto = false) => `<button type="button" class="${texto ? "boton chico con-icono" : "icono-boton"}" data-accion="comparar" data-id="${esc(id)}" aria-pressed="${SEL.includes(id)}" ${texto ? "" : 'aria-label="Comparar" title="Comparar"'}>${ICONOS.comparar}${texto ? "<span>Comparar</span>" : ""}</button>`;
  // En las tarjetas del catálogo: una casilla «Comparar», como en las páginas de las marcas.
  const casillaComparar = id => `<button type="button" class="casilla" data-accion="comparar" data-id="${esc(id)}" aria-pressed="${SEL.includes(id)}"><span class="caja" aria-hidden="true"></span>Comparar</button>`;
  // Compartir: manda la página chica de c/, que trae la foto y el nombre para la tarjeta de WhatsApp.
  // Si la página cambia de dirección, cambia SITIO aquí y en herramientas/partir.py.
  const SITIO = "https://egi03866.github.io/guia-carros-mexico/";
  const botonCompartir = (mid, vid, texto = false) => `<button type="button" class="${texto ? "boton chico con-icono" : "icono-boton"}" data-accion="compartir" data-mid="${esc(mid)}" data-id="${esc(vid)}" ${texto ? "" : 'aria-label="Compartir" title="Compartir"'}>${ICONOS.compartir}${texto ? "<span>Compartir</span>" : ""}</button>`;
  async function compartir(mid, vid) {
    const v = porId(vid), url = `${SITIO}c/${encodeURIComponent(mid)}.html?v=${encodeURIComponent(vid)}`;
    const titulo = v ? `${v.marca} ${v.modelo} ${v.anio_modelo}` : "Guía de carros MX";
    if (navigator.share) { try { await navigator.share({ title: titulo, url }); } catch (e) { } return; }
    try { await navigator.clipboard.writeText(url); toast("Copiamos el enlace. Pégalo en WhatsApp."); }
    catch (e) { prompt("Copia este enlace:", url); }
  }
  const botonGuardar = (id, texto = false) => `<button type="button" class="${texto ? "boton chico con-icono" : "icono-boton"}" data-accion="guardar" data-id="${esc(id)}" aria-pressed="${FAV.includes(id)}" ${texto ? "" : 'aria-label="Guardar" title="Guardar"'}>${ICONOS.guardar}${texto ? "<span>Guardar</span>" : ""}</button>`;

  // ---------- Barra de arriba y menú de abajo ----------
  const barra = document.getElementById("barra");
  const menu = document.getElementById("menu");
  const navSup = document.getElementById("navSup");
  const LOGO = `<a class="logo" href="#/" aria-label="Guía de carros México, inicio"><svg viewBox="0 0 32 32" aria-hidden="true"><rect class="logo-fondo" width="32" height="32"/><path class="logo-trazo" d="M6 10.5h20M10 26l4.6-15.5M22 26l-4.6-15.5" fill="none" stroke-width="1.8" stroke-linecap="square"/><path class="logo-trazo" d="M16 25.5v-3.2M16 19.6v-2.4M16 15v-1.6" fill="none" stroke-width="1.5"/></svg><b>Guía de carros</b><span>México</span></a>`;
  // 01 · Botón sol/luna. Tu elección se guarda en este celular; si nunca lo tocas, sigue el modo de tu celular.
  const SOL = `<svg viewBox="0 0 24 24" aria-hidden="true" class="ic-sol"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>`;
  const LUNA = `<svg viewBox="0 0 24 24" aria-hidden="true" class="ic-luna"><path d="M20 14.6A8.2 8.2 0 0 1 9.4 4a8.2 8.2 0 1 0 10.6 10.6Z"/></svg>`;
  const botonTema = () => { const os = document.documentElement.dataset.theme === "dark";
    return `<button type="button" class="boton-tema" data-accion="tema" aria-label="${os ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}" aria-pressed="${os}"><span class="tema-iconos">${SOL}${LUNA}</span></button>`; };
  function ponerTema(t, desde) {
    const raiz = document.documentElement;
    const aplica = () => { raiz.dataset.theme = t; document.querySelectorAll('meta[name="theme-color"]').forEach(m => m.content = t === "dark" ? "#0a0a0a" : "#ececea");
      document.querySelectorAll(".boton-tema").forEach(b => { b.setAttribute("aria-pressed", t === "dark"); b.setAttribute("aria-label", t === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"); }); };
    try { localStorage.setItem("tema", t); } catch (e) { }
    if (!document.startViewTransition || sinMov() || !desde) return aplica();
    // El color nuevo se abre en círculo desde el botón que tocaste.
    const r = desde.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    raiz.style.setProperty("--tx", x + "px"); raiz.style.setProperty("--ty", y + "px");
    raiz.style.setProperty("--tr", Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + "px");
    raiz.classList.add("cambia-tema");
    document.startViewTransition(aplica).finished.finally(() => raiz.classList.remove("cambia-tema"));
  }
  // Si no elegiste tema y cambias el modo del celular, la página lo sigue.
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", e => { let t = null; try { t = localStorage.getItem("tema"); } catch (_) { } if (!t) ponerTema(e.matches ? "dark" : "light"); try { if (!t) localStorage.removeItem("tema"); } catch (_) { } });
  // Cada pantalla tiene su color: la cabecera lo pinta de lado a lado. En las preguntas cambia con cada una.
  const COLOR_RUTA = { catalogo: "azul", tipo: "azul", top: "ambar", simulador: "verde", comparar: "violeta", guardados: "rosa", resumen: "naranja", "como-calculamos": "turquesa" };
  const COLOR_PREG = ["ambar", "azul", "rosa", "verde", "naranja", "violeta", "turquesa", "rojo", "lima"];
  function vestir() {
    const [, ruta = "", n] = location.hash.split("/"), preg = ruta === "preguntas";
    const el = app.querySelector(preg ? ".preg-pantalla" : ".encabezado"), tono = TONOS[preg ? COLOR_PREG[(Math.max(1, Number(n) || 1) - 1) % COLOR_PREG.length] : COLOR_RUTA[ruta]];
    if (!el || !tono) return;
    el.classList.add("banda"); el.style.setProperty("--e", tono[0]); el.style.setProperty("--ti", tono[1]);
    ponerEscena(tono, el);
  }
  function pintarBarra(titulo, atras) {
    queueMicrotask(vestir);
    barra.innerHTML = titulo
      ? `<button type="button" class="atras" data-atras="${esc(atras || "#/")}" aria-label="Regresar">${ICONOS.atras}</button><span class="titulo-barra">${esc(titulo)}</span>${botonTema()}`
      : `${LOGO}<span class="barra-der"><a class="barra-link" href="#/catalogo" aria-label="Buscar en el catálogo">${ICONOS.buscar}<span>Buscar</span></a>${botonTema()}</span>`;
  }
  function pintarMenu(actual = menu.dataset.actual) {
    menu.dataset.actual = actual || "";
    const items = [["inicio", "#/", "Inicio", ICONOS.casa, 0], ["top", "#/top", "Mi top", ICONOS.top, 0],
      ["catalogo", "#/catalogo", "Catálogo", ICONOS.catalogo, 0], ["comparar", "#/comparar", "Comparar", ICONOS.comparar, SEL.length], ["guardados", "#/guardados", "Guardados", ICONOS.guardar, FAV.length]];
    // En computadora el mismo menú va arriba, con el botón principal al final.
    if (navSup) {
      navSup.innerHTML = `<span class="nav-seg"><span class="nav-luz" aria-hidden="true"></span>${[items[2], items[1], ["simulador", "#/simulador", "Crédito", ICONOS.credito, 0], ...items.slice(3)].map(([k, href, t, i, n]) =>
        `<a href="${href}" ${k === actual ? 'aria-current="page"' : ""}>${t}${n ? `<sup class="globo">${n}</sup>` : ""}</a>`).join("")}</span>`
        + `<a class="cta pildora negra chica" href="#/preguntas/1">Encontrar mi carro<span class="disco chico">${ICONOS.diag}</span></a>`;
      // La pastilla negra se desliza al link que señalas y regresa al de la página actual.
      const seg = navSup.querySelector(".nav-seg"), luz = seg.querySelector(".nav-luz");
      const mover = a => { if (!a) { luz.style.opacity = 0; return; } luz.style.opacity = 1; luz.style.width = a.offsetWidth + "px"; luz.style.transform = `translateX(${a.offsetLeft}px)`; seg.querySelectorAll("a").forEach(x => x.classList.toggle("sobre", x === a)); };
      const base = () => mover(seg.querySelector('[aria-current="page"]'));
      seg.addEventListener("pointerover", e => { const a = e.target.closest("a"); if (a) mover(a); });
      seg.addEventListener("pointerleave", base); seg.addEventListener("focusin", e => mover(e.target.closest("a"))); seg.addEventListener("focusout", base);
      requestAnimationFrame(base); document.fonts?.ready.then(base);
    }
    pintarPila();
    menu.innerHTML = `<ul>${items.map(([k, href, t, i, n]) => `<li><a href="${href}" ${k === actual ? 'aria-current="page"' : ""}>${i}${t}${n ? `<span class="globo">${n}</span>` : ""}</a></li>`).join("")}</ul>`;
  }

  // 10 · Pila de Comparar: las miniaturas de lo que llevas se apilan en una pastilla flotante, con atajo a Comparar.
  const PILA = document.createElement("a"); PILA.className = "pila-comparar"; PILA.href = "#/comparar"; PILA.hidden = true; document.body.append(PILA);
  const RUTAS_PILA = new Set(["catalogo", "tipo", "ficha", "top", "guardados"]);
  function pintarPila() {
    const ruta = document.body.dataset.ruta, vs = SEL.map(porId).filter(Boolean);
    PILA.hidden = !vs.length || !RUTAS_PILA.has(ruta);
    if (PILA.hidden) return;
    PILA.setAttribute("aria-label", `Comparar ${vs.length} ${vs.length === 1 ? "carro" : "carros"}`);
    PILA.innerHTML = `<span class="pila-fotos" aria-hidden="true">${vs.map((v, i) => `<span class="pila-foto" style="--i:${i}">${v.foto?.url ? `<img src="${esc(chica(v.foto.url))}" alt="">` : `<b>${esc(v.marca[0])}</b>`}</span>`).join("")}</span><span class="pila-texto">Comparar <b>${vs.length}</b></span>${ICONOS.sig}`;
  }
  // El carro "vuela" de su tarjeta al botón Comparar, y la pila crece.
  function volarAComparar(boton, id) {
    if (sinMov()) return;
    const v = porId(id), caja = boton.closest(".modelo-fila, .carro, .ficha-hero, .rival, .lugar-comparar, article, li");
    const img = caja?.querySelector("img"), o = (img || boton).getBoundingClientRect();
    const destino = (!PILA.hidden && PILA.querySelector(".pila-fotos")) || [...document.querySelectorAll('#menu a[href="#/comparar"], #navSup a[href="#/comparar"]')].find(a => a.offsetParent);
    if (!destino) return;
    const d = destino.getBoundingClientRect(), t = 56;
    const f = document.createElement("span"); f.className = "vuela"; f.setAttribute("aria-hidden", "true");
    f.innerHTML = v?.foto?.url ? `<img src="${esc(chica(v.foto.url))}" alt="">` : "";
    f.style.cssText = `left:${o.left + o.width / 2 - t / 2}px;top:${o.top + o.height / 2 - t / 2}px`;
    document.body.append(f);
    const dx = d.left + d.width / 2 - (o.left + o.width / 2), dy = d.top + d.height / 2 - (o.top + o.height / 2);
    f.animate([{ transform: "translate(0,0) scale(1.15)", opacity: 0 }, { transform: "translate(0,0) scale(1)", opacity: 1, offset: .18 },
      { transform: `translate(${dx * .55}px, ${dy * .55 - 60}px) scale(.8)`, offset: .6 }, { transform: `translate(${dx}px, ${dy}px) scale(.42)`, opacity: .9 }],
      { duration: 620, easing: "cubic-bezier(.45, 0, .2, 1)" }).finished.then(() => { f.remove(); latido(PILA.hidden ? destino : PILA, "golpe"); });
  }
  // Ficha: al bajar, el nombre se queda atrás y el carro se adelanta. El precio va abajo, fuera de la escena: nada lo tapa.
  let fichaT = 0;
  const profundidadFicha = () => { fichaT = 0;
    const f = app.querySelector(".f-escena"); if (!f || sinMov()) return;
    f.style.setProperty("--s", Math.min(1, Math.max(0, scrollY / (f.offsetHeight || 1))).toFixed(3)); };
  addEventListener("scroll", () => { if (!fichaT) fichaT = requestAnimationFrame(profundidadFicha); }, { passive: true });

  // 08 · En el celular, el menú de abajo se esconde al bajar y regresa al subir (o al llegar al final).
  let yAntes = scrollY, menuT = 0;
  addEventListener("scroll", () => {
    if (menuT) return;
    menuT = requestAnimationFrame(() => { menuT = 0;
      const y = scrollY, dy = y - yAntes, abajo = innerHeight + y >= document.documentElement.scrollHeight - 40;
      if (Math.abs(dy) < 8 && !abajo) return;
      const esconde = dy > 0 && y > 160 && !abajo;
      menu.classList.toggle("escondido", esconde); PILA.classList.toggle("baja", esconde); yAntes = y; });
  }, { passive: true });

  // ---------- Cuestionario ----------
  const visibles = () => PREGUNTAS.filter(q => !q.mostrarSi || q.mostrarSi(R));
  const opciones = q => opcionesDeDatos(q.id, VENTA) || (q.opcionesDe ? q.opcionesDe(R) : q.opciones).map(([v, t, d]) => [v, t, null, d]);
  // Para saber cuánto te alcanza se usa la tasa promedio, no la más baja: así no te quedas corto.
  const TASA_PAGO = TASAS.media;
  // Mensualidad con la tasa más baja y con la promedio: «$X a $Y».
  const rangoMes = (prestamo, meses) => [TASAS.baja, TASAS.media].map(t => pesos(Math.round(mensualidad(prestamo, t, meses, true))));
  const FUENTE_TASA = `<a href="${esc(TASAS.url)}" target="_blank" rel="noopener">${esc(TASAS.fuente)}, ${fechaCorta(TASAS.fecha)}</a>`;
  const alcance = p => Math.floor((p.enganche + prestamoMaximo(p.mensual, TASA_PAGO, p.plazo, true)) / 1000) * 1000;
  function textoRespuesta(q) {
    const r = R[q.id];
    if (q.id === "presupuesto") return R.pago.modo === "credito" ? `A crédito: ${pesos(R.pago.enganche)} de enganche y ${pesos(R.pago.mensual)} al mes (hasta ${pesos(r)})` : r ? "De contado, hasta " + pesos(r) : "Sin límite";
    if (q.tipo === "texto") return r?.trim() ? `«${r.trim()}»` : "Nada en especial";
    if (r == null || (Array.isArray(r) && !r.length) || r === "") return "Me da igual";
    const nombre = Object.fromEntries(opciones(q).map(([v, t]) => [v, t]));
    if (q.ordenada) return r.map((x, i) => `${i + 1}. ${nombre[x]}`).join(", ");
    const txt = Array.isArray(r) ? r.map(x => nombre[x] || x).join(", ") : nombre[r] || r;
    return q.flex && R.flex[q.id] ? txt + " (lo prefiero, no descarto otros)" : txt;
  }
  function conteo() {
    let si = 0, duda = 0; const modelos = new Set();
    for (const v of VENTA) { const e = cumple(v, R).estado; if (e === "si") { si++; modelos.add(famDe(v)); } else if (e === "duda") duda++; }
    return si || duda
      ? `Quedan <b>${modelos.size}</b> ${modelos.size === 1 ? "modelo" : "modelos"} <span>(${si} ${si === 1 ? "versión" : "versiones"})</span>${duda ? ` y <b>${duda}</b> por confirmar` : ""}`
      : "Ninguna versión cumple todo. Prueba a cambiar alguna respuesta.";
  }

  // Cuántos modelos quedarían si eliges esa opción (con lo demás que ya contestaste).
  // En «qué no le puede faltar» y «deportivo» se suman requisitos; en las demás, la opción sola.
  const SE_SUMAN = new Set();
  const CON_CONTEO = new Set(["pasajeros", "atras", "caminos", "carga", "cargador", "transmision", "traccion"]);
  function modelosSi(q, x) {
    // Se cuenta como si fuera obligatorio, para que se vea cuánto pesa cada opción.
    const r = { ...R, flex: { ...R.flex, [q.id]: false }, [q.id]: q.tipo === "uno" ? x : SE_SUMAN.has(q.id) ? [...new Set([...(R[q.id] || []), x])] : [x] };
    const m = new Set();
    for (const v of VENTA) if (cumple(v, r).estado === "si") m.add(famDe(v));
    return m.size;
  }
  const textoModelos = n => (n === 0 ? "ninguno" : n + (n === 1 ? " modelo" : " modelos"));
  const masBarato = () => VENTA.filter(v => num(v.precio_lista_mxn) != null && cumple(v, { ...R, presupuesto: null }).estado === "si").sort((a, b) => num(a.precio_lista_mxn) - num(b.precio_lista_mxn))[0];
  const notaBarato = b => b && num(b.precio_lista_mxn) > R.presupuesto ? `No te alcanza para ninguno: el más barato que cumple con todo (${nombreVersion(b)}) cuesta ${pesos(num(b.precio_lista_mxn))}. Sube el enganche, la mensualidad o el plazo.` : "";
  // Lo que entendimos del detalle que escribiste.
  function entendimos(texto) {
    if (!String(texto || "").trim()) return "";
    const ds = leerDetalle(texto), si = ds.filter(d => !d.nm), nm = ds.filter(d => d.nm);
    const nombre = d => (d.quiere ? d.nombre : "sin " + d.nombre.charAt(0).toLowerCase() + d.nombre.slice(1)) + (d.fuerza > 1 ? " (mucho)" : d.fuerza < 1 ? " (un poco)" : "");
    return (si.length ? `<p class="nota"><b>Entendimos:</b> ${si.map(d => esc(nombre(d))).join(", ")}. Eso sube en tu top a los carros que lo cumplen.</p>` : "")
      + (nm.length ? `<p class="nota"><b>Para preguntar en la agencia:</b> ${nm.map(d => esc(d.nombre.toLowerCase())).join(", ")}. No viene en las fichas de las marcas.</p>` : "")
      + (!ds.length ? `<p class="nota">No reconocimos nada de esto. Prueba con otras palabras o te lo recordamos en tu top para que lo preguntes en la agencia.</p>` : "");
  }
  // La barra del cuestionario crece desde donde estaba en la pregunta anterior (02).
  let PROGRESO_ANTES = 0;
  function pantallaPregunta(n) {
    const qs = visibles();
    n = Math.min(Math.max(1, n), qs.length);
    const q = qs[n - 1];
    pintarBarra("Cuestionario", n > 1 ? `#/preguntas/${n - 1}` : "#/");
    let cuerpo = "", tope = Infinity;
    if (q.tipo === "pago") {
      // La barra va del carro más barato que cumple con lo demás hasta el más caro (= sin límite).
      // Primero los que sí cumplen; si no hay, los que están por confirmar.
      const conPrecio = VENTA.filter(v => num(v.precio_lista_mxn) != null).map(v => [v, cumple(v, { ...R, presupuesto: null }).estado]);
      const siCumplen = conPrecio.filter(([, e]) => e === "si");
      const porConfirmar = !siCumplen.length;
      const candidatos = (porConfirmar ? conPrecio.filter(([, e]) => e === "duda") : siCumplen).map(([v]) => v)
        .sort((a, b) => num(a.precio_lista_mxn) - num(b.precio_lista_mxn));
      const simular = `<p class="nota"><a href="#/simulador">¿No sabes cuánto puedes gastar? Calcúlalo con el simulador de crédito.</a></p>`;
      const P = R.pago;
      const modos = `<div class="opciones modos-pago">${[["contado", "De contado"], ["credito", "A crédito"]].map(([m, t]) =>
        `<label class="opcion" data-marca="✓"><input type="radio" name="modo" value="${m}" ${P.modo === m ? "checked" : ""}> ${t}</label>`).join("")}</div>`;
      if (P.modo === "credito") {
        R.presupuesto = alcance(P); guardarR();
        cuerpo = `${modos}
          <div class="credito-campos">
            <div class="campo"><label for="pg-enganche">¿Cuánto tienes de enganche?</label><div class="entrada-num"><span>$</span>${entradaPesos("pg-enganche", "enganche", P.enganche)}</div></div>
            <div class="campo"><label for="pg-mensual">¿Cuánto puedes pagar al mes?</label><div class="entrada-num"><span>$</span>${entradaPesos("pg-mensual", "mensual", P.mensual)}</div></div>
            <div class="campo"><label for="pg-plazo">¿En cuánto tiempo?</label><select id="pg-plazo" data-k="plazo">${[24, 36, 48, 60, 72].map(m => `<option value="${m}" ${P.plazo === m ? "selected" : ""}>${m} meses (${m / 12} años)</option>`).join("")}</select></div>
          </div>
          <div class="alcance"><span>Te alcanza para un carro de hasta</span><output id="alcance">${pesos(R.presupuesto)}</output>
            <small>Con ${TASA_PAGO}% de interés anual más IVA, sin seguro ni comisión. Con ${TASAS.baja}%, la tasa más baja, te alcanzaría hasta ${pesos(Math.floor((P.enganche + prestamoMaximo(P.mensual, TASAS.baja, P.plazo, true)) / 1000) * 1000)}. Tasas: ${FUENTE_TASA}.</small></div>
          <p class="nota" id="pg-nota">${esc(notaBarato(candidatos[0]))}</p>
          <p class="nota"><a href="#/simulador/capacidad">Ver el cálculo completo en el simulador</a></p>`;
      } else if (!candidatos.length) {
        cuerpo = `${modos}<p class="aviso">Con lo que contestaste no hay ninguna versión, así que el presupuesto no cambia nada. Regresa y quita algún requisito.</p>${simular}`;
      } else {
        const paso = 10000, barato = candidatos[0], caro = candidatos.at(-1);
        const min = Math.floor(num(barato.precio_lista_mxn) / paso) * paso;
        tope = Math.max(min + paso, Math.ceil(num(caro.precio_lista_mxn) / paso) * paso);
        if (R.presupuesto != null && R.presupuesto < min) { R.presupuesto = min; guardarR(); }
        const val = R.presupuesto == null || R.presupuesto >= tope ? tope : R.presupuesto;
        cuerpo = `${modos}<output class="cifra" id="cifra" for="rango">${val >= tope ? "Sin límite" : pesos(val)}</output>
        <input type="range" id="rango" min="${min}" max="${tope}" step="${paso}" value="${val}" aria-label="Presupuesto máximo">
        <div class="rango-extremos"><span>${pesos(min)}</span><span>Sin límite</span></div>
        <p class="nota">${porConfirmar ? "Ninguna versión cumple todo seguro; la barra usa las que están por confirmar. " : ""}El más barato que ${porConfirmar ? "podría cumplir" : "cumple con todo"} es el ${esc(nombreVersion(barato))}, de ${pesos(num(barato.precio_lista_mxn))}. Desde ${pesos(tope)} entran todos.</p>
        ${simular}`;
      }
    } else if (q.tipo === "texto") {
      cuerpo = `<textarea id="detalle" class="caja-detalle" rows="4" maxlength="300" placeholder="${esc(q.ejemplo || "")}">${esc(R[q.id] || "")}</textarea>
        <div id="entendimos" aria-live="polite">${entendimos(R[q.id])}</div>`;
    } else {
      const ops = opciones(q);
      const marcado = x => (q.tipo === "uno" ? R[q.id] === x : (R[q.id] || []).includes(x));
      const input = q.tipo === "uno" ? "radio" : "checkbox";
      cuerpo = `<div class="opciones${ops.some(o => o[3]) ? " con-texto" : ""}">
        ${q.tipo === "uno" && !q.sinIgual ? `<label class="opcion" data-marca="✓"><input type="radio" name="${q.id}" value="" ${!R[q.id] ? "checked" : ""}> Me da igual</label>` : ""}
        ${ops.map(([v, t, c, d], i) => {
          const cm = CON_CONTEO.has(q.id) ? modelosSi(q, v) : null;
          const orden = q.ordenada ? (R[q.id] || []).indexOf(v) + 1 : 0;
          const vacia = c === 0;
          return `<label class="opcion" data-marca="${orden || "✓"}"><input type="${input}" name="${q.id}" value="${esc(v)}" id="op-${i}" ${marcado(v) ? "checked" : ""} ${vacia && !marcado(v) ? "disabled" : ""}>
            <span class="op-texto"><b>${esc(t)}${c != null ? ` <small>${vacia ? "aún no hay" : c}</small>` : ""}${cm != null ? ` <small class="cm" id="cm-${i}">${textoModelos(cm)}</small>` : ""}</b>${d ? `<span>${esc(d)}</span>` : ""}</span></label>`;
        }).join("")}
      </div>
      ${q.flex ? `<div class="modo-flex" role="radiogroup" aria-label="Qué tan importante es">
        <p class="nota">¿Qué tan en serio?</p>
        <div class="opciones con-texto">${[["", "Solo quiero esto", "Quita los que no lo tienen."], ["1", "Lo prefiero, pero no descarto otros", "Los que lo tienen suben en tu top; los demás no se quitan."]].map(([val, t, d]) =>
          `<label class="opcion" data-marca="✓"><input type="radio" name="flex" value="${val}" ${!!R.flex[q.id] === !!val ? "checked" : ""}><span class="op-texto"><b>${t}</b><span>${d}</span></span></label>`).join("")}</div>
      </div>` : ""}`;
    }
    const ultima = n === qs.length;
    const contestada = q.tipo === "pago" ? true : q.tipo === "texto" ? !!R[q.id]?.trim() : Array.isArray(R[q.id]) ? R[q.id].length : !!R[q.id];
    app.innerHTML = `<div class="contenedor pantalla preg-pantalla">
      <div class="seccion">
        <div class="paso-info"><span>Pregunta ${n} de ${qs.length}</span><a href="#/resumen">Ver respuestas</a></div>
        <div class="progreso" aria-hidden="true"><i style="--de:${PROGRESO_ANTES};--a:${n / qs.length}"></i></div>
      </div>
      <fieldset class="pregunta">
        <legend><h1>${esc(q.titulo)}</h1></legend>
        ${q.ayuda ? `<p class="nota">${esc(q.ayuda)}</p>` : ""}
        ${n === 1 ? `<p class="nota">Son ${qs.length} preguntas cortas, unos 3 minutos. Puedes saltar las que quieras y cambiar cualquier respuesta después.</p>` : ""}
        ${cuerpo}
      </fieldset>
      <div class="pie-paso">
        <p class="conteo" id="conteo" aria-live="polite">${conteo()}</p>
        ${!ultima && n >= 6 && contestadas() >= 1 ? `<a class="ya-top" href="#/top">Ver mi top preliminar</a>` : ""}
        <div class="fila-botones">
          <a class="boton" href="${n > 1 ? `#/preguntas/${n - 1}` : "#/"}">Atrás</a>
          <a class="boton principal" id="siguiente" href="${ultima ? "#/resumen" : `#/preguntas/${n + 1}`}">${ultima ? "Ver resumen" : contestada ? "Siguiente" : "Saltar"}</a>
        </div>
      </div>
    </div>`;

    // Al contestar se guarda de inmediato; no hay que darle a "guardar".
    // Casillas y botones de opción se leen con "change" (Safari en iPhone no siempre manda "input");
    // barras y cajas de texto, con "input" para que se actualicen mientras escribes.
    const esMarca = t => t.type === "checkbox" || t.type === "radio";
    const caja = app.querySelector(".pregunta");
    PROGRESO_ANTES = n / qs.length;
    caja.addEventListener("change", e => { if (esMarca(e.target)) alContestar(e); });
    caja.addEventListener("input", e => { if (!esMarca(e.target)) alContestar(e); });
    function alContestar(e) {
      const t = e.target;
      if (q.tipo === "pago") {
        if (t.name === "modo") { R.pago.modo = t.value; if (t.value === "contado") R.presupuesto = null; guardarR(); pantallaPregunta(qs.indexOf(q) + 1); return; }
        if (t.dataset.k) {
          if (t.dataset.pesos != null) ponerComas(t);
          R.pago[t.dataset.k] = t.dataset.pesos != null ? leerPesos(t.value) : Number(t.value);
          R.presupuesto = alcance(R.pago);
          $("#alcance").textContent = pesos(R.presupuesto);
          $("#pg-nota").textContent = notaBarato(masBarato());
          guardarR(); $("#conteo").innerHTML = conteo(); return;
        }
        const n = Number(t.value);
        R.presupuesto = n >= tope ? null : n;
        $("#cifra").textContent = R.presupuesto ? pesos(n) : "Sin límite";
      } else if (q.tipo === "texto") {
        R[q.id] = t.value;
        $("#entendimos").innerHTML = entendimos(t.value);
      } else if (t.name === "flex") {
        R.flex[q.id] = !!t.value;
      } else if (q.tipo === "uno") {
        R[q.id] = t.value || null;
      } else {
        let lista = (R[q.id] || []).filter(x => x !== t.value);
        if (t.checked) {
          if (q.max && lista.length >= q.max) { t.checked = false; toast(`Elige máximo ${q.max}. Quita una primero.`); return; }
          lista.push(t.value);
        }
        R[q.id] = lista;
        if (q.ordenada) app.querySelectorAll(".opcion").forEach(l => { const i = lista.indexOf(l.querySelector("input").value); l.dataset.marca = i >= 0 ? i + 1 : "✓"; });
      }
      guardarR();
      $("#conteo").innerHTML = conteo(); latido($("#conteo b"));
      if (CON_CONTEO.has(q.id)) opciones(q).forEach(([v], i) => { const e = $("#cm-" + i); if (e) e.textContent = textoModelos(modelosSi(q, v)); });
      const ok = Array.isArray(R[q.id]) ? R[q.id].length : q.tipo === "pago" || !!String(R[q.id] || "").trim();
      if (!ultima) $("#siguiente").textContent = ok ? "Siguiente" : "Saltar";
    }
  }

  // ---------- Cómo calculamos el orden ----------
  function pantallaComo() {
    pintarBarra("Cómo calculamos el orden", "#/top");
    const w = pesosCriterios(R), tuyos = Object.entries(w).sort((a, b) => b[1] - a[1]), total = tuyos.reduce((s, [, n]) => s + n, 0);
    app.innerHTML = `<div class="contenedor pantalla como">
      <div class="encabezado"><h1>Cómo calculamos el orden</h1>
        <p>No hay un «mejor carro» en general. El top dice cuál cumple mejor con lo que tú pediste, comparando solo datos que publican las marcas y sus distribuidores.</p></div>
      <section class="seccion"><h2>1. Quitamos los que no te sirven</h2>
        <p>Si un carro no cumple algo que pediste como requisito (presupuesto, pasajeros, combustible, terracería, carga…), sale de la lista. Si la marca no publica un dato que hace falta para saberlo, el carro va en «Por confirmar».</p></section>
      <section class="seccion"><h2>2. Comparamos en lo que te importa</h2>
        <p>En cada cosa que te importa, el mejor de la lista saca 100 y el peor 0; los demás quedan en medio. El precio se compara en proporción: bajar de $600 mil a $300 mil pesa lo mismo que bajar de $3 a $1.5 millones.</p>
        <p>Cada cosa pesa distinto. Tus 3 prioridades pesan 3, 2 y 1. Cada uso que elegiste suma un poco más (el principal, el doble). Lo que escribiste con tus palabras pesa casi como una prioridad.</p>
        <p>Tu presupuesto también cuenta, no solo como tope. Si puedes pagar $1,200,000, no buscas lo mismo que alguien con $400,000, así que suben los carros que aprovechan lo que tienes. Pesa un tercio del total y desde 85% de tu presupuesto ya cuenta completo, para no empujarte al más caro. No aplica si pusiste el precio entre tus prioridades, si es tu primer carro, si es para plataformas, si manejas buscando gastar poco o si es para carga pesada.</p>
        ${tuyos.length ? `<div class="pesos">${tuyos.map(([c, n]) => `<div><span>${esc(CRITERIOS[c].texto[0].toUpperCase() + CRITERIOS[c].texto.slice(1))}</span><i style="width:${Math.max(4, Math.round(n / tuyos[0][1] * 100))}%"></i><b>${Math.round(n / total * 100)}%</b></div>`).join("")}</div>
          <p class="nota">Con tus respuestas de ahorita, así pesa cada cosa.</p>` : ""}</section>
      <section class="seccion"><h2>3. Seguridad</h2>
        <p>Junta tres cosas: las 4 ayudas de manejo (frenado de emergencia, cámara de reversa, punto ciego y crucero adaptativo) pesan 40%, las bolsas de aire 30% y la prueba de choque de Latin NCAP 30%.</p>
        <p>Si Latin NCAP no ha probado el carro sale como <b>«Sin evaluar»</b>, y eso no cuenta como mala calificación: la seguridad se calcula con lo demás. Si probó una versión parecida, de otro país o con otras bolsas de aire, te la enseñamos junto al carro, pero no suma ni resta.</p></section>
      <section class="seccion"><h2>4. Cuando falta un dato</h2>
        <p>Si la marca no publica un dato, en ese punto el carro cuenta como uno típico de la lista (a la mitad), sin premiar ni castigar. Pero si es una de tus 3 prioridades, cuenta como uno de los de abajo y lleva el aviso <b>«Faltan datos importantes»</b>. Así ningún carro gana por no publicar información.</p>
        <p>Si menos de 40% de los carros de tu lista publica un dato, ese punto no se usa: lo cambiamos por uno parecido (por ejemplo, 0 a 100 por peso y potencia) y lo decimos arriba del top, junto con la confianza del resultado.</p>
        <p>Si pides carro para pista, las SUV van debajo de coupés, convertibles, sedanes y hatchbacks, salvo que hayas marcado SUV. Al que no publica su 0 a 100 no lo tomamos como lento: usamos sus kilos por caballo, si publica peso y potencia, y te lo decimos en su tarjeta.</p>
        <p>La cajuela solo se compara cuando se midió igual: si llevas a 6 o más, la que queda con la tercera fila en uso; si no, la de detrás de la segunda. Si Latin NCAP le dio de 0 a 2 estrellas a uno casi igual y con las mismas bolsas de aire, le resta en seguridad; y cuando pides seguridad o llevas a la familia, los de 2 bolsas van al final. Con carga pesada, primero va la que más kilos aguanta. El gasto se compara en pesos por km para que los eléctricos entren parejo: ${esc(ENERGIA.nota)}.</p>
        <p>En seguridad pasa igual: si la marca no publica sus bolsas de aire o sus ayudas, esa parte cuenta a la mitad.</p></section>
      <section class="seccion"><h2>5. Lo que no medimos</h2>
        <p>Comodidad, confiabilidad, costo de mantenimiento, refacciones o cómo se siente al manejar no vienen en las fichas de las marcas, así que no entran en el orden. Pregúntalo en la agencia y haz una prueba de manejo.</p>
        <p class="nota">Esta guía no vende carros ni cobra a las marcas.</p></section>
      <a class="boton principal" href="#/top">Regresar a mi top</a>
    </div>`;
  }

  function pantallaResumen() {
    pintarBarra("Tus respuestas", `#/preguntas/${visibles().length}`);
    const qs = visibles();
    app.innerHTML = `<div class="contenedor pantalla">
      <div class="encabezado"><h1>Tus respuestas</h1><p>Toca una para cambiarla.</p></div>
      <div class="tarjeta resumen-respuestas">${qs.map((q, i) => `<a href="#/preguntas/${i + 1}">${esc(q.titulo)}<span>${esc(textoRespuesta(q))}</span>${ICONOS.sig}</a>`).join("")}</div>
      <p class="conteo">${conteo()}</p>
      <div class="fila-botones"><a class="boton principal" href="#/top">Ver mi top</a><button type="button" class="boton reiniciar mantener" data-accion="borrar" data-mantener="Mantén presionado para borrar tus respuestas"><span class="mantener-relleno" aria-hidden="true"></span>${ICONOS.reiniciar}Empezar de nuevo</button></div>
    </div>`;
  }

  // ---------- Inicio ----------
  function pantallaInicio() {
    pintarBarra();
    const cuantasVan = contestadas(), hay = cuantasVan > 0;
    // Seguir = ir a la pregunta que sigue a la última que contestaste.
    const qs = visibles();
    const ultima = Math.max(...qs.map((q, i) => (contestoEsta(q) ? i + 1 : 0)));
    const seguir = ultima >= qs.length ? "#/resumen" : `#/preguntas/${ultima + 1}`;
    const fecha = new Date(DATOS.actualizado + "T12:00:00").toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });
    const tipos = opcionesDeDatos("tipo", VENTA).filter(([, , c]) => c);
    const marcas = [...new Set(VENTA.map(v => v.marca))].sort().map(m => {
      const vs = VENTA.filter(v => v.marca === m);
      return { m, modelos: new Set(vs.map(famDe)).size, desde: precioDesde(vs) };
    });
    // Portada: cinco carros que se turnan, cada uno con su color. "der" = la trompa apunta a la derecha, para que entre manejando hacia allá.
    const PORTADAS = [["nissan-sentra-2026", "der"], ["hyundai-grand-i10-hb-2027", ""], ["toyota-rav4-hev", ""], ["mazda-cx-30", ""], ["chevrolet-spark-euv", ""]];
    const portadas = PORTADAS.map(([n, lado]) => { const v = VENTA.find(x => x.foto?.url?.split("/").pop().startsWith(n + ".") && recorteDe(x)); return v && { v, lado, src: recorteDe(v).src }; }).filter(Boolean);
    if (!portadas.length) { const x = VENTA.find(recorteDe) || VENTA[0]; portadas.push({ v: x, lado: "", src: recorteDe(x)?.src || x.foto?.url || "" }); }
    const TIPOS_PORTADA = {};
    const fotoDe = t => VENTA.find(v => valor(v.carroceria) === t && v.foto?.url?.includes("/" + TIPOS_PORTADA[t] + ".")) || VENTA.find(v => valor(v.carroceria) === t && recorteDe(v)) || VENTA.find(v => valor(v.carroceria) === t && v.foto?.url);
    const mesCorto = fechaCorta(DATOS.actualizado);
    // «entre el 22 y el 28 de diciembre»: no todos los precios se vieron el mismo día.
    const [f1, f2] = (DATOS.precios_fechas || [DATOS.actualizado, DATOS.actualizado]).map(f => new Date(f + "T12:00:00")), mes = f => f.toLocaleDateString("es-MX", { month: "long" });
    const rangoPrecios = +f1 === +f2 ? `el ${f2.getDate()} de ${mes(f2)}` : `entre el ${f1.getDate()}${mes(f1) === mes(f2) ? "" : " de " + mes(f1)} y el ${f2.getDate()} de ${mes(f2)}`;
    const desdeDe = x => precioDesde(VENTA.filter(v => v.modelo_id === x.modelo_id));
    const placa = x => `<span><small>${esc(x.marca)}</small><b>${esc(x.modelo)}${typeof x.anio_modelo === "number" ? " " + x.anio_modelo : ""}</b></span>${desdeDe(x) ? `<span class="h-placa-precio"><small>desde</small>${pesos(desdeDe(x))}</span>` : ""}<span class="disco">${ICONOS.diag}</span>`;
    const escenaDe = (x, i) => teatro(x.v, x.v.modelo);
    const n2 = n => String(n).padStart(2, "0");
    // La frase del manifiesto: cada palabra se llena de gris a blanco al bajar.
    const frase = "No vendemos carros ni cobramos a las marcas. Juntamos lo que publican ellas y sus distribuidores, el precio, el motor, la seguridad y el equipo, para que escojas con datos y no con opiniones.";
    app.innerHTML = `<div class="inicio">
      <section class="h-hero escena" aria-roledescription="carrusel">
        <div class="e-tela" aria-hidden="true"></div>
        <canvas class="h-cielo" aria-hidden="true"></canvas>
        <div class="e-pista">${escenaDe(portadas[0], 0)}</div>
        <div class="e-abajo">
          <div class="h-izq">
            <p class="h-ojo"><i aria-hidden="true"></i>Carros nuevos en México</p>
            <h1 class="h-titulo"><span class="h-linea"><span>Tu próximo</span></span> <span class="h-linea"><span>carro<sup>(${MODELOS_VENTA})</sup></span></span></h1>
          </div>
          <div class="h-sobre">
            <p class="h-texto">Contestas ${qs.length} preguntas (o ve un top preliminar desde la 6) y ordenamos ${MODELOS_VENTA} modelos de ${marcas.length} marcas. El precio y la ficha técnica salen de las marcas y sus distribuidores.</p>
            <div class="h-botones">
              <a class="pildora negra" href="${hay ? seguir : "#/preguntas/1"}">${hay ? "Seguir con las preguntas" : "Empezar las preguntas"}<span class="disco">${ICONOS.diag}</span></a>
              <a class="pildora clara" href="${hay ? "#/top" : "#/catalogo"}">${hay ? "Ver mi top" : "Ver el catálogo"}</a>
            </div>
            ${hay ? `<p class="h-hecho">Ya contestaste ${cuantasVan} de ${qs.length}. <button type="button" class="boton texto mantener" data-accion="borrar" data-mantener="Mantén presionado para empezar de nuevo"><span class="mantener-relleno" aria-hidden="true"></span>Empezar de nuevo</button></p>` : ""}
          </div>
          <div class="e-carro">
            <a class="h-placa" href="#/ficha/${esc(portadas[0].v.modelo_id)}" aria-live="polite">${placa(portadas[0].v)}</a>
            ${portadas.length > 1 ? `<div class="e-llaves" role="group" aria-label="Cambiar de carro">${portadas.map((x, i) => `<button type="button" data-i="${i}" aria-pressed="${!i}" aria-label="${esc(x.v.marca + " " + x.v.modelo)}" style="${pinta(x.v)}"><img src="${esc(recorteDe(x.v)?.mini || "")}" alt=""><i aria-hidden="true"></i></button>`).join("")}</div>` : ""}
            <p class="h-credito">${esc(creditoCorto(portadas[0].v))}</p>
          </div>
        </div>
      </section>
      <section class="h-datos">
        <a class="h-dato" href="#/catalogo"><b>${MODELOS_VENTA}</b><span>modelos a la venta</span><span class="h-dato-barra">Ver catálogo<span class="disco chico">${ICONOS.diag}</span></span></a>
        <div class="h-dato"><b>${VENTA.length}</b><span>versiones, ${CON_PRECIO} con precio</span></div>
        <div class="h-dato"><b>${marcas.length}</b><span>marcas, de ${esc(marcas[0]?.m || "")} a ${esc(marcas[marcas.length - 1]?.m || "")}</span></div>
        <div class="h-dato h-dato-buscar"><b>${esc(mesCorto)}</b><span>Precios consultados ${rangoPrecios}</span>
          <form class="buscador h-buscar" id="buscarInicio" role="search"><span class="sr-only">Buscar un carro</span>${ICONOS.buscar}<input type="search" name="q" placeholder="Busca una marca o un modelo" autocomplete="off"></form>
          <div class="marcas-inicio" id="marcasInicio" hidden aria-label="Todas las marcas">${marcas.map(({ m }) => `<a class="opcion pequena" href="#/catalogo/${encodeURIComponent(m)}">${esc(m)}</a>`).join("")}</div></div>
      </section>

      <div class="h-barra"><span>${DATOS.n_fuentes} <i>fuentes de marcas, distribuidores y Latin NCAP</i></span><a href="#manifiesto" data-ir="manifiesto">Baja para ver<span class="disco chico">${ICONOS.abajo}</span></a><span><i>Cero</i> opiniones</span></div>

      <section class="h-negra" id="manifiesto">
        <p class="h-frase">${frase.split(" ").map(w => `<span>${esc(w)}</span>`).join(" ")}</p>
        <p class="h-sub">Cada dato lleva su fuente. <span>Si la marca no lo publica, dice N/D.</span></p>
        <div class="h-panel">
          <h2>Así se arma<br>cada ficha</h2>
          <div class="h-panel-cards">
            <div class="h-card claro"><b>${DATOS.n_fuentes}</b><span>fuentes</span><p>${Object.entries(DATOS.tipos_fuente || {}).map(([t, n]) => `${n} de ${{ "Marca México": "las marcas en México", "Distribuidor": "distribuidores", "EE. UU.": "las marcas en Estados Unidos", "Marca, otro país": "la marca en otro país", "Prensa": "la prensa", "Latin NCAP": "Latin NCAP, para las pruebas de choque" }[t] || t}`).join(", ")}. Cada una lleva su etiqueta.</p></div>
            <div class="h-card"><b>Fuente</b><span>al final de cada sección</span><p>Toca «Ver fuente» al final de cada sección y salen las ligas de donde vienen sus datos, para que las revises.</p></div>
            <div class="h-card"><b>N/D</b><span>sin inventar</span><p>Si la marca no publica un dato, sale como N/D en lugar de adivinarlo.</p></div>
          </div>
        </div>
      </section>

      <section class="h-seccion">
        <div class="h-cab"><p class="h-etq">[ 01 ] Por tipo</p><h2>Empieza por la carrocería</h2><a class="pildora clara chica" href="#/catalogo">Ver los ${MODELOS_VENTA}<span class="disco chico">${ICONOS.diag}</span></a></div>
        <ul class="h-tipos">${tipos.map(([t], i) => { const f = fotoDe(t), vs = VENTA.filter(v => valor(v.carroceria) === t), n = new Set(vs.map(famDe)).size, d = precioDesde(vs);
          const [te, ti] = TONOS[["rosa", "azul", "rojo", "ambar", "verde", "naranja", "violeta"][i % 7]], piel = `--e:${te};--ti:${ti}`; return `<li><a style="${piel}" href="#/tipo/${encodeURIComponent(t)}"><span class="h-tipo-foto">${f ? miniatura(f).replace(pinta(f), piel) : dibujo({ carroceria: { valor: t } })}</span>
            <span class="h-tipo-n">${n2(i + 1)} / ${n2(tipos.length)}</span><b>${esc(t)}</b><small>${n} ${n === 1 ? "modelo" : "modelos"}${d ? " · desde " + pesos(d) : ""}</small><span class="disco">${ICONOS.diag}</span></a></li>`; }).join("")}</ul>
      </section>

      <section class="h-seccion">
        <div class="h-cab"><p class="h-etq">[ 02 ] Por marca</p><h2>${marcas.length} marcas, un mismo formato</h2></div>
        <div class="h-marcas" id="hMarcas">${[...marcas].sort((a, b) => lugarMarca(a.m) - lugarMarca(b.m) || a.m.localeCompare(b.m)).map((x, i) => `<a class="marca-fila${i >= 8 ? " de-mas" : ""}" href="#/catalogo/${encodeURIComponent(x.m)}"><b>${esc(x.m)}</b>
          <span>${x.modelos} ${x.modelos === 1 ? "modelo" : "modelos"}</span><span class="desde">${x.desde ? "desde " + pesos(x.desde) : ""}</span>${ICONOS.diag}</a>`).join("")}</div>
        ${marcas.length > 8 ? `<button type="button" class="boton ver-marcas" data-accion="ver-marcas" aria-controls="hMarcas" aria-expanded="false">Ver todas las marcas <small>${marcas.length}</small></button>` : ""}
        <p class="nota">Primero, las que más venden en México de las que están en la guía (noviembre de 2026).</p>
      </section>

      <section class="h-seccion">
        <div class="h-cab"><p class="h-etq">[ 03 ] Herramientas</p><h2>Para decidir con calma</h2></div>
        <div class="h-herr">
          <a class="h-herr-card oscuro" href="#/comparar"><span class="ico">${ICONOS.comparar}</span><b>Comparar</b><p>Hasta ${MAX_COMPARAR} versiones lado a lado, con un veredicto por precio, seguridad, espacio, consumo, desempeño y equipo.</p><span class="disco">${ICONOS.diag}</span></a>
          <a class="h-herr-card" href="#/simulador"><span class="ico">${ICONOS.credito}</span><b>Simulador de crédito</b><p>Cuánto pagarías al mes por un carro, o cuánto carro te alcanza con tu enganche y tu mensualidad.</p><span class="disco">${ICONOS.diag}</span></a>
          <a class="h-herr-card" href="#/guardados"><span class="ico">${ICONOS.guardar}</span><b>Guardados${FAV.length ? ` <sup>${FAV.length}</sup>` : ""}</b><p>Los carros que marcaste con el corazón, para verlos después sin buscarlos otra vez.</p><span class="disco">${ICONOS.diag}</span></a>
        </div>
      </section>
      ${hay ? `<div class="h-seccion"><button type="button" class="boton reiniciar mantener" data-accion="borrar" data-mantener="Mantén presionado para borrar tus respuestas"><span class="mantener-relleno" aria-hidden="true"></span>${ICONOS.reiniciar}Borrar mis respuestas y empezar de cero</button></div>` : ""}
    </div>`;
    activarInicio(portadas, placa, escenaDe);
  }

  // Inicio: el título sube al cargar y la frase se llena al bajar.
  let quitarInicio = null;
  // ---------- Fondo de la portada: un horizonte de luz, como los faros de un carro de noche ----------
  // WebGL sin librerías. La luz se acerca a donde pones el mouse o el dedo; al tocar, sale una onda por el arco;
  // al bajar, el horizonte se hunde. Duerme si no se ve; con "reducir movimiento" queda un cuadro quieto.
  // Si el celular no tiene WebGL, queda el degradado de CSS.
  const CIELO_BASE = `precision highp float;
uniform vec2 r, m; uniform float t, e, s, mi; uniform vec3 P, a, b, c, d; uniform vec4 F;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float f(vec2 p){float v=0.,k=.5;for(int i=0;i<4;i++){v+=k*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;k*=.5;}return v;}
`;
  // Fondo de la portada. a = fondo, b = tinta, c = rojo de la marca, d = luz.
  const FONDOS = {
    // Túnel de viento: líneas de aire que se abren alrededor de tu dedo, como en una prueba aerodinámica.
    viento: { oscuro: false, fs: `void main(){
  vec2 u=(gl_FragCoord.xy-.5*r)/r.y; vec2 q=u-m; float rr=dot(q,q);
  float R2=.010*mi;
  float psi=u.y-R2*q.y/max(rr,R2*.9);
  vec2 qb=u-vec2((F.x+F.z)*.5,(F.y+F.w)*.5); vec2 hb=vec2((F.z-F.x)*.5,(F.w-F.y)*.5)+.02;
  vec2 k2=qb/hb; float cuerpo=1./(1.+pow(dot(k2,k2),2.)); psi-=qb.y*cuerpo*.55*step(.01,hb.x);
  psi+=(f(vec2(u.x*1.1-t*.045,u.y*1.4+t*.012))-.5)*.10;
  float pt=max(0.,t-P.z); psi+=.006*sin((length(u-P.xy)-pt*.7)*60.)*exp(-pow(length(u-P.xy)-pt*.7,2.)*60.)*exp(-pt*1.5)*step(0.,P.z);
  float N=34., kk=floor(psi*N+.5), L=1.-smoothstep(.0,.055,abs(fract(psi*N+.5)-.5));
  L*=smoothstep(R2*.75,R2*1.15,rr)+(1.-mi);
  float dash=.6+.4*smoothstep(.15,.6,fract(u.x*.7-t*(.05+.03*h(vec2(kk,1.)))+h(vec2(kk,2.))));
  float acc=step(.94,h(vec2(kk,3.)));
  float A=L*(.13+.3*acc)*dash*e; gl_FragColor=vec4(b*A,A);}` },
  };
  const FONDO = "viento";
  function cieloPortada(cv, quieto) {
    if (!cv) return () => {};
    const gl = cv.getContext("webgl", { alpha: true, antialias: false, powerPreference: "low-power" });
    if (!gl) { cv.hidden = true; return () => {}; }
    const sh = (tipo, src) => { const x = gl.createShader(tipo); gl.shaderSource(x, src); gl.compileShader(x); return x; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, "attribute vec2 v;void main(){gl_Position=vec4(v,0.,1.);}"));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, CIELO_BASE + FONDOS[FONDO].fs)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { cv.hidden = true; return () => {}; }
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const lugar = gl.getAttribLocation(pr, "v"); gl.enableVertexAttribArray(lugar); gl.vertexAttribPointer(lugar, 2, gl.FLOAT, false, 0, 0);
    const U = {}; ["r", "t", "e", "s", "F", "mi", "m", "P", "a", "b", "c", "d"].forEach(k => U[k] = gl.getUniformLocation(pr, k));
    // Las líneas de aire van con la tinta de la escena (clara u oscura), encima del color del carro.
    const sec = cv.parentElement;
    const ponColores = () => { const o = getComputedStyle(sec).getPropertyValue("--ti").trim() !== "#fff"; gl.uniform3f(U.b, ...(o ? [.08, .05, .03] : [1, 1, 1])); };
    ponColores(); const mo = new MutationObserver(() => { ponColores(); talla(); pinta(); }); mo.observe(sec, { attributes: true, attributeFilter: ["data-tono"] });
    gl.uniform3f(U.P, 0, 0, -1);
    let raf = 0, ve = true, t = 8, antes = 0, esc = Math.min(devicePixelRatio || 1, 1.25), lentos = 0, ini = performance.now();
    let mx = 0, my = 0, tx = 0, ty = .2, mi = 0, tmi = 0;
    const talla = () => { cv.width = Math.max(1, cv.clientWidth * esc); cv.height = Math.max(1, cv.clientHeight * esc); gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(U.r, cv.width, cv.height);
      // Dónde está la foto (en las mismas unidades del dibujo), para que el fondo la rodee y no se meta con el texto.
      const foto = sec.querySelector(".t-pieza"), q = cv.getBoundingClientRect(), H = q.height || 1;
      if (foto) { const f = foto.getBoundingClientRect(), X = x => (x - q.left - q.width / 2) / H, Y = y => (q.top + q.height / 2 - y) / H;
        gl.uniform4f(U.F, X(f.left), Y(f.bottom), X(f.right), Y(f.top)); } else gl.uniform4f(U.F, 0, 0, 0, 0); };
    const aU = (x, y) => { const q = cv.getBoundingClientRect(); return [(x - q.left - q.width / 2) / q.height, (q.top + q.height / 2 - y) / q.height]; };
    const pinta = () => {
      const intro = quieto ? 1 : Math.min(1, (performance.now() - ini) / 1600), e = 1 - Math.pow(1 - intro, 3);
      mx += (tx - mx) * .08; my += (ty - my) * .08; mi += (tmi - mi) * .06;
      const alto = sec.offsetHeight || 1, s = quieto ? 0 : Math.min(1, Math.max(0, -sec.getBoundingClientRect().top / alto));
      gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform1f(U.t, t); gl.uniform1f(U.e, e); gl.uniform1f(U.s, s); gl.uniform1f(U.mi, mi); gl.uniform2f(U.m, mx, my);
      gl.drawArrays(gl.TRIANGLES, 0, 3); };
    const bucle = ya => { raf = 0; if (!ve || document.hidden || quieto) return;
      const ms = antes ? ya - antes : 16; antes = ya; t += Math.min(ms, 50) / 1000;
      if (ms > 24 && ms < 250 && ++lentos > 40 && esc > .5) { esc *= .75; lentos = 0; talla(); }
      pinta(); raf = requestAnimationFrame(bucle); };
    const anda = () => { if (!raf && !quieto) { antes = 0; raf = requestAnimationFrame(bucle); } };
    const ro = new ResizeObserver(() => { talla(); pinta(); anda(); }); ro.observe(cv); ro.observe(sec);
    const io = new IntersectionObserver(([x]) => { ve = x.isIntersecting; if (ve) anda(); }); io.observe(cv);
    // La luz sigue al mouse o al dedo en toda la portada; al tocar, sale una onda.
    const mueve = ev => { [tx, ty] = aU(ev.clientX, ev.clientY); tmi = 1; };
    const sale = () => { tmi = 0; };
    const toca = ev => { const [x, y] = aU(ev.clientX, ev.clientY); tx = x; ty = y; tmi = 1; gl.uniform3f(U.P, x, y, t); };
    if (!quieto) { sec.addEventListener("pointermove", mueve, { passive: true }); sec.addEventListener("pointerleave", sale); sec.addEventListener("pointerdown", toca, { passive: true });
      sec.addEventListener("pointerup", ev => { if (ev.pointerType !== "mouse") setTimeout(sale, 900); }); }
    const vis = () => anda(); document.addEventListener("visibilitychange", vis);
    cv.addEventListener("webglcontextlost", () => { ve = false; cv.hidden = true; });
    talla(); pinta(); anda();
    return () => { cancelAnimationFrame(raf); raf = 0; ve = false; ro.disconnect(); mo.disconnect(); io.disconnect(); document.removeEventListener("visibilitychange", vis); gl.getExtension("WEBGL_lose_context")?.loseContext(); };
  }
  function activarInicio(portadas, placa, escenaDe) {
    quitarInicio?.();
    const frase = app.querySelector(".h-frase"); if (!frase) return;
    const palabras = [...frase.children];
    const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pintar = () => {
      if (!document.contains(frase)) { quitarInicio?.(); return; }
      const r = frase.getBoundingClientRect(), vh = innerHeight;
      const p = quieto ? 1 : Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (r.height + vh * 0.35)));
      const hasta = p * (palabras.length + 3);
      palabras.forEach((w, i) => w.style.setProperty("--f", Math.min(1, Math.max(0, (hasta - i) / 3)).toFixed(2)));
    };
    let pedido = 0;
    // Al bajar, la palabra se queda atrás y el carro se adelanta: dos capas a distinta velocidad.
    const sec = app.querySelector(".h-hero"), pista = sec.querySelector(".e-pista"), tela = sec.querySelector(".e-tela");
    const capas = () => { if (!quieto) pista.style.setProperty("--s", Math.min(1, Math.max(0, scrollY / (sec.offsetHeight || 1))).toFixed(3)); };
    const alBajar = () => { if (!pedido) pedido = requestAnimationFrame(() => { pedido = 0; pintar(); capas(); }); };
    addEventListener("scroll", alBajar, { passive: true }); addEventListener("resize", alBajar);
    // Portada: cambia de carro cada 7 s hasta que tú escoges uno. El color nuevo barre la pantalla,
    // el carro que estaba se va manejando y el nuevo llega hacia donde apunta su trompa.
    const llaves = [...sec.querySelectorAll(".e-llaves button")];
    const tonoEscena = ponerEscena(tonoDe(portadas[0].v), sec);
    const vestir = v => { const [e, ti] = tonoDe(v); sec.style.setProperty("--e", e); sec.style.setProperty("--ti", ti); sec.dataset.tono = e; };
    vestir(portadas[0].v);
    let turno = 0, reloj = 0, ocupado = false;
    const parar = () => { clearInterval(reloj); reloj = 0; sec.classList.add("manual"); };
    const listo = src => { const i = new Image(); i.src = src; return i.decode ? i.decode().catch(() => { }) : Promise.resolve(); };
    async function ir(n) {
      n = (n + portadas.length) % portadas.length; if (n === turno || ocupado) return; ocupado = true;
      const x = portadas[n]; await listo(x.src); if (!document.contains(sec)) return;
      const viejo = pista.firstElementChild, sale = portadas[turno].lado === "der" ? 1 : -1, entra = x.lado === "der" ? -1 : 1;
      turno = n; llaves.forEach((b, i) => b.setAttribute("aria-pressed", i === n));
      pista.insertAdjacentHTML("beforeend", escenaDe(x, n)); const nuevo = pista.lastElementChild;
      const cambia = () => { vestir(x.v); tonoEscena?.(tonoDe(x.v)); const pl = sec.querySelector(".h-placa"); pl.innerHTML = placa(x.v); pl.href = `#/ficha/${x.v.modelo_id}`; sec.querySelector(".h-credito").textContent = creditoCorto(x.v); };
      if (quieto) { viejo.remove(); cambia(); ocupado = false; return; }
      const curva = "cubic-bezier(.77, 0, .175, 1)", llega = "cubic-bezier(.16, 1, .3, 1)";
      tela.style.background = tonoDe(x.v)[0];
      const barrido = tela.animate([{ clipPath: entra > 0 ? "inset(0 0 0 100%)" : "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: 760, easing: curva, fill: "both" });
      viejo.querySelector(".t-pieza").animate([{ transform: "none" }, { transform: `translateX(${sale * 90}vw)` }], { duration: 620, easing: "cubic-bezier(.6, 0, .8, .3)", fill: "both" });
      viejo.querySelector(".t-palabra").animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, fill: "both" });
      nuevo.querySelector(".t-pieza").animate([{ transform: `translateX(${entra * 95}vw)` }, { transform: "none" }], { duration: 1150, delay: 300, easing: llega, fill: "backwards" });
      nuevo.querySelectorAll(".t-ren > span").forEach((el, i) => el.animate([{ transform: "translateY(110%)" }, { transform: "none" }], { duration: 850, delay: 420 + i * 70, easing: llega, fill: "backwards" }));
      setTimeout(cambia, 400);
      await barrido.finished.catch(() => { }); barrido.cancel(); tela.style.background = "";
      setTimeout(() => { viejo.remove(); ocupado = false; }, 350);
    }
    if (portadas.length > 1) {
      if (!quieto) reloj = setInterval(() => { if (!document.hidden && document.contains(sec) && scrollY < sec.offsetHeight * .6) ir(turno + 1); }, 7000); else sec.classList.add("manual");
      llaves.forEach((b, i) => b.addEventListener("click", () => { parar(); ir(i); }));
      let x0 = null, y0 = 0;
      pista.addEventListener("pointerdown", e => { x0 = e.clientX; y0 = e.clientY; });
      addEventListener("pointerup", suelta); addEventListener("pointercancel", nada);
      function suelta(e) { if (x0 == null) return; const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null; if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4) { parar(); ir(turno + (dx < 0 ? 1 : -1)); } }
      function nada() { x0 = null; }
      sec.quitar = () => { removeEventListener("pointerup", suelta); removeEventListener("pointercancel", nada); };
    }
    if (!quieto && matchMedia("(hover: hover) and (pointer: fine)").matches) sec.addEventListener("pointermove", e => { pista.style.setProperty("--mx", (e.clientX / innerWidth * 2 - 1).toFixed(3)); }, { passive: true });
    const apagarCielo = cieloPortada(app.querySelector(".h-cielo"), quieto);
    quitarInicio = () => { removeEventListener("scroll", alBajar); removeEventListener("resize", alBajar); clearInterval(reloj); sec.quitar?.(); apagarCielo(); quitarInicio = null; };
    pintar();
    app.querySelector("[data-ir]")?.addEventListener("click", e => { e.preventDefault(); $("#manifiesto").scrollIntoView({ behavior: quieto ? "auto" : "smooth" }); });
    requestAnimationFrame(() => app.querySelector(".inicio")?.classList.add("entra"));
  }

  // ---------- Ordenar (top y catálogo) ----------
  // [clave, texto, campo, cuál gana, cómo se muestra]. Los que no tienen el dato van al final.
  const ORDENES = [
    ["precio-asc", "Precio: de barato a caro", "precio_lista_mxn", "menor", pesos],
    ["precio-desc", "Precio: de caro a barato", "precio_lista_mxn", "mayor", pesos],
    ["potencia", "Más potente", "potencia_hp", "mayor", n => `${n} hp`],
    ["torque", "Más torque", "torque", "mayor", null],
    ["aceleracion", "Más rápido de 0 a 100", "aceleracion_0_100_s", "menor", n => `0-100 en ${segundos(n)} s`],
    ["rendimiento", "El que menos gasta", "rendimiento_combinado_kml", "mayor", n => `${n} km/l`],
    ["cajuela", "Más cajuela (hasta la 2ª fila)", "cajuela_2", "mayor", (n, v) => `${n} L de cajuela (${minusc(metodo2(v))})`],
    ["cajuela3", "Más cajuela con la 3ª fila en uso", "cajuela_3", "mayor", n => `${n} L con la 3ª fila en uso`],
    ["carga", "Más carga útil (pickups y vans)", "carga_util_kg", "mayor", n => `${miles(n)} kg de carga útil`],
    ["velocidad", "Más velocidad máxima", "velocidad_max_kmh", "mayor", n => `${n} km/h máx.`],
  ];
  const ordenDe = k => ORDENES.find(o => o[0] === k);
  // El torque viene en lb-pie o en Nm: para comparar se pasa todo a Nm.
  const valorOrden = (v, o) => {
    if (o[2] === "cajuela_2") return cajuela2(v);
    if (o[2] === "cajuela_3") return cajuela3(v);
    if (o[2] === "rendimiento_combinado_kml" && !kmlServible(v)) return null;
    if (o[2] !== "torque") return num(v[o[2]]);
    const n = num(v.torque); if (n == null) return null;
    return v.torque.unidad === "Nm" ? n : Math.round(n * 1.3558);
  };
  const mostrarOrden = (v, o) => {
    const n = valorOrden(v, o); if (n == null) return "";
    return o[2] === "torque" ? `${n} Nm de torque` : o[4](n, v);
  };
  const compararOrden = o => (a, b) => {
    const x = valorOrden(a, o), y = valorOrden(b, o);
    if (x == null || y == null) return x == null && y == null ? 0 : x == null ? 1 : -1;
    return x === y ? (num(a.precio_lista_mxn) ?? Infinity) - (num(b.precio_lista_mxn) ?? Infinity) : o[3] === "menor" ? x - y : y - x;
  };
  const selectorOrden = (primera, actual) => `<label class="selector orden">Ordenar por<select id="orden">${[primera, ...ORDENES].map(([k, t]) =>
    `<option value="${k}" ${k === actual ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`;

  // ---------- Top ----------
  // Razón en palabras: "Gasta 18 km/l: el 2º mejor de 34".
  const chipNcap = v => (estrellasNcap(v) != null ? `<span class="chip-ncap">${estrellasNcap(v)}★ Latin NCAP</span>` : ncapParecido(v) ? `<span class="chip-ncap parecida">Versión parecida: ${valor(v.latin_ncap_parecido).match(/^\d/)?.[0]}★ Latin NCAP</span>` : "");
  const razon = d => {
    const k = CRITERIOS[d.criterio];
    const igual = !d.grupo ? "" : d.criterio === "carga_util" ? ` ${d.grupo}` : " medidas igual";
    const lugar = d.empates ? " · muy parejo con otros eléctricos" : !k.sinLugar && d.de > 1 ? (d.lugar === 1 ? ` · ${d.grupo ? "la mayor" : "el mejor"} de ${d.de}${igual}` : ` · ${d.lugar}º de ${d.de}${igual}`) : "";
    return `<li><b>${esc(k.texto[0].toUpperCase() + k.texto.slice(1))}</b><span class="lugar-razon">${lugar.replace(/^ · /, "")}</span><span class="valor-razon">${esc(d.texto ?? k.mostrar(d.valor))}</span></li>`;
  };
  function cuentas(v) {
    const p = num(v.precio_lista_mxn), out = [];
    if (p && R.pago?.modo === "credito") {
      const prestamo = Math.max(0, p - R.pago.enganche);
      out.push(`<div><span>Al mes, con tu enganche</span><b>${rangoMes(prestamo, R.pago.plazo).join(" a ")}</b><small>${R.pago.plazo} meses, tasa de ${TASAS.baja}% a ${TASAS.media}%, sin seguro ni comisión</small></div>`);
    } else if (p) out.push(`<div><span>Al mes, a crédito</span><b>${rangoMes(p * 0.8, 60).join(" a ")}</b><small>20% de enganche, 60 meses, tasa de ${TASAS.baja}% a ${TASAS.media}%, sin seguro ni comisión</small></div>`);
    const l = litrosMes(v, R.km), ck = costoKm(v), alMes = c => `≈ ${pesos(Math.round(c * Number(R.km) * 52 / 12 / 10) * 10)}`;
    if (R.km && esConectable(v)) { const c = costosConectable(v), aut = num(v.autonomia_electrica_km);
      out.push(`<div><span>Al mes, si lo cargas diario</span><b>${c.cargado == null ? "N/D" : alMes(c.cargado)}</b><small>${c.cargado == null ? "Falta su batería o su consumo eléctrico" : `Pura luz${aut ? `, sin pasar de ${aut} km al día` : ""}${c.calculado ? "; es un cálculo" : ""}`}</small></div>`,
        `<div><span>Al mes, si nunca lo cargas</span><b>${c.sin == null ? "N/D" : alMes(c.sin)}</b><small>${c.sin == null ? "La marca no dice en qué modo midió el km/l" : "Pura gasolina, con la batería baja"}</small></div>`);
    } else if (R.km && ck) out.push(`<div><span>${l ? (familiaCombustible(v) === "Diésel" ? "Diésel al mes" : "Gasolina al mes") : "Luz al mes"}</span><b>${alMes(ck)}</b><small>${l ? `${l} litros con tus km` : "Cargando en casa, con tus km"}</small></div>`);
    return out.length ? `<div class="cuentas">${out.join("")}</div>` : "";
  }
  const htmlPromo = (v, largo) => { const p = enPausa(v) ? null : promoVigente(v); return p ? `<p class="promo">${esc(textoPromo(p, largo))}</p>` : ""; };
  function tarjetaCarro(x, lugar, grande = false) {
    const v = x.v;
    const razones = (x.detalle || []).slice(0, grande ? 4 : 3).map(razon);
    const chips = [valor(v.carroceria) && valor(v.carroceria) + (valor(v.carroceria_detalle) ? " " + valor(v.carroceria_detalle) : ""), valor(v.transmision), valor(v.traccion) && "Tracción " + minusc(valor(v.traccion)), num(v.potencia_hp) && num(v.potencia_hp) + " hp", num(v.rendimiento_combinado_kml) && kmlServible(v) && num(v.rendimiento_combinado_kml) + " km/l" + (esConectable(v) ? " con la batería baja" : ""), num(v.autonomia_km) && `${num(v.autonomia_km)} km por carga${valor(v.autonomia_norma) ? " (" + valor(v.autonomia_norma) + ")" : ""}`, num(v.autonomia_km) == null && valor(v.autonomia_texto), num(v.aceleracion_0_100_s) && `0-100 en ${segundos(v.aceleracion_0_100_s.valor)} s`].filter(Boolean);
    const ficha = `#/ficha/${esc(v.modelo_id)}/${esc(v.id)}`;
    return `<li class="tarjeta carro${grande ? " ganador" : ""}">
      ${grande ? imagen(v, "", String(lugar)) : imagen(v, lugar ? `<span class="lugar">${lugar}</span>` : "")}
      <div class="cuerpo">
        ${grande ? `<p class="sobretitulo">${contestadas() ? "El que mejor cumple con lo que pediste" : "El más barato de la guía"}</p>` : ""}
        ${x.faltanImportantes?.length ? `<p class="aviso faltan-datos"><b>Faltan datos importantes:</b> la marca no publica ${esc([...new Set(x.faltanImportantes)].join(", "))}, que pusiste entre tus prioridades. Por eso baja un poco en el orden. Pregúntalo en la agencia.</p>` : ""}
        <h3><a href="${ficha}">${esc(nombreVersion(v))}</a></h3>
        <div class="precio">${mostrarDato(v.precio_lista_mxn, { formato: pesos })}</div>${htmlPromo(v)}
        <p class="specs">${chips.map(c => `<span>${esc(c)}</span>`).join(" ")} ${chipNcap(v)}</p>
        ${alertas(v, R).map(x => `<p class="aviso alerta-carro${x.malo ? " malo" : ""}">${esc(x.texto)}</p>`).join("")}
        ${razones.length && contestadas() ? `<p class="razones-titulo">Por qué es para ti</p><ul class="razones">${razones.join("")}</ul>` : ""}
        ${cuentas(v)}
        ${x.razones?.length ? `<p class="razones-titulo">Por confirmar en la agencia</p><ul class="razones">${x.razones.map(r => `<li>${esc(r)}</li>`).join("")}</ul>` : ""}
        ${x.avisos?.length ? `<p class="razones-titulo">Confirma en la agencia</p><ul class="razones">${x.avisos.map(r => `<li>${esc(r)}</li>`).join("")}</ul>` : ""}
        ${x.mas ? `<p class="nota">Y ${x.mas} ${x.mas === 1 ? "versión más de este modelo también te sirve. La" : "versiones más de este modelo también te sirven. Las"} ves en la ficha.</p>` : ""}
        ${x.faltan?.filter(f => !(x.faltanImportantes || []).includes(f)).length ? `<p class="nota">La marca no publica: ${esc([...new Set(x.faltan.filter(f => !(x.faltanImportantes || []).includes(f)))].join(", "))}.</p>` : ""}
        <div class="acciones"><a class="boton principal chico" href="${ficha}">Ver ficha completa</a>${botonComparar(v.id, true)}${botonGuardar(v.id, true)}</div>
      </div>
    </li>`;
  }
  // Debajo del ganador: si hay uno casi igual que cueste bastante menos, para que decidas si pagar más vale la pena.
  const distinto = (a, b) => { const x = a.split(" · "), y = b.split(" · "), p = x.filter(t => !y.includes(t)), q = y.filter(t => !x.includes(t)); return p.length && q.length ? [p.join(", "), q.join(", ")] : [a, b]; };
  function htmlCasi(l) {
    const c = casiIgual(l, (a, b) => famDe(a) === famDe(b)); if (!c) return "";
    const v = c.x.v, ficha = `#/ficha/${esc(v.modelo_id)}/${esc(v.id)}`, g = l[0].v;
    return `<section class="casi" aria-labelledby="casiT"><h2 id="casiT">Casi igual por menos</h2>
      <a class="mini" href="${ficha}" tabindex="-1" aria-hidden="true">${miniatura(v)}</a>
      <div class="casi-txt"><h3><a href="${ficha}">${esc(nombreVersion(v))}</a></h3>
        <p><b>${pesos(num(v.precio_lista_mxn))}</b>, ${pesos(c.ahorro)} menos (${c.pct}%)</p>
        <p>${c.puntos ? `Queda a ${c.puntos} ${c.puntos === 1 ? "punto" : "puntos"} de 100 del ${esc(nombreVersion(g))}` : `Queda igual o arriba del ${esc(nombreVersion(g))}`}, sin contar tu presupuesto.</p>
        ${c.pierde.length ? `<p class="nota">Lo que ganas pagando más: ${c.pierde.map(d => { const [m, n] = distinto(d.primero, d.este); return `${esc(m)} contra ${esc(n)}`; }).join("; ")}.</p>` : ""}</div>
      <div class="casi-bot"><button type="button" class="boton chico con-icono" data-accion="comparar-rivales" data-ids="${esc(g.id)},${esc(v.id)}">${ICONOS.comparar}<span>Comparar los dos</span></button></div></section>`;
  }
  // Del décimo en adelante va en renglón: se recorre rápido y la ficha está a un toque.
  const TARJETAS_TOP = 9, TANDA = 20; let verTop = TANDA;
  function filaTop(x, lugar) {
    const v = x.v, d = [valor(v.carroceria), num(v.potencia_hp) && num(v.potencia_hp) + " hp", num(v.rendimiento_combinado_kml) && num(v.rendimiento_combinado_kml) + " km/l"].filter(Boolean).join(" · ");
    return `<li class="fila-top"><a href="#/ficha/${esc(v.modelo_id)}/${esc(v.id)}"><span class="ft-n">${lugar}</span><span class="mini">${miniatura(v)}</span><span class="ft-txt"><b>${esc(nombreVersion(v))}</b><small>${esc(x.nota || d)}</small></span><span class="ft-precio">${num(v.precio_lista_mxn) ? pesos(num(v.precio_lista_mxn)) : "Precio N/D"}</span></a></li>`;
  }
  // Las primeras en tarjeta y las demás en renglones, de veinte en veinte.
  function listaTop(l, desde) {
    const n = Math.max(0, TARJETAS_TOP - desde + 1), cab = l.slice(0, n), cola = l.slice(n), ver = cola.slice(0, verTop), faltan = cola.length - ver.length;
    return `<ol class="lista dos" start="${desde}">${cab.map((x, i) => tarjetaCarro({ ...x, razones: [] }, i + desde)).join("")}</ol>` +
      (cola.length ? `<ol class="lista-top" start="${desde + n}">${ver.map((x, i) => filaTop(x, i + desde + n)).join("")}</ol>` : "") +
      (faltan > 0 ? `<button type="button" class="boton ver-marca" id="masTop">Ver ${Math.min(TANDA, faltan)} más <small>faltan ${faltan}</small></button>` : "");
  }
  // Nada cumple: en vez de «ajusta tu búsqueda», cuánto falta para el más cercano y qué cambiar, con botón.
  function salidaVacia(dudas) {
    const plural = { "Sedán": "sedán", "Hatchback": "hatchback", "Coupé": "coupé", "Convertible": "convertible", "SUV": "SUV", "Pickup": "pickup", "Van": "van" };
    const fem = new Set(["SUV", "Pickup", "Van"]), una = R.tipo?.length === 1 && !R.flex?.tipo ? R.tipo[0] : null;
    const p = v => num(v.precio_lista_mxn), masCerca = r => VENTA.filter(v => p(v) != null && cumple(v, { ...r, presupuesto: null }).estado === "si").sort((a, b) => p(a) - p(b))[0];
    const boton = (t, c) => `<button type="button" class="boton chico" data-salida="${esc(JSON.stringify(c))}">${esc(t)}</button>`, out = [];
    const b = R.presupuesto ? masCerca(R) : null;
    if (b && p(b) > R.presupuesto) {
      const falta = p(b) - R.presupuesto, cred = R.pago?.modo === "credito", sube = Math.ceil(p(b) / 10000) * 10000;
      const solo = una && contestadas() <= 2;
      out.push(`<div><p>${una ? `${fem.has(una) ? "La" : "El"} ${plural[una]} más ${fem.has(una) ? "barata" : "barato"}` : "El más barato"} ${solo ? "de la guía" : "que cumple con lo demás"} cuesta <b>${pesos(p(b))}</b> (<a href="#/ficha/${esc(b.modelo_id)}/${esc(b.id)}">${esc(nombreVersion(b))}</a>). Te faltan <b>${pesos(falta)}</b>.</p>
        ${cred ? boton(`Subir mi enganche a ${pesos(R.pago.enganche + Math.ceil(falta / 1000) * 1000 + 1000)}`, { enganche: R.pago.enganche + Math.ceil(falta / 1000) * 1000 + 1000, r: { presupuesto: alcance({ ...R.pago, enganche: R.pago.enganche + Math.ceil(falta / 1000) * 1000 + 1000 }) } }) : boton(`Subir mi presupuesto a ${pesos(sube)}`, { r: { presupuesto: sube } })}</div>`);
    }
    // La misma búsqueda con otra carrocería: primero las que se parecen.
    if (R.tipo?.length) {
      const cerca = { "Coupé": ["Convertible", "Hatchback", "Sedán"], Convertible: ["Coupé", "Hatchback", "Sedán"], Hatchback: ["Sedán", "SUV", "Coupé"], "Sedán": ["Hatchback", "SUV", "Coupé"], SUV: ["Hatchback", "Sedán", "Van"], Pickup: ["SUV", "Van"], Van: ["SUV", "Pickup"] }[R.tipo[0]] || [];
      const l = cerca.filter(t => !R.tipo.includes(t)).map(t => [t, masCerca({ ...R, tipo: [t] })]).filter(([, v]) => v && (!R.presupuesto || p(v) <= R.presupuesto)).slice(0, 3);
      for (const [t, v] of l) out.push(`<div><p>${t} desde <b>${pesos(p(v))}</b> (<a href="#/ficha/${esc(v.modelo_id)}/${esc(v.id)}">${esc(nombreVersion(v))}</a>).</p>${boton(`Ver ${tipoPlural(t) === "carros" ? "vans" : tipoPlural(t)}`, { r: { tipo: [t] } })}</div>`);
    }
    // Quitar un solo requisito: cuántos modelos aparecen.
    if (!out.length) {
      const q = visibles().filter(contestoEsta).map(x => { const r = { ...R, [x.id]: undefined }; if (x.id === "presupuesto") r.presupuesto = null; return [x, new Set(VENTA.filter(v => cumple(v, r).estado === "si").map(famDe)).size]; }).filter(([, n]) => n).sort((a, b) => b[1] - a[1]).slice(0, 3);
      for (const [x, n] of q) out.push(`<div><p>Si quitas «${esc(textoRespuesta(x))}» te quedan <b>${n}</b> ${n === 1 ? "modelo" : "modelos"}.</p>${boton("Quitarlo", { quita: [x.id] })}</div>`);
    }
    return `<div class="tarjeta relleno salida">${out.length ? out.join("") : `<p>Ni quitando una sola respuesta sale un carro. Revisa las que marcaste.</p>`}<p class="nota"><a href="#/resumen">Ver o cambiar tus respuestas</a>${dudas ? " · Abajo hay carros por confirmar." : ""}</p></div>`;
  }
  // Un lugar por modelo: la mejor versión, y cuántas más del mismo modelo también cumplen.
  function unoPorModelo(lista) {
    const vistos = new Map(), out = [];
    for (const x of lista) {
      const k = famDe(x.v);
      if (vistos.has(k)) { vistos.get(k).mas++; continue; }
      const y = { ...x, mas: 0 }; vistos.set(k, y); out.push(y);
    }
    return out;
  }
  function pantallaTop() {
    pintarBarra();
    const si = [], duda = [], no = [];
    for (const v of VENTA) { const c = cumple(v, R); (c.estado === "si" ? si : c.estado === "duda" ? duda : no).push({ v, razones: c.razones, avisos: c.avisos }); }
    // Los «por confirmar» se califican aparte: sus datos vacíos no deben cambiar qué cuenta ni los lugares de los que sí cumplen.
    const lp = puntuar(si.map(x => x.v), R), ld = puntuar(duda.map(x => x.v), R), usado = (si.length ? lp : ld).usado, puntos = new Map([...lp, ...ld].map(x => [x.v.id, x]));
    const orden = ordenDe(leer("orden-top", "")), cmp = orden && compararOrden(orden);
    const ord = arr => arr.map(x => ({ ...puntos.get(x.v.id), razones: x.razones, avisos: x.avisos })).sort((a, b) => cmp ? cmp(a.v, b.v) : a.orden - b.orden);
    const top = unoPorModelo(ord(si)), porConfirmar = unoPorModelo(ord(duda));
    const w = usado.w;
    const criterios = Object.entries(w).sort((a, b) => b[1] - a[1]).map(([c]) => CRITERIOS[c].texto);
    const contesto = contestadas() > 0;
    // Lo que casi nadie publica se dice una vez aquí, no en cada tarjeta.
    const criteriosDe = w => Object.keys(w).filter(c => c !== "detalle");
    const texto1 = c => CRITERIOS[c].texto, conf = contesto && !orden && top.length && criteriosDe(w).length ? confianzaTop(top, usado) : null;
    const cambiados = new Map(); for (const c of usado.cambios) { const k = c.a || ""; cambiados.set(k, [...(cambiados.get(k) || []), texto1(c.de)]); }
    const avisoDatos = [...cambiados].map(([a, de]) => a ? `Muy pocos de estos carros publican ${lista(de)}, así que usamos ${texto1(a)}.` : `Muy pocos publican ${lista(de)}, así que no cuenta en el orden.`).join(" ");
    const hayLuz = top.some(x => familiaCombustible(x.v) === "Eléctrico") && Object.keys(w).some(c => c.startsWith("consumo"));
    const notaConf = conf ? `<div class="fiabilidad ${conf.nivel}"><p><b>Confianza del resultado: ${conf.nivel}.</b> Los primeros lugares publican ${conf.pct}% de lo que te importa.${avisoDatos ? " " + esc(avisoDatos) : ""}</p>${hayLuz ? `<p>Para comparar eléctricos con gasolina usamos pesos por km: ${esc(ENERGIA.nota)}. Las marcas miden sus eléctricos con normas distintas, así que entre ellos toma el gasto como aproximado.</p>` : ""}</div>` : "";
    const [primero, ...resto] = orden ? [] : top;
    // Arriba va lo mínimo para que se alcance a ver quién ganó; lo demás baja después del primer lugar.
    const detalleTop = R.detalle?.trim() ? `<p class="nota">Lo que escribiste: «${esc(R.detalle.trim())}». ${(() => { const ds = leerDetalle(R.detalle), nm = ds.filter(d => d.nm); return (ds.some(d => !d.nm) ? "Lo que viene en las fichas ya cuenta en el orden. " : "") + (nm.length || !ds.length ? `Pregunta en la agencia por: ${nm.length ? nm.map(d => d.nombre.toLowerCase()).join(", ") : "lo que escribiste"}.` : ""); })()}</p>` : "";
    app.innerHTML = `<div class="contenedor pantalla top-pantalla">
      <div class="encabezado">
        <h1>${top.length ? (contesto ? `Encontramos ${top.length} ${top.length === 1 ? "modelo" : "modelos"} para ti` : "Los más baratos") : "Ningún carro cumple todo"}</h1>
        ${contesto
          ? `<p class="top-resumen">${criterios.length ? `Por ${esc(criterios.slice(0, 3).join(", "))}${criterios.length > 3 ? " y más" : ""}. ` : ""}<a href="#/resumen">Cambiar respuestas</a></p>`
          : `<p>Todavía no sabemos qué necesitas, así que solo los acomodamos por precio. Contesta las preguntas y te armamos tu top.</p><p><a class="boton principal" href="#/preguntas/1">Contestar las preguntas</a></p>`}
      </div>
      ${top.length || porConfirmar.length ? selectorOrden(["", contesto ? "Lo que más te importa" : "Precio"], orden ? orden[0] : "") : ""}
      ${orden ? `${top.length ? `<p class="nota">Ordenados por: ${esc(minusc(orden[1]))}. Los que no publican ese dato van al final.</p>${listaTop(top, 1)}` : salidaVacia(duda.length)}` : primero ? `<h2 class="sr-only">${contesto ? "Tu mejor opción" : "El más barato"}</h2><ol class="lista">${tarjetaCarro({ ...primero, razones: [] }, 1, true)}</ol>${contesto ? htmlCasi(lp) : ""}` : salidaVacia(duda.length)}
      ${notaConf || detalleTop ? `<div class="top-notas">${notaConf}${detalleTop}</div>` : ""}
      ${!orden && resto.length ? `<section class="seccion"><h2>${contesto ? "Otras buenas opciones" : "Los que siguen en precio"}</h2>${listaTop(resto, 2)}</section>` : ""}
      ${!orden && top.length && contesto ? `<p class="nota">El orden compara solo los carros de esta lista y solo en lo que te importa, con datos publicados por las marcas. No es una calificación del carro. <a href="#/como-calculamos">Cómo calculamos el orden</a></p>` : ""}
      ${porConfirmar.length ? `<section class="seccion"><h2>Por confirmar (${porConfirmar.length})</h2>
        <p class="nota">No fallan en nada de lo que pediste, pero la marca no publica algo que preguntaste. Pregunta en la agencia.</p>
        <ol class="lista dos">${porConfirmar.slice(0, 4).map(x => tarjetaCarro(x, "?")).join("")}</ol>${porConfirmar.length > 4 ? `<details class="mas-confirmar"><summary>Ver los otros ${porConfirmar.length - 4}${ICONOS.abajo}</summary><ol class="lista-top">${porConfirmar.slice(4).map(x => filaTop({ ...x, nota: (x.razones || []).join(" ") }, "?")).join("")}</ol></details>` : ""}</section>` : ""}
      ${no.length ? `<details class="tarjeta bloque"><summary>No cumplen (${no.length} versiones) <small>ver por qué</small>${ICONOS.abajo}</summary>
        <dl class="datos">${no.map(({ v, razones }) => `<div><dt><a href="#/ficha/${esc(v.modelo_id)}/${esc(v.id)}">${esc(nombreVersion(v))}</a></dt><dd>${esc(razones.join(" "))}</dd></div>`).join("")}</dl></details>` : ""}
    </div>`;
    $("#orden")?.addEventListener("change", e => { guardar("orden-top", e.target.value); verTop = TANDA; pantallaTop(); });
    app.querySelectorAll("[data-salida]").forEach(b => b.addEventListener("click", () => { const c = JSON.parse(b.dataset.salida); if (c.enganche) R.pago.enganche = c.enganche; Object.assign(R, c.r || {}); for (const k of c.quita || []) delete R[k]; guardarR(); pantallaTop(); scrollTo(0, 0); }));
    $("#masTop")?.addEventListener("click", () => { const y = scrollY, n = app.querySelectorAll(".lista-top:not(details *) .fila-top").length; verTop += TANDA; pantallaTop(); scrollTo(0, y); app.querySelectorAll(".lista-top:not(details *) .fila-top a")[n]?.focus({ preventScroll: true }); });
    // La entrada del ganador: la animación principal de la guía. Sale una vez por cada juego de respuestas
    // (si cambias lo que contestaste, vuelve a salir); al reordenar o regresar a la pantalla, no.
    const g = app.querySelector(".carro.ganador");
    if (g && contesto && !sinMov()) {
      const firma = JSON.stringify(R) + "|" + (primero?.v.id || "");
      let antes = ""; try { antes = sessionStorage.getItem("estreno-top") || ""; } catch (e) { }
      if (antes !== firma) {
        try { sessionStorage.setItem("estreno-top", firma); } catch (e) { }
        estrenarGanador(g, primero.v);
      }
    }
  }

  // ---------- Catálogo ----------
// La presentación: su color inunda la pantalla, el carro llega frente al 1 gigante y luego se acomoda en su tarjeta.
  // Un toque, una tecla o cambiar de pantalla la salta.
  function estrenarGanador(g, v) {
    const caja = g.querySelector(".imagen"), llega = "cubic-bezier(.16, 1, .3, 1)", mete = "cubic-bezier(.77, 0, .175, 1)";
    const el = document.createElement("div"); el.className = "g-escena"; el.style.cssText = pinta(v);
    el.innerHTML = `<div class="g-fondo"></div><div class="g-cuerpo">${teatro(v, "1")}<div class="g-texto"><p>El que mejor cumple con lo que pediste</p><b>${esc(nombreVersion(v))}</b><span>${mostrarDato(v.precio_lista_mxn, { formato: pesos })}</span></div></div><p class="g-credito">${v.foto?.url ? `${esc(fotoCorta(v.foto))} · ${esc(v.foto.autor)}` : esc(creditoCorto(v))}</p>`;
    el.setAttribute("aria-hidden", "true"); document.body.append(el);
    const q = x => el.querySelector(x), carro = q(".t-carro"), img = carro.tagName === "IMG" ? carro : null;
    let fin = false, reloj = 0;
    const quitar = () => { fin = true; clearTimeout(reloj); el.remove(); ["keydown", "hashchange"].forEach(t => removeEventListener(t, salir)); };
    const salir = async () => {
      if (fin) return; fin = true; clearTimeout(reloj); if (!document.contains(g)) return quitar();
      const a = carro.getBoundingClientRect(), b = caja.querySelector(".t-carro").getBoundingClientRect(), c = caja.getBoundingClientRect(), op = { duration: 780, easing: mete, fill: "both" };
      el.querySelectorAll(".t-palabra, .g-texto, .g-credito").forEach(x => x.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, fill: "both" }));
      q(".g-fondo").animate([{ clipPath: "inset(0 0 0 0)" }, { clipPath: `inset(${Math.max(0, c.top)}px ${Math.max(0, innerWidth - c.right)}px ${Math.max(0, innerHeight - c.bottom)}px ${Math.max(0, c.left)}px round 14px)` }], op);
      await q(".t-pieza").animate([{ transform: "none", transformOrigin: "0 0" }, { transform: `translate(${b.left - a.left}px, ${b.top - a.top}px) scale(${b.width / a.width})`, transformOrigin: "0 0" }], op).finished.catch(() => { });
      await el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: "both" }).finished.catch(() => { }); quitar();
    };
    el.addEventListener("click", salir); addEventListener("keydown", salir); addEventListener("hashchange", salir);
    const empieza = () => {
      if (!document.contains(el)) return;
      q(".g-fondo").animate([{ clipPath: "circle(0% at 50% 100%)" }, { clipPath: "circle(150% at 50% 100%)" }], { duration: 800, easing: mete, fill: "backwards" });
      q(".t-ren > span").animate([{ transform: "translateY(110%)" }, { transform: "none" }], { duration: 900, delay: 380, easing: llega, fill: "backwards" });
      q(".t-pieza").animate([{ transform: "translateX(100vw)" }, { transform: "none" }], { duration: 1250, delay: 620, easing: llega, fill: "backwards" });
      [...q(".g-texto").children, q(".g-credito")].forEach((x, i) => x.animate([{ opacity: 0, transform: "translateY(18px)" }, { opacity: 1, transform: "none" }], { duration: 650, delay: 1250 + i * 70, easing: llega, fill: "backwards" }));
      reloj = setTimeout(salir, 3400);
    };
    el.classList.add("espera"); Promise.race([img?.decode?.().catch(() => { }) || Promise.resolve(), new Promise(z => setTimeout(z, 900))]).then(() => { el.classList.remove("espera"); empieza(); });
  }
  const ABIERTAS = new Set(); // marcas que ya abriste en el catálogo
  function pantallaCatalogo(marcaFiltro, tipoInicial = "") {
    pintarBarra("Catálogo", "#/");
    // Filtros: cada opción tiene 3 estados al tocarla: sin marcar → "solo esto" (✓) → "descartar" (✕) → sin marcar.
    const marcaExacta = [...new Set(VS.map(v => v.marca))].find(m => m.toLowerCase() === (marcaFiltro || "").trim().toLowerCase());
    const F = { tipo: {}, combustible: {}, marca: {} };
    if (tipoInicial) F.tipo[tipoInicial] = "si";
    if (marcaExacta) F.marca[marcaExacta] = "si";
    const GRUPOS_F = [
      ["tipo", "Tipo", opcionesDeDatos("tipo", VS).filter(([, , c]) => c), v => valor(v.carroceria)],
      ["combustible", "Combustible", opcionesDeDatos("combustible", VS).filter(([, , c]) => c), v => familiaCombustible(v)],
      ["marca", "Marca", opcionesDeDatos("marca", VS).filter(([, , c]) => c), v => v.marca],
    ];
    const pasaFiltros = v => GRUPOS_F.every(([id, , , fn]) => {
      const e = F[id], k = fn(v), si = Object.keys(e).filter(x => e[x] === "si");
      if (e[k] === "no") return false;
      return !si.length || si.includes(k);
    });
    // Cada opción se prende o se apaga al tocarla. El tipo va en pestañas (solo uno); combustible y marca, varios.
    const chip = (id, k, n) => { const e = F[id][k] === "si";
      return `<button type="button" class="opcion pequena filtro" data-f="${id}" data-k="${esc(k)}" data-estado="${e ? "si" : ""}" aria-pressed="${e}">${e ? "✓ " : ""}${esc(n)}</button>`; };
    const cuantos = id => Object.keys(F[id]).length;
    const modelosDe = fn => new Set(VS.filter(fn).map(famDe)).size;
    const pintarFiltros = () => {
      const tipoSel = Object.keys(F.tipo)[0] || "";
      $("#tabsTipo").innerHTML = [["", "Todos", modelosDe(v => !enPausa(v))], ...GRUPOS_F[0][2].map(([k, n]) => [k, n, modelosDe(v => !enPausa(v) && valor(v.carroceria) === k)])].map(([k, n, c]) =>
        `<button type="button" class="pestana" ${k ? `data-f="tipo" data-k="${esc(k)}"` : 'data-f="tipo" data-k=""'} data-estado="${k && k === tipoSel ? "si" : ""}" aria-pressed="${k === tipoSel}">${esc(n)}<small>${c}</small></button>`).join("");
      $("#filtros").innerHTML = GRUPOS_F.slice(1).map(([id, titulo, ops]) => id === "marca"
        ? `<details class="filtro-grupo" ${cuantos("marca") ? "open" : ""}><summary>Marca${cuantos("marca") ? ` <small>(${cuantos("marca")} elegida${cuantos("marca") > 1 ? "s" : ""})</small>` : ""}${ICONOS.abajo}</summary><div class="chips-marca">${ops.map(([k, n]) => chip(id, k, n)).join("")}</div></details>`
        : `<div class="filtro-grupo"><h3>${titulo}</h3><div class="versiones">${ops.map(([k, n]) => chip(id, k, n)).join("")}</div></div>`).join("") +
        `<div class="pie-filtros"><button type="button" class="boton chico" id="limpiarFiltros" ${cuantos("combustible") + cuantos("marca") ? "" : "disabled"}>Quitar filtros</button><button type="button" class="boton principal chico" id="cerrarFiltros">Ver resultados</button></div>`;
      const activos = [...Object.keys(F.combustible).map(k => ["combustible", k]), ...Object.keys(F.marca).map(k => ["marca", k])];
      $("#activos").innerHTML = activos.map(([id, k]) => `<button type="button" class="activo" data-quitar="${id}" data-k="${esc(k)}" aria-label="Quitar ${esc(k)}">${esc(k)} <span aria-hidden="true">✕</span></button>`).join("");
      const n = activos.length;
      $("#abrirFiltros").innerHTML = `${ICONOS.ajustes}Filtrar${n ? ` <span class="globo">${n}</span>` : ""}`;
      // En el celular la fila de tipos se sale de la pantalla: recórrela para que se vea el tipo elegido.
      const fila = $("#tabsTipo"), act = fila.querySelector('[aria-pressed="true"]');
      if (act && fila.scrollWidth > fila.clientWidth) fila.scrollLeft = act.offsetLeft - (fila.clientWidth - act.offsetWidth) / 2;
    };
    app.innerHTML = `<div class="contenedor pantalla">
      <div class="encabezado"><h1>Todos los modelos</h1><p>${MODELOS_VENTA} modelos a la venta en México, con ${VENTA.length} versiones.${MODELOS_PAUSA ? ` Al final de cada marca salen ${MODELOS_PAUSA} ${MODELOS_PAUSA === 1 ? "modelo" : "modelos"} en pausa, que ya no están en agencia.` : ""} Los que aún no tienen foto salen con una ilustración genérica.</p></div>
      <h2 class="sr-only">Buscar y filtrar</h2>
      <label class="buscador"><span class="sr-only">Buscar</span>${ICONOS.buscar}<input type="search" id="buscar" placeholder="Busca marca, modelo o versión" value="${esc(marcaExacta ? "" : marcaFiltro || "")}" autocomplete="off"></label>
      <div class="pestanas" id="tabsTipo" role="group" aria-label="Tipo de carro"></div>
      <div class="barra-filtros">
        <p id="cuenta" aria-live="polite"></p>
        <button type="button" class="boton chico con-icono" id="abrirFiltros" aria-expanded="false" aria-controls="panelFiltros"></button>
        ${selectorOrden(["", "Por marca"], ordenDe(leer("orden-catalogo", "")) ? leer("orden-catalogo", "") : "")}
      </div>
      <div id="activos" class="activos"></div>
      <div id="panelFiltros" class="panel-filtros" hidden><div id="filtros" class="filtros"></div></div>
      <div id="rielMarcas" class="riel-marcas" role="group" aria-label="Ir a una marca"></div>
      <h2 class="sr-only">Resultados</h2>
      <div id="resultados" class="lista"></div>
    </div>`;
    pintarFiltros();
    $("#orden").addEventListener("change", e => { guardar("orden-catalogo", e.target.value); pintar(); });
    const panel = $("#panelFiltros"), abrir = $("#abrirFiltros");
    const mostrarPanel = si => { panel.hidden = !si; abrir.setAttribute("aria-expanded", si); };
    abrir.addEventListener("click", () => mostrarPanel(panel.hidden));
    app.querySelector(".pantalla").addEventListener("click", e => {
      if (e.target.closest("#cerrarFiltros")) { mostrarPanel(false); $("#resultados").scrollIntoView({ block: "start" }); return; }
      if (e.target.closest("#limpiarFiltros")) { F.combustible = {}; F.marca = {}; pintarFiltros(); pintar(); return; }
      const grupo = m => $("#resultados").querySelector(`[data-marca="${CSS.escape(m)}"]`);
      const ir = e.target.closest("[data-ir]");
      if (ir) { const g = grupo(ir.dataset.ir); scrollTo(0, g.getBoundingClientRect().top + scrollY - 130); g.querySelector("h3").focus({ preventScroll: true }); return; }
      const ab = e.target.closest("[data-abrir]");
      if (ab) { const m = ab.dataset.abrir, n = grupo(m).querySelectorAll(".modelo-fila").length; ABIERTAS.add(m); pintar(); grupo(m).querySelectorAll(".modelo-fila .info a")[n]?.focus({ preventScroll: true }); return; }
      const q = e.target.closest("[data-quitar]");
      if (q) { delete F[q.dataset.quitar][q.dataset.k]; pintarFiltros(); pintar(); return; }
      const b = e.target.closest("[data-f]"); if (!b) return;
      const id = b.dataset.f, k = b.dataset.k;
      if (id === "tipo") F.tipo = k && !F.tipo[k] ? { [k]: "si" } : {};
      else if (F[id][k]) delete F[id][k]; else F[id][k] = "si";
      const abierto = $("#filtros details")?.open;
      pintarFiltros(); if (abierto) $("#filtros details").open = true;
      app.querySelector(`[data-f="${id}"][data-k="${CSS.escape(k)}"]`)?.focus();
      pintar();
    });
    // Tarjeta de cada modelo: tipo, nombre, combustible, desde cuánto, casilla para comparar y un botón claro.
    const aniosDe = g => { const a = [...new Set(g.map(v => v.anio_modelo).filter(x => typeof x === "number"))].sort(); return a.length ? " " + (a.length === 1 ? a[0] : a.slice(0, -1).join(", ") + " y " + a.at(-1)) : ""; };
    const fila = (mid, g, extra = "") => {
      const venta = g.filter(v => !enPausa(v)), desde = precioDesde(venta), v0 = g.find(v => v.modelo_id === mid && v.foto?.url) || g[0], href = `#/ficha/${esc(mid)}`;
      const combs = [...new Set((venta.length ? venta : g).map(familiaCombustible).filter(Boolean))];
      const barata = venta.slice().sort((a, b) => (num(a.precio_lista_mxn) ?? Infinity) - (num(b.precio_lista_mxn) ?? Infinity))[0];
      return `<article class="modelo-fila${venta.length ? "" : " pausa"}">
        <a class="foto" href="${href}" tabindex="-1" aria-hidden="true"><span class="mini">${miniatura(v0)}</span>${esND(v0.carroceria) ? "" : `<span class="etiqueta-tipo">${esc(valor(v0.carroceria))}</span>`}</a>
        <div class="info">
          <b><a href="${href}"><span class="marca-chica">${esc(v0.marca)} </span>${esc(g[0].modelo)}${aniosDe(venta.length ? venta : g)}</a></b>
          <span class="n-versiones">${esc([...combs, venta.length && `${venta.length} ${venta.length === 1 ? "versión" : "versiones"}`].filter(Boolean).join(" · "))}</span>
          ${venta.length ? "" : '<span class="etiqueta-pausa">En pausa</span>'}
          ${extra ? `<span class="dato-orden">${esc(extra)}</span>` : ""}
          ${venta.length ? `<span class="pie-modelo"><span class="desde">${desde ? `desde <b>${pesos(desde)}</b>` : "Precio N/D"}</span>${barata ? casillaComparar(barata.id) : ""}</span>` : ""}
        </div>
      </article>`;
    };
    const avisoMarca = m => `<div class="tarjeta relleno marca-falta"><p><b>Todavía no tenemos ${esc(m)}.</b> Marcas disponibles:</p><div class="ec-marcas">${[...new Set(VENTA.map(v => v.marca))].sort().map(x => `<a class="opcion pequena" href="#/catalogo/${encodeURIComponent(x)}">${esc(x)}</a>`).join("")}</div></div>`;
    // Por marca se ven las primeras y un botón abre las demás; el total cuenta todas.
    let total = null;
    const contar = () => { const t = total?.t ?? $("#resultados").querySelectorAll(".modelo-fila").length, p = total?.p ?? $("#resultados").querySelectorAll(".modelo-fila.pausa").length, n = t - p;
      $("#cuenta").innerHTML = `<b>${n}</b> ${n === 1 ? "modelo" : "modelos"}${p ? ` <small>+${p} en pausa</small>` : ""}`; };
    const pintar = () => { pintarLista(); contar(); };
    const pintarLista = () => {
      const t = $("#buscar").value.trim();
      const orden = ordenDe($("#orden").value);
      total = null; $("#rielMarcas").innerHTML = "";
      const coincide = v => !t || puntajeBusqueda(v, t) > 0;
      const sinResultados = () => {
        if (!t) return `<p class="aviso">Ningún carro cumple con esos filtros. Prueba a quitar alguno.</p>`;
        const falta = marcaQueFalta(leerBusqueda(t).resto);
        if (falta) return avisoMarca(falta);
        const fs = leerBusqueda(t).filtros; if (fs.length) return `<p class="aviso">No hay carros que cumplan todo: ${esc(fs.map(f => f.nombre).join(", "))}${leerBusqueda(t).resto ? ` y «${esc(leerBusqueda(t).resto)}»` : ""}. Quita una palabra.</p>`;
        const sug = sugerenciasBusqueda(t, new Map(FAMILIAS.map(f => [f.mid, f.g])));
        return `<p class="aviso">No encontramos «${esc(t)}» en la guía. Puede que aún no lo agreguemos.</p>` +
          (sug.length ? `<div class="tarjeta grupo-marca"><h3>¿Quisiste decir…?</h3>${sug.map(x => fila(x.mid, x.g)).join("")}</div>` : "");
      };
      if (orden) {
        // Lista plana: cada modelo con su mejor versión en lo elegido (precio de caro a barato: su versión más cara).
        const cmp = compararOrden(orden);
        const filas = FAMILIAS.map(({ mid, g }) => {
          const vale = g.filter(v => coincide(v) && pasaFiltros(v));
          if (!vale.length) return null;
          const venta = vale.filter(v => !enPausa(v));
          return { mid, g, v: (venta.length ? venta : vale).slice().sort(cmp)[0], pausa: !venta.length };
        }).filter(Boolean).sort((a, b) => a.pausa - b.pausa || cmp(a.v, b.v));
        const html = filas.map(x => {
          const dato = x.pausa ? "" : mostrarOrden(x.v, orden);
          return fila(x.mid, x.g, x.pausa ? "" : dato ? [dato, versionCorta(x.v)].filter(Boolean).join(" · ") : "Sin este dato publicado");
        }).join("");
        $("#resultados").innerHTML = html ? `<div class="tarjeta grupo-marca"><h3>${esc(orden[1])}</h3>${html}</div><p class="nota">Cada modelo aparece una vez, con su versión que más destaca en esto. Los que no publican el dato van al final.</p>` : sinResultados();
        return;
      }
      const puntaje = g => t ? Math.max(0, ...g.filter(pasaFiltros).map(v => puntajeBusqueda(v, t))) : 1;
      // Si buscaste una marca que no está, no se rellena con carros que solo se escriben parecido.
      const vale = (t && marcaQueFalta(leerBusqueda(t).resto) ? [] : FAMILIAS).map(({ mid, g }) => ({ mid, g, p: puntaje(g) })).filter(x => x.p > 0 && x.g.some(pasaFiltros));
      let html;
      if (t) {
        // Con búsqueda: primero lo que más se parece a lo que escribiste, sin agrupar por marca si hay pocos.
        // Si la búsqueda trae filtros («camioneta 7 pasajeros»), se dice qué se entendió y salen todos; «barato» ordena por precio.
        const b = leerBusqueda(t), min = x => Math.min(Infinity, ...x.g.filter(v => !enPausa(v) && pasaFiltros(v) && puntajeBusqueda(v, t) > 0).map(v => num(v.precio_lista_mxn) ?? Infinity));
        if (b.orden === "precio") vale.sort((x, y) => min(x) - min(y));
        const entendi = b.filtros.length ? `<p class="nota entendi">Buscamos: ${esc(b.filtros.map(f => f.nombre).join(" · "))}${b.resto ? ` · «${esc(b.resto)}»` : ""}</p>` : "";
        const mejor = b.orden ? 0 : Math.max(0, ...vale.map(x => x.p));
        const top = vale.filter(x => !mejor || x.p === mejor), resto = vale.filter(x => mejor && x.p < mejor);
        html = vale.length ? `${entendi}<div class="tarjeta grupo-marca"><h3>${top.length === 1 ? "Resultado" : "Resultados"}</h3>${top.map(x => fila(x.mid, x.g)).join("")}</div>` +
          (resto.length ? `<div class="tarjeta grupo-marca"><h3>También se parecen</h3>${resto.slice(0, 12).map(x => fila(x.mid, x.g)).join("")}</div>` : "") : "";
      } else {
        const marcas = [...new Set(VS.map(v => v.marca))].sort();
        const una = Object.keys(F.marca).length > 0, tope = matchMedia("(min-width: 1000px)").matches ? 8 : 6;
        total = { t: vale.length, p: vale.filter(x => x.g.every(enPausa)).length };
        const con = marcas.map(m => [m, vale.filter(x => x.g[0].marca === m)]).filter(([, l]) => l.length);
        if (con.length > 3) $("#rielMarcas").innerHTML = con.map(([m, l]) => `<button type="button" data-ir="${esc(m)}">${esc(m)}<small>${l.length}</small></button>`).join("");
        html = con.map(([m, l]) => {
          // Si solo sobran una o dos, se enseñan todas: un botón para eso estorba.
          const todas = una || ABIERTAS.has(m) || l.length <= tope + 2, ver = todas ? l : l.slice(0, tope);
          return `<div class="tarjeta grupo-marca por-marca" data-marca="${esc(m)}"><h3 tabindex="-1">${esc(m)}<small>${l.length} ${l.length === 1 ? "modelo" : "modelos"}</small></h3>${ver.map(x => fila(x.mid, x.g)).join("")}${todas ? "" : `<button type="button" class="boton ver-marca" data-abrir="${esc(m)}">Ver los ${l.length} de ${esc(m)}</button>`}</div>`;
        }).join("");
      }
      $("#resultados").dataset.tipo = Object.keys(F.tipo)[0] || "";
      $("#resultados").innerHTML = html || sinResultados();
    };
    $("#buscar").addEventListener("input", pintar);
    pintar();
    // Si llegas ya con una búsqueda (desde el inicio o una marca), baja directo a los resultados.
    if (marcaFiltro) requestAnimationFrame(() => { const r = $("#buscar").closest(".buscador"); window.scrollTo({ top: r.getBoundingClientRect().top + scrollY - 70 }); });
  }

  // ---------- Ficha ----------
  // Arriba va lo que hace interesante al carro (destacados, desempeño, equipo, rivales);
  // abajo, la ficha técnica completa con la fuente de cada dato.
  // Orden de venta en México en noviembre de 2026 (INEGI, contado por Yahoo Noticias). General Motors y Stellantis salen por grupo, así que de ellos va su marca principal.
  const MAS_VENDIDAS = ["Nissan", "Chevrolet", "Mazda", "Volkswagen", "Toyota", "Kia", "Hyundai", "Ford"];
  const lugarMarca = m => (MAS_VENDIDAS.indexOf(m) + 1) || 99;
  const PLURAL = { "Sedán": "sedanes", "Hatchback": "hatchbacks", "Coupé": "coupés", "Convertible": "convertibles", "SUV": "SUVs", "Pickup": "pickups" };
  const tipoPlural = t => PLURAL[t] || "carros";
  // La cajuela solo se compara contra las que se midieron con el mismo método.
  const mismoMetodo = (v, o, campo) => campo === "rendimiento_combinado_kml" ? kmlServible(v) && kmlServible(o) : campo !== "cajuela_l" || (valor(v.cajuela_metodo) && valor(v.cajuela_metodo) === valor(o.cajuela_metodo) && valor(v.cajuela_metodo) !== "Volumen máximo");
  // Compara un dato contra los carros del mismo tipo: cuántos tienen el dato y a cuántos les gana.
  function posicion(v, campo, mejor) {
    const t = valor(v.carroceria), x = num(v[campo]);
    if (x == null || !mismoMetodo(v, v, campo)) return null;
    // Cuenta modelos, no versiones: de cada modelo se toma su mejor versión en ese dato.
    const mejorDe = new Map();
    for (const o of VENTA) {
      if (!(esND(v.carroceria) || valor(o.carroceria) === t) || num(o[campo]) == null || !mismoMetodo(v, o, campo)) continue;
      const k = o.marca + "|" + o.modelo, y = num(o[campo]), a = mejorDe.get(k);
      if (a == null || (mejor === "mayor" ? y > a : y < a)) mejorDe.set(k, y);
    }
    const propio = v.marca + "|" + v.modelo;
    const otros = [...mejorDe].filter(([k]) => k !== propio).map(([, y]) => y);
    const gana = otros.filter(y => (mejor === "mayor" ? y < x : y > x)).length;
    const mejores = otros.filter(y => (mejor === "mayor" ? y >= x : y <= x)).length;
    const uno = esND(v.carroceria) ? "" : minusc(t);
    const pierde = otros.filter(y => (mejor === "mayor" ? y > x : y < x)).length;
    return { n: mejorDe.size, gana, pierde, primero: mejores === 0, tipo: esND(v.carroceria) ? "carros" : tipoPlural(t), modelos: uno ? `modelos de ${uno}` : "modelos" };
  }
  const DESTACABLES = [
    ["potencia_hp", "mayor", n => `${n} hp`, "potencia", (p) => p.primero ? `El más potente de los ${p.n} ${p.modelos} de la guía` : `Más potente que ${p.gana} de los ${p.n} ${p.modelos}`],
    ["aceleracion_0_100_s", "menor", n => `${segundos(n)} s`, "de 0 a 100 km/h", p => p.primero ? `El más rápido de 0 a 100 de los ${p.n} ${p.modelos} con ese dato` : `Más rápido que ${p.gana} de ${p.n} ${p.modelos}`],
    ["rendimiento_combinado_kml", "mayor", n => `${n} km/l`, "rendimiento combinado", p => p.primero ? `El que menos gasta de los ${p.n} ${p.modelos} con ese dato` : `Gasta menos que ${p.gana} de ${p.n} ${p.modelos}`],
    ["precio_lista_mxn", "menor", n => pesos(n), "precio de lista", p => p.primero ? `El más barato de los ${p.n} ${p.modelos}` : `Más barato que ${p.gana} de los ${p.n} ${p.modelos}`],
    ["cajuela_l", "mayor", n => `${n} L`, "de cajuela", p => p.primero ? `La cajuela más grande de los ${p.n} ${p.modelos} medidos igual` : `Más cajuela que ${p.gana} de ${p.n} ${p.modelos} medidos igual`],
    ["velocidad_max_kmh", "mayor", n => `${n} km/h`, "velocidad máxima", p => p.primero ? `La más alta de los ${p.n} ${p.modelos} con ese dato` : `Más que ${p.gana} de ${p.n} ${p.modelos}`],
  ];
  const NORMAS_TXT = "Cómo leer la autonomía: NEDC es la más optimista, WLTP queda en medio y EPA es la que más se acerca al uso real. Con calor y aire acondicionado, o en carretera, rinde menos que cualquiera de las tres.";
  // Lo que debes saber: el mismo dato, visto del otro lado.
  const CONTRAS = [
    ["potencia_hp", "mayor", n => `${n} hp`, "potencia", p => `Menos potente que ${p.pierde} de los ${p.n} ${p.modelos}`],
    ["aceleracion_0_100_s", "menor", n => `${segundos(n)} s`, "de 0 a 100 km/h", p => `Más lento que ${p.pierde} de ${p.n} ${p.modelos}`],
    ["rendimiento_combinado_kml", "mayor", n => `${n} km/l`, "rendimiento combinado", p => `Gasta más que ${p.pierde} de ${p.n} ${p.modelos}`],
    ["precio_lista_mxn", "menor", n => pesos(n), "precio de lista", p => `Más caro que ${p.pierde} de los ${p.n} ${p.modelos}`],
    ["cajuela_l", "mayor", n => `${n} L`, "de cajuela", p => `Menos cajuela que ${p.pierde} de ${p.n} ${p.modelos} medidos igual`],
    ["largo_mm", "menor", n => `${(n / 1000).toFixed(2)} m`, "de largo", p => `Más largo que ${p.pierde} de ${p.n} ${p.modelos}: fíjate si cabe en tu cochera`],
  ];
  // Hasta tres puntos de cada lado, todos sacados de los datos. Si de un lado hay menos de dos, la sección no sale.
  function buenoYMalo(v) {
    const arma = (l, lado) => l.map(([c, mejor, f, que, frase]) => {
      const p = posicion(v, c, mejor), k = p && p.n >= 5 ? p[lado] / (p.n - 1) : 0;
      return k > 0.5 ? { c, valor: f(num(v[c])), que, frase: frase(p), k } : null;
    }).filter(Boolean).sort((a, b) => b.k - a.k);
    const bueno = arma(DESTACABLES, "gana"), malo = arma(CONTRAS, "pierde"), e = estrellasNcap(v), b = numBolsas(v), av = avisoSeguridad(v);
    if (e >= 4) bueno.unshift({ c: "latin_ncap", valor: `${e} ★`, que: "Latin NCAP", frase: String(valor(v.latin_ncap)) });
    else if (b >= 8) bueno.splice(1, 0, { c: "bolsas_aire", valor: `${b}`, que: "bolsas de aire", frase: "La mayoría de los carros de la guía trae 6." });
    if (av?.malo) malo.unshift({ c: e != null ? "latin_ncap" : numBolsas(v) != null ? "bolsas_aire" : "latin_ncap_parecido", valor: e != null ? `${e} ★` : pruebaMala(v) ? `${pruebaParecida(v).estrellas} ★` : `${b}`, que: e != null ? "Latin NCAP" : pruebaMala(v) ? "uno casi igual, en Latin NCAP" : "bolsas de aire", frase: av.texto });
    const g = String(valor(v.garantia) || "").match(/^(\d+) años? o ([\d,]+ km)/);
    if (g && g[1] >= 4) bueno.push({ c: "garantia", valor: `${g[1]} años`, que: "de garantía", frase: `O ${g[2]}, lo que ocurra primero. Lo más común en la guía son 3 años o 60,000 km.` });
    // Ayudas que evitan choques: si la marca dice que no, o ni las menciona, se avisa. "No menciona" no es "no trae".
    for (const [c, que] of [["frenado_emergencia", "frenado de emergencia"], ["camara", "cámara de reversa"]]) { const x = valor(v[c]);
      if (/^no\b/i.test(x || "")) malo.push({ c, valor: /no aparece/i.test(x) ? "Pregunta" : "No", que, frase: /no aparece/i.test(x) ? "La marca no lo menciona en esta versión." : "La marca dice que esta versión no lo trae." }); }
    const dos = l => l.slice(0, 3);
    return dos(bueno).length >= 2 && dos(malo).length >= 2 ? { bueno: dos(bueno), malo: dos(malo) } : null;
  }
  const EQUIPO = [["crucero_adaptativo", "Crucero adaptativo", "Acelera y frena solo en carretera"], ["frenado_emergencia", "Frenado de emergencia", "Frena si detecta un choque"],
    ["punto_ciego", "Alerta de punto ciego", "Te avisa si alguien viene a tu lado"], ["camara", "Cámara de reversa", "Para estacionarte"],
    ["carplay", "Apple CarPlay", "Tu iPhone en la pantalla"], ["android_auto", "Android Auto", "Tu Android en la pantalla"], ["quemacocos", "Quemacocos", "Techo que se abre"]];
  const SI = ic('<path d="m5 12 5 5 9-10"/>'), NO = ic('<path d="M6 12h12"/>');
  const MAX = c => Math.max(...VENTA.map(o => num(o[c]) || 0));

  // Esqueleto gris mientras se baja algo.
  const ESQUELETO = `<div class="contenedor pantalla esqueleto" aria-busy="true"><span class="sr-only">Cargando…</span><div class="sk sk-foto"></div><div class="sk sk-titulo"></div><div class="sk sk-linea"></div><div class="sk sk-linea corta"></div><div class="sk sk-boton"></div></div>`;
  const errorCarga = e => `<div class="contenedor pantalla"><p class="aviso error">${esc(e.message)}. Revisa tu conexión.</p><button type="button" class="boton principal" data-accion="reintentar">Intentar de nuevo</button></div>`;
  // La ficha completa (con fuentes y textos largos) se baja solo al abrir el carro; la segunda vez ya está guardada.
  function pantallaFicha(mid, vid) {
    const ix = GRUPOS.get(mid) || (porId(mid) && GRUPOS.get(porId(mid).modelo_id));
    if (!ix) { pintarBarra("Ficha", "#/catalogo"); app.innerHTML = `<div class="contenedor pantalla"><div class="vacio no-hay"><span class="vacio-num">404</span><h1>No encontramos ese carro</h1><p>Puede que el enlace esté mal escrito o que el modelo ya no esté en la guía.</p><div class="vacio-botones"><a class="boton principal pildora negra" href="#/catalogo">Ver todos los modelos<span class="disco chico">${ICONOS.diag}</span></a><a class="boton" href="#/">Ir al inicio</a></div></div></div>`; return; }
    const m = ix[0].modelo_id;
    pintarBarra(`${ix[0].marca} ${ix[0].modelo}${typeof ix[0].anio_modelo === "number" ? " " + ix[0].anio_modelo : ""}`, "#/catalogo");
    if (fichaLista(m)) return pintarFicha(m, vid, fichaLista(m));
    const yo = location.hash;
    app.innerHTML = ESQUELETO; cargaEmpieza();
    cargarFicha(m).then(f => { cargaTermina(); if (location.hash !== yo) return;
      // El cuadro gris se desvanece y la ficha aparece en su lugar, sin salto.
      const conVT = document.startViewTransition && !sinMov();
      const cambia = () => { pintarFicha(m, vid, f); if (!conVT) app.firstElementChild?.classList.add("desde-esqueleto"); };
      if (conVT) document.startViewTransition(cambia); else cambia();
    }, e => { cargaTermina(); if (location.hash === yo) app.innerHTML = errorCarga(e); });
  }
  function pintarFicha(mid, vid, ficha) {
    const vs = ficha.versiones;
    const v = vs.find(x => x.id === vid) || vs.find(x => !enPausa(x)) || vs[0];
    const base = vs[0];
    const refs = crearReferencias(ficha, { discreto: true });
    const venta = vs.filter(x => !enPausa(x));
    const pausadas = vs.filter(enPausa);
    const etiqueta = x => (x.modelo !== base.modelo ? x.modelo + " " : "") + (versionCorta(x) || (x.version && x.version !== "N/D" && x.version !== "Versión publicada" ? x.version : "Versión única"));
    const fila = ([nombre, campo, op]) => {
      // El fabricante da un rango según el motor y no dice cuál trae cada versión: se enseña el rango en vez de N/D.
      const d = datoFila(v, campo);
      return `<div><dt>${esc(nombre)}</dt><dd>${mostrarDato(d, op)}${refs.marca(d)}${campo === "latin_ncap" && ncapParecido(v) ? `<span class="dato-parecido">${esc(ncapParecido(v))}${refs.marca(v.latin_ncap_parecido)}.${/según su ficha/.test(valor(v.latin_ncap_parecido)) ? "" : " " + esc(v.latin_ncap_parecido.nota || "")}</span>` : ""}${d?.nota ? `<span class="dato-nota">${esc(d.nota)}</span>` : ""}</dd></div>`;
    };
    const precio = num(v.precio_lista_mxn);
    const mes = precio ? rangoMes(precio * 0.8, 60) : null;
    // Frase de arriba, armada solo con datos publicados.
    const lema = [[valor(v.carroceria) && valor(v.carroceria) + (valor(v.carroceria_detalle) ? " " + valor(v.carroceria_detalle) + "," : ""), num(v.potencia_hp) && `${num(v.potencia_hp)} hp`].filter(Boolean).join(" de "),
      valor(v.transmision) && minusc(valor(v.transmision)), valor(v.traccion) && "tracción " + minusc(valor(v.traccion))].filter(Boolean).join(" · ");
    const bm = buenoYMalo(v);
    const pista = Array.isArray(valor(v.pista)) ? valor(v.pista) : [];
    const medidores = [["aceleracion_0_100_s", "0 a 100 km/h", n => segundos(n) + " s", "menor"], ["velocidad_max_kmh", "Velocidad máxima", n => n + " km/h", "mayor"], ["potencia_hp", "Potencia", n => n + " hp", "mayor"]]
      .filter(([c]) => num(v[c]) != null).map(([c, t, f, mejor]) => {
        const x = num(v[c]), todos = VENTA.map(o => num(o[c])).filter(n => n != null);
        const pct = mejor === "mayor" ? x / Math.max(...todos) : Math.min(...todos) / x;
        return `<div class="medidor"><span>${t}</span><b>${f(x)}${refs.marca(v[c])}</b><i><s style="width:${Math.round(pct * 100)}%"></s></i></div>`;
      });
    // Franja de 4 datos clave: los primeros de esta lista que la marca publique.
    const clave = [["potencia_hp", "Potencia", n => `${n} hp`], ["autonomia_km", "Autonomía", n => `${n} km${valor(v.autonomia_norma) ? " " + valor(v.autonomia_norma) : ""}`], ["autonomia_electrica_km", "Solo eléctrico", n => `${n} km`], ["rendimiento_combinado_kml", "Rendimiento", n => `${n} km/l`],
      ["aceleracion_0_100_s", "0 a 100 km/h", n => `${segundos(n)} s`], ["cajuela_l", "Cajuela", n => `${n} L`], ["pasajeros", "Pasajeros", n => `${n}`],
      ["velocidad_max_kmh", "Vel. máxima", n => `${n} km/h`], ["pantalla_pulg", "Pantalla", n => `${n}"`]].filter(([c]) => num(v[c]) != null);
    if (!esND(v.autonomia_texto)) clave.splice(1, 0, ["autonomia_texto", "Autonomía", null]);
    clave.length = Math.min(clave.length, 4);
    const kgHp = num(v.peso_kg) && num(v.potencia_hp) ? (num(v.peso_kg) / num(v.potencia_hp)).toFixed(1) : null;
    const deportivo = pista.length || num(v.aceleracion_0_100_s) != null;
    const familia = FAM_DE.get(base.modelo_id);
    const rivales = FAMILIAS.filter(f => f !== familia)
      .map(({ g }) => g.filter(o => !enPausa(o) && num(o.precio_lista_mxn) != null && (esND(v.carroceria) || valor(o.carroceria) === valor(v.carroceria)))
        .sort((a, b) => Math.abs(num(a.precio_lista_mxn) - precio) - Math.abs(num(b.precio_lista_mxn) - precio))[0]).filter(Boolean)
      .sort((a, b) => Math.abs(num(a.precio_lista_mxn) - precio) - Math.abs(num(b.precio_lista_mxn) - precio)).slice(0, 3);
    // En un eléctrico, al menos un rival también lo es: el más cercano en precio, primero de su mismo tipo.
    let hayElectrico = null;
    if (familiaCombustible(v) === "Eléctrico" && !rivales.some(o => familiaCombustible(o) === "Eléctrico")) {
      const l = VENTA.filter(o => famDe(o) !== famDe(v) && familiaCombustible(o) === "Eléctrico" && num(o.precio_lista_mxn) != null).sort((a, b) => Math.abs(num(a.precio_lista_mxn) - precio) - Math.abs(num(b.precio_lista_mxn) - precio));
      hayElectrico = l.find(o => valor(o.carroceria) === valor(v.carroceria)) || l[0];
      if (hayElectrico) rivales.splice(2, 1, hayElectrico);
    }
    // El año se escoge aquí: es el mismo carro, con otra ficha.
    const anios = familia.anios.map(m => [m, GRUPOS.get(m)[0].anio_modelo]).sort((a, b) => b[1] - a[1]);
    const selAnio = anios.length > 1 ? `<nav class="anios-ficha" aria-label="Año modelo"><span>Año</span>${anios.map(([m, a]) => `<a class="opcion pequena" href="#/ficha/${esc(m)}" ${m === base.modelo_id ? 'aria-current="true"' : ""}>${esc(a)}</a>`).join("")}</nav>` : "";
    // Casi todas las fotos libres son de fuera: para el interior, la liga a la página del carro en el sitio de su marca.
    const paginas = Object.values(ficha.fuentes).filter(f => f.tipo === "Marca México" && !/\.pdf|precio|lista|cotiza/i.test(f.url) && !/lista|precios desde|todos/i.test(f.titulo));
    const oficial = paginas.find(f => sinAcentos(f.url + " " + f.titulo).includes(palabras(base.modelo)[0])) ;
    const ligaFotos = oficial ? `<p class="liga-fotos"><a href="${esc(oficial.url)}" target="_blank" rel="noopener">Ver fotos del interior en el sitio de ${esc(base.marca)}${ICONOS.diag}</a></p>` : "";

    app.innerHTML = `<div class="contenedor pantalla ficha-pantalla">
      <section class="f-escena escena${v.foto?.url ? "" : " sin-foto"}" style="${pinta(v)}">
        <p class="marca-ficha">${esc(base.marca)}</p>
        ${teatro(v, base.modelo, { etq: "h1", chico: typeof base.anio_modelo === "number" ? String(base.anio_modelo) : "", carga: 'fetchpriority="high"' })}
        <p class="h-credito">${esc(creditoCorto(v))}</p>
      </section>
      <section class="ficha-hero franja${v.foto?.url ? "" : " sin-real"}">
        ${v.foto?.url ? `<div class="ficha-foto">${galeria(v)}</div>` : ""}
        <div class="ficha-texto">
          ${lema ? `<p class="lema">${esc(lema)}</p>` : ""}
          <div class="precio-hero"><span class="version-hero">${esc(etiqueta(v))}</span><b>${mostrarDato(v.precio_lista_mxn, { formato: pesos })}</b>${htmlPromo(v, true)}
            ${mes && !enPausa(v) ? `<span class="mes-hero">o de <b>${mes[0]}</b> a <b>${mes[1]}</b> al mes, sin seguro ni comisión. Con 20% de enganche, 60 meses y tasa de ${TASAS.baja}% a ${TASAS.media}% (${FUENTE_TASA})</span>` : ""}</div>
          ${clave.length ? `<dl class="ficha-clave">${clave.map(([c, t, fmt]) => `<div><dt>${t}</dt><dd>${esc(fmt ? fmt(num(v[c])) : valor(v[c]))}</dd></div>`).join("")}</dl>` : ""}
          ${selAnio}${ligaFotos}
          ${pausadas.length ? `<p class="aviso">${pausadas.length === vs.length ? "Ya no se vende en agencia." : `${pausadas.length} de ${vs.length} versiones ya no se venden en agencia.`}</p>` : ""}
          <div class="acciones-ficha">${mes && !enPausa(v) ? `<a class="boton principal" href="#/simulador/mensualidad/${esc(v.id)}">${ICONOS.credito}Calcular mensualidad</a>` : ""}${enPausa(v) ? "" : botonComparar(v.id, true)}${botonGuardar(v.id, true)}${botonCompartir(v.modelo_id, v.id, true)}</div>
          ${refs.pie([v.precio_lista_mxn, ...(promoVigente(v) ? [v.precio_promo] : []), ...clave.map(([c]) => v[c]), ...[...new Set(pausadas.flatMap(x => x.estado_fuente || []))].map(c => ({ valor: 1, fuente: c }))])}
        </div>
      </section>

      ${vs.length > 1 ? `<section class="seccion versiones-ficha">
        <div class="seccion-titulo"><h2>Versiones <span class="cuantas">${vs.length}</span></h2>${venta.length > 1 ? `<button type="button" class="enlace" data-accion="comparar-versiones" data-mid="${esc(mid)}">Comparar versiones</button>` : ""}</div>
        <nav class="pestanas-version" aria-label="Versiones">${vs.map(x => `<a href="#/ficha/${esc(mid)}/${esc(x.id)}" ${x.id === v.id ? 'aria-current="true"' : ""}><b>${esc(etiqueta(x))}</b><small>${num(x.precio_lista_mxn) ? pesos(num(x.precio_lista_mxn)) : "Precio N/D"}${enPausa(x) ? " · en pausa" : ""}</small></a>`).join("")}</nav>
      </section>` : ""}
      ${(n => n ? `<p class="nota">${n}</p>` : "")([v.precio_lista_mxn?.nota && esc(v.precio_lista_mxn.nota), precio && ficha.fuentes[v.precio_lista_mxn.fuente]?.consultado && `Precio consultado el ${fechaCorta(ficha.fuentes[v.precio_lista_mxn.fuente].consultado)}.`].filter(Boolean).join(" "))}
      ${precioViejo(ficha, v) ? `<p class="aviso">Este precio tiene más de ${DIAS_PRECIO_VIEJO} días sin revisarse.</p>` : ""}

      ${bm ? `<section class="seccion bueno-malo">
        <div class="seccion-titulo"><h2>Lo bueno y lo que debes saber</h2><p>Comparado con los demás ${esc(tipoPlural(valor(v.carroceria)))} de la guía, con datos publicados.</p></div>
        <div class="bm">${[["bueno", "Lo bueno"], ["malo", "Lo que debes saber"]].map(([k, t]) => `<div class="bm-lado ${k}"><h3>${t}</h3><ul>${bm[k].map(x => `<li><b>${esc(x.valor)}</b><div><span>${esc(x.que)}</span><p>${esc(x.frase)}</p></div></li>`).join("")}</ul></div>`).join("")}</div>
        ${refs.pie([...bm.bueno, ...bm.malo].map(x => v[x.c]))}
      </section>` : ""}

      ${deportivo ? `<section class="pista franja">
        <div class="seccion-titulo"><h2>Hecho para manejar</h2><p>Lo que la marca publica de su desempeño y de lo que trae para la pista.</p></div>
        <div class="pista-grid">
          <div class="medidores">${medidores.join("")}${kgHp ? `<div class="medidor"><span>Peso por cada hp</span><b>${kgHp} kg</b><small>Calculado con el peso y la potencia de la marca. Menos es mejor.</small></div>` : ""}
            ${num(v.aceleracion_0_100_s) == null ? '<p class="nota">La marca no publica el 0 a 100 km/h de esta versión.</p>' : ""}</div>
          ${pista.length ? `<ul class="lista-pista">${pista.map(t => `<li>${SI}<span>${esc(t)}</span></li>`).join("")}</ul><p class="nota">Tiempos de cuarto de milla y de vuelta en circuito: las marcas no los publican; los agregaremos de pruebas de revistas, marcados como tales.</p>` : ""}
        </div>
        ${refs.pie([v.pista, ...["aceleracion_0_100_s", "velocidad_max_kmh", "potencia_hp", "peso_kg"].map(c => v[c])])}
      </section>` : ""}

      <section class="seccion">
        <div class="seccion-titulo"><h2>Lo que trae</h2></div>
        ${(() => { // Primero lo que sí trae; lo que la marca no menciona va junto en una sola línea, para que no parezca una lista de fallas.
          const b = numBolsas(v), filas = EQUIPO.map(([c, t, d]) => ({ c, t, d, x: valor(v[c]), si: tiene(v[c]), nd: esND(v[c]) }));
          if (b) filas.unshift({ t: `${b} bolsas de aire`, d: esc((String(valor(v.bolsas_aire)).match(/\((.+)\)/)?.[1] || "").replace(/^./, m => m.toUpperCase())) || "Según la marca", si: true });
          for (const [c, t] of [["pantalla_pulg", x => `Pantalla de ${x}"`], ["rines", x => `Rines: ${minusc(String(x))}`], ["vestiduras", x => `Vestiduras: ${minusc(String(x))}`]]) if (!esND(v[c]) && valor(v[c]) !== "No aparece" && valor(v[c]) !== "No") filas.push({ t: esc(t(valor(v[c]))), d: "", si: true });
          const si = filas.filter(f => f.si), otras = filas.filter(f => !f.si && !f.nd && f.x !== "No aparece"), noDice = filas.filter(f => !f.si && (f.nd || f.x === "No aparece"));
          return `${si.length || otras.length ? `<ul class="equipo">${si.map(f => `<li class="si">${SI}<span><b>${f.t}</b><small>${f.d}</small></span></li>`).join("")}${otras.map(f => `<li class="no">${NO}<span><b>${f.t}</b><small>${esc(f.x)}</small></span></li>`).join("")}</ul>` : ""}
          ${noDice.length ? `<p class="equipo-nodice"><b>La marca no menciona${si.length ? "" : " ninguno de estos"}:</b> ${esc(lista(noDice.map(f => /^(Apple|Android)/.test(f.t) ? f.t : minusc(f.t))))}. Si te importa, pregúntalo en la agencia.</p>` : ""}`; })()}
        ${refs.pie(["bolsas_aire", ...EQUIPO.map(([c]) => c), "pantalla_pulg", "rines", "vestiduras"].map(c => v[c]))}
      </section>

      ${rivales.length ? `<section class="seccion">
        <div class="seccion-titulo"><h2>Contra quién compite</h2><p>Los ${esc(tipoPlural(valor(v.carroceria)))} de la guía con el precio más parecido.${hayElectrico ? " El último es el eléctrico más cercano en precio." : ""}</p></div>
        <div class="rivales">${rivales.map(r => `<a class="rival" href="#/ficha/${esc(r.modelo_id)}/${esc(r.id)}"><span class="mini">${miniatura(r)}</span>
          <span><b>${esc(nombreVersion(r))}</b><small>${pesos(num(r.precio_lista_mxn))}${num(r.potencia_hp) ? ` · ${num(r.potencia_hp)} hp` : ""}</small></span></a>`).join("")}</div>
        ${!enPausa(v) ? `<button type="button" class="boton" data-accion="comparar-rivales" data-ids="${esc([v.id, ...rivales.map(r => r.id)].slice(0, MAX_COMPARAR).join(","))}">Compararlo con ${rivales.length === 1 ? "este rival" : "estos rivales"}</button>` : ""}
      </section>` : ""}

      <section class="seccion">
        <div class="seccion-titulo"><h2>Ficha técnica completa</h2><p>${esc(etiqueta(v))}. Al final de cada sección, «Ver fuente» abre de dónde salió cada dato.</p></div>
        <div>${seccionesDe([v]).map(([nombre, filas], i) => {
          const nd = filas.filter(([, c]) => esND(v[c]) && !(c === "autonomia_km" && !esND(v.autonomia_texto))).length;
          return `<details class="tarjeta bloque" ${i < 1 ? "open" : ""}><summary>${esc(nombre)}${nd ? `<small>${nd} N/D</small>` : ""}${ICONOS.abajo}</summary><dl class="datos">${filas.map(fila).join("")}</dl>${nombre === "Batería y carga" ? `<p class="nota nota-norma">${NORMAS_TXT}${valor(v.autonomia_norma) === "Estimado de la marca" ? " La de este carro es un estimado de la propia marca." : ""}</p>` : ""}${refs.pie(filas.flatMap(([, c]) => (c === "latin_ncap" ? [v[c], v.latin_ncap_parecido] : [v[c]])))}</details>`;
        }).join("")}</div>
      </section>
      ${(v.notas || []).length ? `<section class="seccion"><h2>Notas</h2>${v.notas.map(n => `<p class="aviso">${esc(n)}</p>`).join("")}</section>` : ""}
      <section class="seccion"><h2>Todas las fuentes de esta ficha</h2>${refs.lista()}</section>
    </div>`;
    activarGaleria(app); ponerEscena(tonoDe(v), app.querySelector(".f-escena"));
  }

  // ---------- Simulador de crédito ----------
  // Dos modos: "capacidad" (cuánto carro me alcanza) y "mensualidad" (cuánto pagaría por un carro).
  // Los números de ejemplo no son de ningún banco: el usuario pone los de su cotización.
  const PLAZOS = [12, 24, 36, 48, 60, 72, 84];
  const SIM_BASE = { pago: 8000, efectivo: 100000, tasa: TASAS.media, plazo: 60, iva: true, comision: 0, seguro: 0, estado: "sonora", refrendo: 1979, servicio: 0, servDe: "", km: 250, precio: 400000, objetivo: 8000, engancheP: 20, vid: "" };
  let SIM = { ...SIM_BASE, ...leer("simulador", {}) };
  // Quien ya lo había abierto tenía guardado el ejemplo viejo (13% y seguro en cero): se cambia una sola vez.
  if (SIM.v !== 3) {
    if (SIM.tasa === 13) SIM.tasa = TASAS.media;
    // El seguro venía puesto en $9,000 para todos y el refrendo en el de Baja California: se quitan si nadie los había cambiado.
    if (SIM.seguro === 9000) SIM.seguro = 0;
    if (SIM.refrendo === 1193) { SIM.estado = "sonora"; SIM.refrendo = 1979; } else if (SIM.refrendo !== 1979) SIM.estado = "otro";
    SIM.v = 3;
  }
  // Refrendo por estado: [nombre, monto, de dónde sale]. "Otro" lo pone la persona.
  const REFRENDO = {
    sonora: ["Sonora", 1979, 'el total de 2027 en Sonora es de $1,979 (<a href="https://www.elimparcial.com/son/sonora/2026/12/15/revalidacion-vehicular-en-sonora-costara-mil-979-pesos-en-2027/" target="_blank" rel="noopener">El Imparcial, diciembre de 2026</a>)'],
    bc: ["Baja California", 1167, 'es el de 2026 en Baja California, $1,167.33 (<a href="https://radarbc.com/general/estos-son-los-costos-y-modalidades-para-renovar-placas-y-licenica-en-bc/" target="_blank" rel="noopener">Radar BC, enero de 2026</a>); el de 2027 no lo encontramos'],
    otro: ["Otro", null, "pon el de tu estado"],
  };
  const COTIZA = '<a href="https://webappsos.condusef.gob.mx/SimuladorSeguroAutomovil/" target="_blank" rel="noopener">Cotízalo</a>';
  // El costo de los servicios se llena solo cuando la marca lo publica para ese carro.
  function ponServicio() {
    if (!SIM.vid || SIM.servVid === SIM.vid) return;
    const n = num(porId(SIM.vid)?.servicio_anual_mxn), auto = SIM.servDe === "marca";
    if (n) { SIM.servicio = n; SIM.servDe = "marca"; } else if (auto) { SIM.servicio = 0; SIM.servDe = ""; }
    SIM.servVid = SIM.vid;
  }
  const guardarSim = () => guardar("simulador", SIM);
  const redondo = n => pesos(Math.round(n));

  function calcularSim(modo, cambios = {}) {
    const s = { ...SIM, ...cambios };
    let prestamo, enganche;
    if (modo === "capacidad") {
      // Tu efectivo paga el enganche y la comisión por apertura.
      prestamo = prestamoMaximo(s.pago, s.tasa, s.plazo, s.iva);
      if (s.comision > 0) prestamo = Math.min(prestamo, s.efectivo / (s.comision / 100));
      enganche = Math.max(0, s.efectivo - prestamo * s.comision / 100);
    } else {
      enganche = Math.min(s.precio, s.precio * s.engancheP / 100);
      prestamo = s.precio - enganche;
    }
    const filas = tablaPagos(prestamo, s.tasa, s.plazo, s.iva);
    const suma = k => filas.reduce((a, f) => a + f[k], 0);
    const r = { precio: prestamo + enganche, enganche, prestamo, pago: mensualidad(prestamo, s.tasa, s.plazo, s.iva), filas,
      intereses: suma("interes"), ivaInt: suma("iva"), comision: prestamo * s.comision / 100, seguro: s.seguro * Math.ceil(s.plazo / 12) };
    r.total = r.precio + r.intereses + r.ivaInt + r.comision + r.seguro;
    return r;
  }

  // Cantidades en pesos: se escriben con comas de miles ($1,250,000).
  const conComas = n => Math.round(n).toLocaleString("es-MX");
  const leerPesos = t => Number(String(t).replace(/[^\d]/g, ""));
  const entradaPesos = (id, k, valor, etiqueta = "") => `<input id="${id}" ${k ? `data-k="${k}"` : ""} data-pesos type="text" inputmode="numeric" autocomplete="off" value="${conComas(valor)}"${etiqueta ? ` aria-label="${etiqueta}"` : ""}>`;
  // Al escribir, pone las comas sin mover el cursor de lugar.
  function ponerComas(e) {
    const dig = e.value.slice(e.selectionStart ?? e.value.length).replace(/\D/g, "").length;
    const n = e.value.replace(/\D/g, "");
    e.value = n ? conComas(Number(n)) : "";
    let pos = e.value.length;
    for (let quedan = dig; quedan > 0 && pos > 0; pos--) if (/\d/.test(e.value[pos - 1])) quedan--;
    if (document.activeElement === e) e.setSelectionRange(pos, pos);
  }

  // Un número con su barra: los dos se mueven juntos.
  const campo = (k, texto, { min, max, step, pre = "$", suf = "", ayuda = "" }) => `<div class="campo">
    <label for="s-${k}">${texto}</label>
    <div class="entrada-num">${pre ? `<span>${pre}</span>` : ""}${pre === "$" ? entradaPesos(`s-${k}`, k, SIM[k]) : `<input id="s-${k}" data-k="${k}" type="number" inputmode="decimal" min="${min}" max="${max}" step="${step}" value="${SIM[k]}">`}${suf ? `<span>${suf}</span>` : ""}</div>
    <input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${Math.min(SIM[k], max)}" aria-label="${texto}">
    ${ayuda ? `<p class="nota">${ayuda}</p>` : ""}</div>`;

  // En el celular las secciones largas del simulador empiezan cerradas; si la persona abre una, se queda abierta al mover los controles.
  const SIM_ABIERTO = {};
  const abierto = k => SIM_ABIERTO[k] ?? matchMedia("(min-width: 960px)").matches;
  function pantallaSimulador(modo, vid) {
    modo = modo === "mensualidad" ? "mensualidad" : "capacidad";
    const elegido = vid && porId(vid);
    if (elegido && num(elegido.precio_lista_mxn) != null) { SIM.vid = elegido.id; SIM.precio = num(elegido.precio_lista_mxn); }
    ponServicio(); guardarSim();
    pintarBarra("Simulador de crédito", "#/");
    const carroSim = SIM.vid && porId(SIM.vid);
    const plazos = `<div class="campo"><span class="etiqueta">Plazo</span><div class="opciones">${PLAZOS.map(p => `<button type="button" class="opcion pequena" data-plazo="${p}" aria-pressed="${SIM.plazo === p}">${p} meses</button>`).join("")}</div></div>`;
    const extras = `<details class="mas"><summary>Más opciones: IVA, comisión y seguro${ICONOS.abajo}</summary>
      <label class="check"><input type="checkbox" id="s-iva" ${SIM.iva ? "checked" : ""}> Sumar IVA de 16% a los intereses</label>
      <p class="nota">En México el banco cobra IVA sobre los intereses. Si tu cotización ya lo incluye en la tasa, quítalo.</p>
      ${campo("comision", "Comisión por apertura", { min: 0, max: 5, step: 0.1, pre: "", suf: "%", ayuda: "Porcentaje del préstamo que se paga al firmar. Sale de tu efectivo." })}
      ${campo("seguro", "Seguro del carro al año", { min: 0, max: 60000, step: 500, ayuda: `Vacío hasta que lo cotices: cambia mucho con tu edad, tu ciudad y el carro. ${COTIZA} gratis en el simulador de la Condusef. Se suma al costo total, no a la mensualidad.` })}
    </details>`;
    const ayudaTasa = `${TASAS.texto}. Fuente: ${FUENTE_TASA}. Pon la de tu cotización.`;
    const campoTasa = campo("tasa", "Tasa de interés anual", { min: 0, max: 35, step: 0.1, pre: "", suf: "%", ayuda: ayudaTasa }).replace('<p class="nota">', `<div class="opciones">${[TASAS.baja, TASAS.media].map((t, i) => `<button type="button" class="opcion pequena" data-tasa="${t}">${t}% ${i ? "promedio" : "la más baja"}</button>`).join("")}</div><p class="nota">`);
    const controles = modo === "capacidad" ? `
      ${campo("pago", "¿Cuánto puedes pagar al mes?", { min: 0, max: 60000, step: 500 })}
      ${campo("efectivo", "¿Cuánto tienes para el enganche?", { min: 0, max: 2000000, step: 5000 })}
      ${campoTasa}
      ${plazos}${extras}` : `
      <div class="campo"><span class="etiqueta">Carro</span>
        <div class="sim-carro"><b id="s-carro">${carroSim ? esc(nombreVersion(carroSim)) : "Precio escrito a mano"}</b><button type="button" class="boton chico" id="s-elige">${carroSim ? "Cambiar carro" : "Elegir un carro"}</button></div><div id="eligeSim" hidden></div></div>
      ${campo("precio", "Precio del carro", { min: 100000, max: 4000000, step: 5000 })}
      ${campo("objetivo", "Mensualidad que quisieras pagar", { min: 0, max: 60000, step: 500 })}
      <div class="campo"><label for="s-engancheP">Enganche</label>
        <div class="fila-entradas"><div class="entrada-num"><span>$</span>${entradaPesos("s-engancheD", "", SIM.precio * SIM.engancheP / 100, "Enganche en pesos")}</div>
        <div class="entrada-num"><input id="s-engancheP" data-k="engancheP" type="number" inputmode="decimal" min="0" max="90" step="1" value="${SIM.engancheP}"><span>%</span></div></div>
        <input type="range" data-k="engancheP" min="0" max="90" step="1" value="${SIM.engancheP}" aria-label="Enganche en porcentaje">
        <div class="opciones">${[10, 20, 30].map(p => `<button type="button" class="opcion pequena" data-enganche="${p}">${p}%</button>`).join("")}</div></div>
      ${campoTasa}
      ${plazos}${extras}`;
    app.innerHTML = `<div class="contenedor pantalla sim-pantalla">
      <div class="encabezado"><h1>Simulador de crédito</h1><p>Calcula cuánto carro te alcanza o cuánto pagarías al mes por el que te gusta.</p></div>
      <nav class="pestanas" aria-label="Modo">
        <a href="#/simulador/capacidad" ${modo === "capacidad" ? 'aria-current="page"' : ""}>Cuánto me alcanza</a>
        <a href="#/simulador/mensualidad" ${modo === "mensualidad" ? 'aria-current="page"' : ""}>Cuánto pago al mes</a>
      </nav>
      <div class="sim">
        <a class="sim-mini" id="simMini" href="#simRes" aria-hidden="true" tabindex="-1"></a>
        <form class="tarjeta relleno sim-controles" id="simForm" onsubmit="return false">${controles}</form>
        <div class="sim-resultados" id="simRes" aria-live="polite"></div>
      </div>
    </div>`;
    const form = $("#simForm");
    $("#simRes").addEventListener("toggle", e => { const k = e.target.dataset?.plegable; if (k) SIM_ABIERTO[k] = e.target.open; }, true);
    const sincronizar = k => form.querySelectorAll(`[data-k="${k}"]`).forEach(e => { if (document.activeElement !== e) e.value = "pesos" in e.dataset ? conComas(SIM[k]) : SIM[k]; });
    const engancheD = () => { const d = $("#s-engancheD"); if (d && document.activeElement !== d) d.value = conComas(SIM.precio * SIM.engancheP / 100); };
    const repintar = () => {
      guardarSim(); $("#simRes").innerHTML = resultadosSim(modo);
      const h = $("#simRes .sim-hero"); $("#simMini").innerHTML = `<span>${h.querySelector("span").textContent}</span><b>${h.querySelector("b").textContent}</b>`;
      // El número cambia con un pequeño golpe para que se note que respondió a lo que moviste (04).
      const cifra = h.querySelector("b").textContent;
      if (simAntes && cifra !== simAntes) { latido(h.querySelector("b")); latido($("#simMini b")); }
      simAntes = cifra; vigila.disconnect(); vigila.observe(h);
    };
    const vigila = new IntersectionObserver(([e]) => $("#simMini")?.classList.toggle("oculta", e.isIntersecting), { rootMargin: "-64px 0px 0px" });
    let simAntes = "";
    form.addEventListener("input", e => {
      const t = e.target, k = t.dataset.k;
      if ("pesos" in t.dataset) ponerComas(t);
      if (k) { const n = "pesos" in t.dataset ? leerPesos(t.value) : Number(t.value); if (t.value === "" || !Number.isFinite(n) || n < 0) return; SIM[k] = n; sincronizar(k); }
      if (t.closest("#eligeSim")) return;
      if (k === "precio") { SIM.vid = ""; const sel = $("#s-carro"); if (sel) sel.textContent = "Precio escrito a mano"; }
      if (t.id === "s-engancheD" && SIM.precio > 0) { SIM.engancheP = Math.min(90, Math.round(leerPesos(t.value) / SIM.precio * 1000) / 10); sincronizar("engancheP"); }
      if (t.id === "s-iva") SIM.iva = t.checked;
      engancheD(); repintar();
    });
    form.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b || b.closest("#eligeSim")) return;
      if (b.id === "s-elige") { const c = $("#eligeSim"); c.hidden = !c.hidden; if (!c.hidden) eligeCarro(c, { titulo: "Elegir un carro", sirve: v => !enPausa(v) && num(v.precio_lista_mxn) != null, listo: id => { SIM.vid = id; SIM.precio = num(porId(id).precio_lista_mxn); guardarSim(); if (location.hash !== "#/simulador/mensualidad/" + id) location.hash = "#/simulador/mensualidad/" + id; else pantallaSimulador(modo); } }); return; }
      if (b.dataset.tasa) { SIM.tasa = Number(b.dataset.tasa); sincronizar("tasa"); }
      if (b.dataset.plazo) { SIM.plazo = Number(b.dataset.plazo); form.querySelectorAll("[data-plazo]").forEach(x => x.setAttribute("aria-pressed", x === b)); }
      if (b.dataset.enganche) { SIM.engancheP = Number(b.dataset.enganche); sincronizar("engancheP"); engancheD(); }
      repintar();
    });
    $("#simRes").addEventListener("change", e => { const k = e.target.dataset?.tener; if (!k) return; if (k === "estado") { SIM.estado = e.target.value; const m = REFRENDO[SIM.estado][1]; SIM.refrendo = m ?? 0; repintar(); $("#t-estado")?.focus({ preventScroll: true }); return; }
      SIM[k] = Math.min(leerPesos(e.target.value), TENER.find(x => x[0] === k)[3]); if (k === "servicio") SIM.servDe = ""; if (k === "refrendo") SIM.estado = Object.keys(REFRENDO).find(x => REFRENDO[x][1] === SIM.refrendo) || "otro"; repintar(); const c = $("#s-" + k); if (c) sincronizar(k); });
    // Botones de las sugerencias ("Aplicar"): cambian un valor y redibujan todo.
    $("#simRes").addEventListener("click", e => {
      const b = e.target.closest("[data-aplica]"); if (!b) return;
      const [k, v] = b.dataset.aplica.split(":"); SIM[k] = Number(v); if (k === "precio") SIM.vid = "";
      guardarSim(); pantallaSimulador(modo);
    });
    repintar();
  }

  // Lo que cuesta tener el carro al mes, no solo pagarlo. Cada número se puede cambiar.
  const TENER = [["km", "Km a la semana", "", 3000], ["seguro", "Seguro al año", "$", 200000], ["refrendo", "Tenencia y refrendo al año", "$", 200000], ["servicio", "Servicios al año", "$", 200000]];
  function costoTener(r) {
    const v = SIM.vid && porId(SIM.vid), dos = v && esConectable(v) ? costosConectable(v) : null, ck = v && (dos ? dos.sin ?? dos.cargado : costoKm(v)), gas = ck ? ck * SIM.km * 52 / 12 : null, alMes = c => (c == null ? "N/D" : redondo(c * SIM.km * 52 / 12)), luz = v && familiaCombustible(v) === "Eléctrico";
    const al = n => n / 12, total = r.pago + (gas || 0) + al(SIM.seguro + SIM.refrendo + SIM.servicio);
    const falta = [!gas && (luz ? "luz" : "gasolina"), !SIM.seguro && "seguro", !SIM.refrendo && "refrendo", !SIM.servicio && "servicios"].filter(Boolean), sin = falta.length ? " sin " + (falta.length > 1 ? falta.slice(0, -1).join(", ") + " ni " : "") + falta.at(-1) : " al mes";
    const campoT = ([k, t, pre]) => `<div class="campo"><label for="t-${k}">${t}</label><div class="entrada-num">${pre ? `<span>${pre}</span>` : ""}<input id="t-${k}" data-tener="${k}" type="text" inputmode="numeric" autocomplete="off" value="${SIM[k] ? conComas(SIM[k]) : ""}" placeholder="0">${pre ? "" : "<span>km</span>"}</div></div>`;
    return `<section class="seccion tener"><h2>Lo que cuesta tenerlo al mes</h2>
      <dl class="datos tarjeta relleno"><div><dt>Mensualidad</dt><dd>${redondo(r.pago)}</dd></div>
        ${dos ? `<div><dt>Luz, si lo cargas diario</dt><dd>${alMes(dos.cargado)}</dd></div><div><dt>Gasolina, si nunca lo cargas</dt><dd>${alMes(dos.sin)}</dd></div>` : `<div><dt>${luz ? "Luz para cargarlo" : v && familiaCombustible(v) === "Diésel" ? "Diésel" : "Gasolina"}</dt><dd>${gas ? redondo(gas) : "N/D"}</dd></div>`}
        <div><dt>Seguro</dt><dd>${SIM.seguro ? redondo(al(SIM.seguro)) : COTIZA}</dd></div><div><dt>Tenencia y refrendo</dt><dd>${SIM.refrendo ? redondo(al(SIM.refrendo)) : "Pon el de tu estado"}</dd></div>
        <div><dt>Servicios</dt><dd>${SIM.servicio ? redondo(al(SIM.servicio)) : "Pídelo en la agencia"}</dd></div><div class="total"><dt>Total${sin}</dt><dd>${redondo(total)}</dd></div></dl>
      <div class="campo"><label for="t-estado">¿Dónde lo vas a emplacar?</label><select id="t-estado" data-tener="estado">${Object.entries(REFRENDO).map(([k, [t]]) => `<option value="${k}" ${SIM.estado === k ? "selected" : ""}>${t}</option>`).join("")}</select></div>
      <div class="tener-campos">${TENER.map(campoT).join("")}</div>
      <p class="nota">${dos && gas ? `El total usa ${dos.sin != null ? "lo que gastas si nunca lo cargas" : "lo que gastas si lo cargas diario"}. ` : ""}${gas ? `Energía: ${esc(ENERGIA.nota)}.` : v ? "La marca no publica el consumo de este carro, así que falta la gasolina." : "Elige un carro para calcular la gasolina."} Refrendo: ${REFRENDO[SIM.estado][2]}.${SIM.estado === "bc" && SIM.precio > 685000 ? " Baja California cobra tenencia aparte a los carros de más de $685,000, y este la paga: pregunta cuánto sería." : ""} ${SIM.servDe === "marca" ? `Servicios: lo que ${esc(v?.marca || "la marca")} publica para el primer año; cámbialo si manejas más de lo normal.` : "Servicios: la marca no publica cuánto cuestan en este carro."}</p></section>`;
  }
  function resultadosSim(modo) {
    const r = calcularSim(modo);
    const partes = [["Enganche", r.enganche, "c1"], ["Capital financiado", r.prestamo, "c2"], ["Intereses", r.intereses, "c3"], ["IVA de intereses", r.ivaInt, "c4"], [r.seguro ? (r.comision ? "Comisión y seguro" : "Seguro") : "Comisión", r.comision + r.seguro, "c5"]].filter(p => p[1] > 0.5);
    let grados = 0;
    const pastel = partes.map(([, n, c]) => { const a = grados; grados += n / r.total * 360; return `var(--${c}) ${a}deg ${grados}deg`; }).join(", ");
    const anios = [];
    for (let i = 0; i < r.filas.length; i += 12) {
      const f = r.filas.slice(i, i + 12);
      anios.push({ n: i / 12 + 1, capital: f.reduce((a, x) => a + x.capital, 0), costo: f.reduce((a, x) => a + x.interes + x.iva, 0), saldo: f.at(-1).saldo });
    }
    const maxAnio = Math.max(1, ...anios.map(a => a.capital + a.costo));
    let cabeza, sugerencias = "", columna, filaPlazo;
    if (modo === "capacidad") {
      const alcanza = VENTA.filter(v => num(v.precio_lista_mxn) != null && num(v.precio_lista_mxn) <= r.precio).length;
      cabeza = `<div class="sim-hero"><span>Precio máximo del carro</span><b class="precio">${redondo(r.precio)}</b>
        <span>Enganche de ${redondo(r.enganche)} y ${SIM.plazo} mensualidades de ${redondo(r.pago)}, sin seguro${SIM.comision ? "" : " ni comisión"}</span></div>
        <p class="nota">${alcanza ? `<b>${alcanza}</b> ${alcanza === 1 ? "versión de la guía cuesta" : "versiones de la guía cuestan"} eso o menos.` : "Ninguna versión de la guía cuesta tan poco todavía."}</p>
        <div class="fila-botones"><button type="button" class="boton principal" data-accion="sim-presupuesto" data-monto="${Math.floor(r.precio / 1000) * 1000}">Usar como mi presupuesto</button>
        <a class="boton" href="#/simulador/mensualidad">Probar con un carro</a></div>`;
      columna = "Precio máximo";
      filaPlazo = p => { const x = calcularSim(modo, { plazo: p }); return [redondo(x.precio), redondo(x.intereses + x.ivaInt), ""]; };
    } else {
      const dif = r.pago - SIM.objetivo, pasa = dif > 0.5;
      cabeza = `<div class="sim-hero ${pasa ? "pasa" : "entra"}"><span>Mensualidad estimada, sin seguro${SIM.comision ? "" : " ni comisión"}</span><b class="precio">${redondo(r.pago)}</b>
        <span>Con ${TASAS.baja}% serían ${redondo(calcularSim(modo, { tasa: TASAS.baja }).pago)} y con ${TASAS.media}%, ${redondo(calcularSim(modo, { tasa: TASAS.media }).pago)}</span>
        <span>${SIM.objetivo > 0 ? (pasa ? `Se pasa ${redondo(dif)} al mes de tu meta de ${redondo(SIM.objetivo)}` : `Entra en tu meta: te sobran ${redondo(-dif)} al mes`) : "Pon tu mensualidad meta para compararla"}</span></div>`;
      const ideas = [];
      if (pasa && SIM.objetivo > 0) {
        const cabe = prestamoMaximo(SIM.objetivo, SIM.tasa, SIM.plazo, SIM.iva);
        const engP = Math.ceil((SIM.precio - cabe) / SIM.precio * 1000) / 10;
        if (engP <= 90) ideas.push(["Dar más enganche", `Con ${engP}% (${redondo(SIM.precio * engP / 100)}) llegas a tu meta.`, `engancheP:${engP}`]);
        const plazo = PLAZOS.find(p => p > SIM.plazo && mensualidad(r.prestamo, SIM.tasa, p, SIM.iva) <= SIM.objetivo + 0.5);
        if (plazo) { const x = calcularSim(modo, { plazo }); ideas.push(["Alargar el plazo", `A ${plazo} meses entras, pero pagas ${redondo(x.intereses + x.ivaInt - r.intereses - r.ivaInt)} más de intereses.`, `plazo:${plazo}`]); }
        if (mensualidad(r.prestamo, 0, SIM.plazo, false) <= SIM.objetivo) {
          let lo = 0, hi = SIM.tasa;
          for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (mensualidad(r.prestamo, m, SIM.plazo, SIM.iva) > SIM.objetivo) hi = m; else lo = m; }
          const t = Math.floor(lo * 10) / 10;
          ideas.push(["Conseguir mejor tasa", `Con ${t}% anual entras en tu meta. Compara bancos y financieras.`, `tasa:${t}`]);
        }
        const precio = Math.floor((cabe / (1 - SIM.engancheP / 100)) / 1000) * 1000;
        ideas.push(["Buscar un carro más barato", `Con este enganche, tasa y plazo, te alcanza un carro de hasta ${redondo(precio)}.`, `precio:${precio}`]);
      } else if (r.prestamo > 0) {
        const corto = [...PLAZOS].reverse().find(p => p < SIM.plazo && mensualidad(r.prestamo, SIM.tasa, p, SIM.iva) <= SIM.objetivo + 0.5);
        if (corto) { const x = calcularSim(modo, { plazo: corto }); ideas.push(["Pagar en menos tiempo", `A ${corto} meses todavía entras y ahorras ${redondo(r.intereses + r.ivaInt - x.intereses - x.ivaInt)} de intereses.`, `plazo:${corto}`]); }
      }
      if (ideas.length) sugerencias = `<section class="seccion"><h2>${pasa ? "Qué cambiar para llegar a tu meta" : "Para ahorrar"}</h2><div class="ideas">${ideas.map(([t, d, a]) => `<div class="tarjeta relleno"><h3>${t}</h3><p>${d}</p><button type="button" class="boton chico" data-aplica="${a}">Aplicar</button></div>`).join("")}</div></section>`;
      columna = "Mensualidad";
      filaPlazo = p => { const x = calcularSim(modo, { plazo: p }); return [redondo(x.pago), redondo(x.intereses + x.ivaInt), SIM.objetivo > 0 ? (x.pago <= SIM.objetivo + 0.5 ? "Entra" : "Se pasa") : ""]; };
    }
    const conEstado = modo === "mensualidad" && SIM.objetivo > 0;
    return `${cabeza}
      <dl class="datos tarjeta relleno resumen-sim">
        ${partes.map(([t, n]) => `<div><dt>${t}</dt><dd>${redondo(n)}</dd></div>`).join("")}
        <div class="total"><dt>Total que pagas</dt><dd>${redondo(r.total)}</dd></div>
      </dl>
      ${modo === "mensualidad" ? costoTener(r) : ""}
      ${sugerencias}
      <section class="seccion"><h2>A dónde se va tu dinero</h2>
        <div class="grafica-pastel"><div class="pastel" style="background: conic-gradient(${pastel || "var(--linea) 0deg 360deg"})" role="img" aria-label="Reparto del costo total"></div>
        <ul class="leyenda">${partes.map(([t, n, c]) => `<li><i style="background: var(--${c})"></i>${t}<b>${Math.round(n / r.total * 100)}%</b></li>`).join("")}</ul></div>
      </section>
      ${anios.length ? `<details class="seccion plegable" data-plegable="anios" ${abierto("anios") ? "open" : ""}><summary><h2>Año por año</h2>${ICONOS.abajo}</summary>
        <p class="nota"><i class="punto" style="background: var(--c2)"></i>Capital <i class="punto" style="background: var(--c3)"></i>Intereses e IVA</p>
        <div class="anios">${anios.map(a => `<div class="anio"><span>Año ${a.n}</span>
          <div class="barra-anio"><i style="width:${a.capital / maxAnio * 100}%; background: var(--c2)"></i><i style="width:${a.costo / maxAnio * 100}%; background: var(--c3)"></i></div>
          <small>${redondo(a.capital)} + ${redondo(a.costo)} · debes ${redondo(a.saldo)}</small></div>`).join("")}</div></details>` : ""}
      <details class="seccion plegable" data-plegable="plazos" ${abierto("plazos") ? "open" : ""}><summary><h2>Con otros plazos</h2>${ICONOS.abajo}</summary>
        <table class="tabla-plazos"><thead><tr><th>Plazo</th><th>${columna}</th><th>Intereses e IVA</th>${conEstado ? "<th></th>" : ""}</tr></thead>
        <tbody>${PLAZOS.map(p => { const [a, b, c] = filaPlazo(p); return `<tr ${p === SIM.plazo ? 'class="actual"' : ""}><td>${p} meses</td><td>${a}</td><td>${b}</td>${conEstado ? `<td>${c}</td>` : ""}</tr>`; }).join("")}</tbody></table>
      </details>
      <p class="nota">Cálculo aproximado con mensualidad fija. ${SIM.seguro ? "" : "No incluye el seguro. "}El banco o la agencia te da la tasa, el CAT, las comisiones y el seguro reales.</p>`;
  }

  // ---------- Buscador de carro: marca, modelo y versión ----------
  // Lo usan el comparador y el simulador en lugar de una lista con todas las versiones.
  function eligeCarro(caja, { titulo, sirve = () => true, listo, enfoca = true }) {
    const marcas = [...new Set(VENTA.map(v => v.marca))].sort(); let fam = null;
    caja.classList.add("elige-carro");
    caja.innerHTML = `<label class="buscador"><span class="sr-only">${esc(titulo)}</span>${ICONOS.buscar}<input type="search" placeholder="Busca marca, modelo o versión" autocomplete="off"></label><div class="ec-res" aria-live="polite"></div>`;
    const inp = caja.querySelector("input"), res = caja.querySelector(".ec-res");
    const precio = v => (num(v.precio_lista_mxn) != null ? pesos(num(v.precio_lista_mxn)) : "Precio N/D");
    const pinta = () => {
      const q = inp.value.trim();
      if (fam) {
        const vs = fam.g.filter(sirve), varios = new Set(vs.map(v => v.anio_modelo)).size > 1;
        res.innerHTML = `<p class="ec-tit"><button type="button" class="enlace" data-volver>Otro modelo</button><b>${esc(marcaModelo(fam.g[0]))}</b> elige la versión</p><ul class="ec-lista">${vs.map(v => `<li><button type="button" data-id="${esc(v.id)}"><b>${esc(versionCorta(v) || v.modelo)}${varios ? " " + esc(v.anio_modelo) : ""}</b><small>${precio(v)}${enPausa(v) ? " · en pausa" : ""}</small></button></li>`).join("")}</ul>`; return; }
      if (!q) { res.innerHTML = `<div class="ec-marcas">${marcas.map(m => `<button type="button" class="opcion pequena" data-marca="${esc(m)}">${esc(m)}</button>`).join("")}</div>`; return; }
      const falta = marcaQueFalta(leerBusqueda(q).resto);
      const l = falta ? [] : FAMILIAS.map(f => ({ f, p: Math.max(0, ...f.g.filter(sirve).map(v => puntajeBusqueda(v, q))), $: Math.min(Infinity, ...f.g.filter(v => sirve(v) && puntajeBusqueda(v, q) > 0).map(v => num(v.precio_lista_mxn) ?? Infinity)) })).filter(x => x.p).sort((a, b) => (leerBusqueda(q).orden ? a.$ - b.$ || 0 : b.p - a.p)).slice(0, marcas.includes(q) ? 60 : 10);
      res.innerHTML = l.length ? `<ul class="ec-lista">${l.map(({ f }) => `<li><button type="button" data-fam="${esc(f.mid)}"><b>${esc(marcaModelo(f.g[0]))}</b><small>${f.g.filter(sirve).length} ${f.g.filter(sirve).length === 1 ? "versión" : "versiones"}</small></button></li>`).join("")}</ul>` : `<p class="nota">${falta ? `Todavía no tenemos ${esc(falta)}.` : `No encontramos «${esc(q)}».`}</p>`;
    };
    inp.addEventListener("input", () => { fam = null; pinta(); });
    inp.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); res.querySelector(".ec-lista button")?.click(); } });
    res.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.marca) { inp.value = b.dataset.marca; pinta(); }
      else if ("volver" in b.dataset) { fam = null; pinta(); inp.focus(); return; }
      else if (b.dataset.fam) { fam = FAM_DE.get(b.dataset.fam); const vs = fam.g.filter(sirve); if (vs.length === 1) return listo(vs[0].id); pinta(); }
      else if (b.dataset.id) return listo(b.dataset.id);
      res.querySelector(".ec-lista button")?.focus();
    });
    pinta(); if (enfoca) inp.focus();
  }

  // ---------- Comparador ----------
  // "igual" = el dato que debe coincidir para poder comparar (cómo midieron la cajuela, con qué norma la autonomía).
  function ganadores(fila, gana, igual) {
    if (!gana) return new Set();
    if (igual && (!igual.every(d => valor(d)) || new Set(igual.map(valor)).size > 1)) return new Set();
    const cv = fila.map((d, i) => ({ d, i })).filter(x => typeof valor(x.d) === "number");
    if (cv.length < 2 || new Set(cv.map(x => x.d.unidad || "")).size > 1) return new Set();
    const nums = cv.map(x => x.d.valor), mejor = gana === "menor" ? Math.min(...nums) : Math.max(...nums);
    if (nums.every(n => n === mejor)) return new Set();
    return new Set(cv.filter(x => x.d.valor === mejor).map(x => x.i));
  }
  // ---------- Comparar: quién gana ----------
  // Cada categoría compara solo con datos publicados. Si la diferencia es chica (menos de 5%), es empate;
  // si a algún carro le falta el dato, esa categoría no se decide.
  const piel = v => /piel/i.test(String(valor(v.vestiduras) ?? ""));
  const equipoDe = v => { const n = contar(v, ["carplay", "android_auto", "quemacocos"]); return n == null ? null : n + (piel(v) ? 1 : 0); };
  const CATS = [
    { id: "precio", nombre: "Precio", corto: "precio", leer: v => num(v.precio_lista_mxn), mejor: "menor", tol: 0.05, ver: n => pesos(n), frase: "quieres pagar menos", gana: "cuesta menos" },
    { id: "seguridad", nombre: "Seguridad", corto: "seguridad", leer: puntosSeguridad, mejor: "mayor", abs: 0.05, ver: (n, v) => textoSeguridad(v), frase: "la seguridad es lo primero para ti", gana: "más seguridad" },
    { id: "espacio", nombre: "Espacio", corto: "espacio", leer: v => (num(v.pasajeros) == null || num(v.cajuela_l) == null || valor(v.cajuela_metodo) === "Volumen máximo" ? null : num(v.pasajeros) * 100000 + num(v.cajuela_l)), mejor: "mayor", espacio: true,
      ver: (n, v) => `${num(v.pasajeros)} pasajeros · ${num(v.cajuela_l)} L de cajuela${valor(v.cajuela_metodo) ? ` (${minusc(valor(v.cajuela_metodo))})` : ""}`, frase: "ocupas más espacio", gana: "más espacio" },
    { id: "consumo", nombre: "Consumo", corto: "consumo", leer: v => costoKm(v), mejor: "menor", tol: 0.05, ver: (n, v) => verConsumo(v, n), frase: "quieres gastar menos en moverte", gana: "gasta menos" },
    { id: "desempeno", nombre: "Desempeño", corto: "potencia", leer: v => num(v.potencia_hp), mejor: "mayor", tol: 0.05, ver: n => n + " hp", frase: "quieres más potencia", gana: "más potencia" },
    { id: "equipo", nombre: "Equipo y comodidad", corto: "equipo", leer: equipoDe, mejor: "mayor", abs: 0.5,
      ver: (n, v) => [["carplay", "CarPlay"], ["android_auto", "Android Auto"], ["quemacocos", "quemacocos"]].filter(([c]) => tiene(v[c])).map(([, t]) => t).concat(piel(v) ? ["piel"] : []).join(", ") || "nada de esta lista",
      frase: "quieres más equipo y comodidades", gana: "más equipo" },
  ];
  // Desempeño: si todos publican el 0 a 100, decide ese; si no, la potencia.
  function decidir(cat, vs) {
    let c = cat;
    if (cat.id === "desempeno" && vs.every(v => num(v.aceleracion_0_100_s) != null))
      c = { ...cat, leer: v => num(v.aceleracion_0_100_s), mejor: "menor", ver: n => `${segundos(n)} s de 0 a 100` };
    // Entre eléctricos, un consumo medido con otra norma (o sin decir cuál) no se puede comparar.
    if (cat.id === "consumo") { const luz = vs.filter(v => familiaCombustible(v) === "Eléctrico"), nm = luz.map(v => valor(v.autonomia_norma));
      if (luz.length > 1 && (!nm.every(Boolean) || new Set(nm).size > 1)) return { cat, estado: "nd", motivo: "norma", textos: vs.map(v => (c.leer(v) == null ? "N/D" : c.ver(c.leer(v), v))), faltan: [] }; }
    // Con 3 filas en todos, la cajuela con los 7 en uso; si no, la de detrás de la 2ª fila. Nunca una contra la otra.
    let igualMedidas = mismaCajuela;
    if (cat.espacio) { const [f, m] = vs.every(v => cajuela3(v) != null) ? [cajuela3, () => TRES_FILAS] : vs.every(v => cajuela2(v) != null) ? [cajuela2, metodo2] : [];
      if (f) { igualMedidas = l => new Set(l.map(m)).size === 1; c = { ...cat, leer: v => (num(v.pasajeros) == null ? null : num(v.pasajeros) * 100000 + f(v)), ver: (n, v) => `${num(v.pasajeros)} pasajeros · ${f(v)} L de cajuela (${minusc(m(v))})` }; } }
    const vals = vs.map(v => c.leer(v));
    const textos = vs.map((v, i) => (vals[i] == null ? "N/D" : c.ver(vals[i], v)));
    if (vals.some(x => x == null)) return { cat, estado: "nd", textos, faltan: vs.filter((v, i) => vals[i] == null) };
    let cerca;
    if (c.espacio) {
      // Primero cuántos caben; con los mismos lugares, la cajuela (5% de margen).
      const pas = vals.map(x => Math.floor(x / 100000)), maxP = Math.max(...pas);
      const caj = vals.map(x => x % 100000), conMax = caj.filter((_, i) => pas[i] === maxP), mejorC = Math.max(...conMax);
      // Si empatan en lugares y sus cajuelas se midieron distinto, no hay ganador.
      const empatan = vs.filter((_, i) => pas[i] === maxP);
      if (empatan.length > 1 && !igualMedidas(empatan)) return { cat, estado: "nd", motivo: "cajuela", textos, faltan: [] };
      cerca = vals.map((_, i) => pas[i] === maxP && caj[i] >= mejorC * 0.95);
    } else {
      const mejor = c.mejor === "menor" ? Math.min(...vals) : Math.max(...vals);
      cerca = vals.map(x => (c.abs != null ? Math.abs(x - mejor) <= c.abs : Math.abs(x - mejor) <= Math.abs(mejor) * c.tol));
    }
    const gan = vs.filter((_, i) => cerca[i]);
    return gan.length === vs.length ? { cat, estado: "empate", textos } : { cat, estado: "gana", ganadores: gan, textos };
  }
  // Cuánto pesa cada categoría: con tus respuestas, lo que pediste; sin ellas, todo parejo y la seguridad un poco más.
  const CAT_DE = { precio: "precio", seguridad: "seguridad", espacio: "espacio", pasajeros: "espacio", pasajeros_justo: "espacio", extra: "espacio",
    consumo: "consumo", consumo_ciudad: "consumo", consumo_carretera: "consumo", potencia: "desempeno", aceleracion: "desempeno", peso_potencia: "desempeno", vmax: "desempeno", equipo: "equipo" };
  const respondio = () => !!(R.prioridad?.length || R.uso?.length);
  function pesosCats() {
    const w = { precio: 1, seguridad: 1.5, espacio: 1, consumo: 1, desempeno: 1, equipo: 1 };
    if (!respondio()) return w;
    for (const k in w) w[k] = 0.25;
    for (const [c, n] of Object.entries(pesosCriterios(R))) if (CAT_DE[c]) w[CAT_DE[c]] += n;
    return w;
  }
  const lista = xs => (xs.length < 2 ? xs.join("") : xs.slice(0, -1).join(", ") + " y " + xs.at(-1));
  // Nombre corto: «Kia K4», o la versión completa si comparas dos del mismo modelo.
  const corto = (v, vs) => (vs.some(o => o !== v && o.marca === v.marca && o.modelo === v.modelo) ? nombreVersion(v) : marcaModelo(v));
  const EXTRAS = [["frenado_emergencia", "frenado de emergencia"], ["punto_ciego", "alerta de punto ciego"], ["crucero_adaptativo", "crucero adaptativo"], ["camara", "cámara de reversa"],
    ["carplay", "Apple CarPlay"], ["android_auto", "Android Auto"], ["quemacocos", "quemacocos"]];
  // Lo que trae uno y los otros no. Si al otro le falta el dato, no se cuenta como diferencia.
  function soloTrae(v, vs) {
    const otros = vs.filter(o => o !== v), si = [], dudas = [];
    for (const [c, t] of EXTRAS) {
      if (!tiene(v[c])) continue;
      if (otros.every(o => !esND(o[c]) && !tiene(o[c]))) si.push(t);
      else if (otros.some(o => esND(o[c])) && !otros.some(o => tiene(o[c]))) dudas.push(t);
    }
    if (piel(v) && otros.every(o => !esND(o.vestiduras) && !piel(o))) si.push("asientos de piel");
    const pv = num(v.pantalla_pulg), po = otros.map(o => num(o.pantalla_pulg));
    if (pv != null && po.every(p => p != null && pv - p >= 1)) si.push(`pantalla más grande (${pv}" contra ${lista(po.map(p => p + '"'))})`);
    return { si, dudas };
  }
  function analisis(vs) {
    const res = CATS.map(c => decidir(c, vs)), w = pesosCats();
    // Puntos por pares: cada carro contra cada uno de los otros, categoría por categoría.
    const puntos = vs.map(v => vs.filter(o => o !== v).reduce((s, o) => s + CATS.reduce((t, c) => { const r = decidir(c, [v, o]); return t + (r.estado === "gana" && r.ganadores[0] === v ? w[c.id] : 0); }, 0), 0));
    const total = CATS.reduce((s, c) => s + w[c.id], 0) * Math.max(1, vs.length - 1), decidido = res.reduce((s, r) => s + (r.estado === "nd" ? 0 : w[r.cat.id]), 0) * Math.max(1, vs.length - 1);
    return { res, w, puntos, total, decidido, equipo: vs.map(v => soloTrae(v, vs)) };
  }

  function bloqueVeredicto(vs, A) {
    const orden = vs.map((v, i) => ({ v, p: A.puntos[i] })).sort((a, b) => b.p - a.p);
    const [g, s] = orden, margen = (g.p - s.p) / A.total;
    const ganaEn = v => A.res.filter(r => r.estado === "gana" && r.ganadores.includes(v)).sort((a, b) => A.w[b.cat.id] - A.w[a.cat.id]);
    const para = respondio() ? "Para lo que pediste" : "En general";
    const avisos = respondio() ? vs.map(v => [v, cumple(v, R)]).filter(([, c]) => c.estado === "no").map(([v, c]) => `<p class="aviso">El ${esc(corto(v, vs))} no cumple con lo que pediste: ${esc(c.razones.join(" "))}</p>`).join("") : "";
    const ndT = A.res.filter(r => r.estado === "nd"), nd = ndT.filter(r => !r.motivo);
    const faltan = (ndT.some(r => r.motivo === "norma") ? `<p class="nota">En consumo no hay ganador: las marcas midieron sus eléctricos con normas distintas o no dicen con cuál.</p>` : "") + (ndT.some(r => r.motivo === "cajuela") ? `<p class="nota">En espacio no hay ganador: tienen los mismos lugares y sus cajuelas no se midieron igual, o la marca no dice cómo.</p>` : "") + (nd.length ? `<p class="nota">No se pudo decidir en ${esc(lista(nd.map(r => r.cat.corto)))}, porque la marca no publica ese dato de ${esc(lista([...new Set(nd.flatMap(r => r.faltan.map(v => corto(v, vs))))]))}. Pregúntalo en la agencia.</p>` : "");
    let titulo, texto;
    if (A.decidido < A.total * 0.4) { titulo = "No hay datos suficientes"; texto = "Las marcas no publican lo necesario para decir cuál conviene más."; }
    else if (margen < 0.1 || !ganaEn(g.v).length) { titulo = "Empate técnico"; texto = `Quedan muy parejos. ${vs.map(v => { const e = ganaEn(v); return e.length ? `El ${esc(corto(v, vs))} gana en ${esc(lista(e.map(r => r.cat.corto)))}.` : ""; }).join(" ")} Decide lo que más te importe, o la prueba de manejo.`; }
    else { titulo = `Gana el ${esc(corto(g.v, vs))}`; texto = `Sobre todo por ${esc(lista(ganaEn(g.v).slice(0, 3).map(r => r.cat.corto)))}.${vs.filter(v => v !== g.v).map(v => { const e = ganaEn(v); return e.length ? ` El ${esc(corto(v, vs))} gana en ${esc(lista(e.map(r => r.cat.corto)))}.` : ""; }).join("")}`; }
    return `<section class="tarjeta veredicto"><p class="sobretitulo">${para}</p><h2>${titulo}</h2><p>${texto}</p>
      ${respondio() ? "" : `<p class="nota"><a href="#/preguntas/1">Contesta las preguntas</a> y el veredicto toma en cuenta lo que tú necesitas.</p>`}${avisos}${faltan}</section>`;
  }
  function bloqueMarcador(vs, A) {
    return `<section class="seccion"><h2>Marcador por categoría</h2>
      <p class="nota">Con menos de 5% de diferencia cuenta como empate. ${respondio() ? "Las categorías que pediste pesan más en el veredicto." : ""}</p>
      <ol class="marcador">${A.res.map(r => `<li class="${r.estado}">
        <div class="m-cab"><b>${esc(r.cat.nombre)}</b><span>${r.estado === "gana" ? esc(lista(r.ganadores.map(v => corto(v, vs)))) : r.estado === "empate" ? "Empate" : r.motivo ? "No comparable" : "Sin datos"}</span></div>
        <ul>${vs.map((v, i) => `<li class="${r.estado === "gana" && r.ganadores.includes(v) ? "si" : ""}"><span>${esc(corto(v, vs))}</span><span>${esc(r.textos[i])}</span></li>`).join("")}</ul></li>`).join("")}</ol></section>`;
  }
  function bloqueEquipo(vs, A) {
    const filas = vs.map((v, i) => [v, A.equipo[i]]).filter(([, e]) => e.si.length || e.dudas.length);
    if (!filas.length) return `<section class="seccion"><h2>Lo que trae uno y el otro no</h2><p class="nota">En la lista de equipo de la guía traen lo mismo.</p></section>`;
    return `<section class="seccion"><h2>Lo que trae uno y el otro no</h2><div class="solo-trae">${filas.map(([v, e]) => `<div>
      <h3>Solo el ${esc(corto(v, vs))}</h3>${e.si.length ? `<ul class="lista-equipo">${e.si.map(t => `<li>${SI}${esc(t[0].toUpperCase() + t.slice(1))}</li>`).join("")}</ul>` : ""}
      ${e.dudas.length ? `<p class="nota">También trae ${esc(lista(e.dudas))}, pero la otra marca no dice si el suyo lo trae.</p>` : ""}</div>`).join("")}</div></section>`;
  }
  // Qué te dan por la diferencia de precio, contra el más barato.
  function bloquePrecio(vs, A) {
    const ps = vs.map(v => num(v.precio_lista_mxn));
    if (ps.some(p => p == null)) return "";
    const b = vs[ps.indexOf(Math.min(...ps))];
    const ventajas = (v, o) => {
      const out = [], d = (c, t, mejor = "mayor", f = x => x) => { const x = num(v[c]), y = num(o[c]); if (x == null || y == null) return; const dif = mejor === "mayor" ? x - y : y - x; if (dif > Math.abs(y) * 0.05) out.push(t(f(Math.abs(x - y)))); };
      d("potencia_hp", n => `${n} hp más`); if (kmlServible(v) && kmlServible(o)) d("rendimiento_combinado_kml", n => `${Math.round(n * 10) / 10} km/l mejor rendimiento`);
      if (mismaCajuela([v, o])) d("cajuela_l", n => `${n} L más de cajuela`); d("pasajeros", n => `${n} ${n === 1 ? "lugar" : "lugares"} más`);
      d("aceleracion_0_100_s", n => `${segundos(Math.round(n * 10) / 10)} s menos de 0 a 100`, "menor");
      const a = contar(v, AYUDAS), ao = contar(o, AYUDAS); if (a != null && ao != null && a > ao) out.push(`${a - ao} ${a - ao === 1 ? "ayuda" : "ayudas"} de manejo más`);
      const sx = estrellasNcap(v), so = estrellasNcap(o); if (sx != null && so != null && sx > so) out.push(`${sx - so} ${sx - so === 1 ? "estrella" : "estrellas"} más en Latin NCAP`);
      const eq = soloTrae(v, [v, o]).si.filter(t => !/^pantalla/.test(t)); if (eq.length) out.push(lista(eq));
      return out;
    };
    const partes = vs.filter(v => v !== b).map(v => {
      const dif = num(v.precio_lista_mxn) - num(b.precio_lista_mxn), pct = Math.round(dif / num(b.precio_lista_mxn) * 100);
      if (dif < num(b.precio_lista_mxn) * 0.01) return `<p>El ${esc(corto(v, vs))} y el ${esc(corto(b, vs))} cuestan casi lo mismo.</p>`;
      const mas = ventajas(v, b), menos = ventajas(b, v);
      return `<div class="dif-precio"><p class="dif-cifra"><b>${pesos(dif)}</b> más cuesta el ${esc(corto(v, vs))} que el ${esc(corto(b, vs))} (${pct}%).</p>
        <p>${mas.length ? `A cambio te da: ${esc(lista(mas))}.` : "Con los datos publicados no te da nada medible a cambio: la diferencia puede estar en diseño, materiales o marca."}</p>
        ${menos.length ? `<p class="nota">Y el ${esc(corto(b, vs))}, aunque es más barato, tiene: ${esc(lista(menos))}.</p>` : ""}</div>`;
    }).join("");
    return `<section class="seccion"><h2>Qué te dan por la diferencia de precio</h2>${partes}</section>`;
  }
  // «Elige el K4 si quieres gastar menos gasolina; elige el Civic si quieres más potencia.»
  function bloqueElige(vs, A) {
    const motivosDe = (v, cats, eq) => {
      const m = cats.filter(r => r.cat.id !== "equipo").map(r => r.cat.frase);
      if (cats.some(r => r.cat.id === "equipo")) m.push(eq.length ? `quieres más equipo, como ${lista(eq)}` : "quieres más equipo y comodidades");
      else if (eq.length) m.push(`quieres ${lista(eq)}`);
      return m;
    };
    const datos = vs.map((v, i) => {
      const cats = A.res.filter(r => r.estado === "gana" && r.ganadores.includes(v)).sort((a, b) => A.w[b.cat.id] - A.w[a.cat.id]);
      const eq = A.equipo[i].si.filter(t => !/^pantalla/.test(t)).slice(0, 2);
      return { v, cats, motivos: motivosDe(v, cats, eq) };
    });
    const lineas = datos.map(d => {
      // Si otro carro gana en lo mismo, se dice en qué le gana a ese otro.
      const igual = datos.filter(o => o !== d && o.motivos.join() === d.motivos.join());
      const frente = igual.map(o => { const r = CATS.map(c => decidir(c, [d.v, o.v])).filter(r => r.estado === "gana" && r.ganadores[0] === d.v);
        return r.length ? ` Frente al ${esc(corto(o.v, vs))}, le gana en ${esc(lista(r.map(x => x.cat.corto)))}.` : ""; }).join("");
      if (!d.motivos.length) return `<li><b>El ${esc(corto(d.v, vs))}</b> no gana en nada medible con los datos publicados. Elígelo solo si te gusta más su diseño, cómo se siente al manejarlo o te dan mejor trato en la agencia.</li>`;
      return `<li>Elige el <b>${esc(corto(d.v, vs))}</b> si ${esc(lista(d.motivos.slice(0, 3)))}.${frente}</li>`;
    });
    return `<section class="seccion"><h2>¿Cuál elegir?</h2><ul class="elige">${lineas.join("")}</ul>
      <p class="nota">Esto sale solo de los datos que publican las marcas y sus distribuidores. Lo que no se mide en una ficha, como el confort de la suspensión o cómo se siente el manejo, lo sabes en la prueba de manejo.</p></section>`;
  }
  function pantallaComparar() {
    pintarBarra();
    const vs = SEL.map(porId);
    // La tabla ocupa la ficha completa de cada carro: se baja la que falte y se vuelve a pintar.
    const mids = [...new Set(vs.map(v => v.modelo_id))];
    const listas = mids.map(fichaLista);
    let completas = null, errorTabla = "";
    const fuentes = {};
    if (vs.length >= 2 && listas.every(Boolean)) {
      completas = vs.map(v => fichaLista(v.modelo_id).versiones.find(x => x.id === v.id) || v);
      listas.forEach(f => Object.assign(fuentes, f.fuentes));
    } else if (vs.length >= 2) {
      Promise.all(mids.map(cargarFicha)).then(() => { if (location.hash.startsWith("#/comparar")) pantallaComparar(); },
        e => { const t = $("#tablaComparar"); if (t) t.innerHTML = `<p class="aviso error">${esc(e.message)}. Revisa tu conexión.</p><button type="button" class="boton" data-accion="reintentar">Intentar de nuevo</button>`; });
    }
    const refs = crearReferencias({ fuentes }, { discreto: true });
    // Tres lugares: los carros elegidos y, en los vacíos, una tarjeta «Agregar carro» que abre la lista de carros.
    const lugar = i => {
      const v = vs[i];
      if (v) return `<div class="lugar-comparar lleno"><span class="mini">${miniatura(v)}</span>
        <a href="#/ficha/${esc(v.modelo_id)}/${esc(v.id)}">${esc(nombreVersion(v))}</a><small>${num(v.precio_lista_mxn) ? pesos(num(v.precio_lista_mxn)) : "Precio N/D"}${enPausa(v) ? " · en pausa" : ""}</small>
        <button type="button" class="quitar" data-accion="quitar-comparar" data-id="${esc(v.id)}" aria-label="Quitar ${esc(nombreVersion(v))}">×</button></div>`;
      return `<button type="button" class="lugar-comparar vacio" data-lugar="${i}" aria-label="Agregar carro ${i + 1}"><span class="mas" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 4v16M4 12h16" fill="none" stroke="currentColor" stroke-width="1.4"/></svg></span><b>Agregar carro</b></button>`;
    };
    const soloDif = leer("comparar-diferencias", false);
    const A = completas ? analisis(completas) : null;
    const tabla = vs.length < 2 ? "" : !completas ? `<div id="tablaComparar"><div class="sk" style="height:420px"></div></div>` : `<div class="tarjeta desliza"><table class="tabla n${vs.length}">
      <thead><tr><th scope="col"><span class="sr-only">Dato</span></th>${completas.map(v => `<th scope="col"><a href="#/ficha/${esc(v.modelo_id)}/${esc(v.id)}">${esc(nombreVersion(v))}</a>${enPausa(v) ? ' <span class="etiqueta-pausa">Pausa</span>' : ""}</th>`).join("")}</tr></thead>
      <tbody>${seccionesDe(completas).map(([nombre, filas]) => { const vis = filas.filter(([, campo, op]) => !soloDif || new Set(completas.map(v => mostrarDato(datoFila(v, campo), op))).size > 1);
        return !vis.length ? "" : `<tr class="seccion-fila"><th colspan="${vs.length + 1}" scope="colgroup">${esc(nombre)}</th></tr>` + vis.map(([t, campo, op, gana, igual]) => {
        const f = completas.map(v => datoFila(v, campo)); const g = campo.startsWith("rendimiento_") && !completas.every(kmlServible) ? new Set() : ganadores(f, gana, igual && completas.map(v => v[igual]));
        return `<tr><th scope="row">${esc(t)}</th>${f.map((d, i) => `<td class="${g.has(i) ? "mejor" : ""}">${mostrarDato(d, op)}${refs.marca(d)}${g.has(i) ? '<span class="sr-only"> (el mejor)</span>' : ""}${campo === "latin_ncap" && ncapParecido(completas[i]) ? `<small class="dato-parecido">${esc(ncapParecido(completas[i]))}${refs.marca(completas[i].latin_ncap_parecido)}</small>` : ""}</td>`).join("")}</tr>`;
      }).join(""); }).join("")}</tbody></table></div>`;
    app.innerHTML = `<div class="contenedor pantalla comparar-pantalla">
      <div class="encabezado"><h1>Comparar</h1><p>Hasta 3 versiones lado a lado. Lo mejor de cada fila se marca con un punto negro.</p></div>
      <div class="lugares-comparar">${[0, 1, 2].map(lugar).join("")}</div>
      <div id="eligeComparar" class="tarjeta relleno" hidden></div>
      ${vs.length < 2 ? `<p class="nota centrada">${vs.length ? "Agrega otro carro para ver la comparación." : "Toca «Agregar carro», o el botón de comparar en tu top o en una ficha."}</p>${vs.length ? "" : ejemplosComparar()}` : ""}
      ${vs.some(enPausa) ? '<p class="aviso">Ojo: una de las versiones ya no se vende en agencia.</p>' : ""}
      ${A ? bloqueVeredicto(completas, A) + bloqueMarcador(completas, A) + bloqueEquipo(completas, A) + bloquePrecio(completas, A) : ""}
      ${completas ? `<section class="seccion"><div class="tabla-cab"><h2>Ficha lado a lado</h2><label class="interruptor"><input type="checkbox" id="soloDif" ${soloDif ? "checked" : ""}><span>Solo diferencias</span></label></div>${tabla}</section>` : tabla}
      ${A ? bloqueElige(completas, A) : ""}
      ${vs.length ? '<button type="button" class="boton texto" data-accion="limpiar">Quitar todos</button>' : ""}
      ${completas ? `<section class="seccion"><h2>De dónde salen los datos</h2>${refs.lista()}</section>` : ""}
    </div>`;
    app.querySelectorAll("[data-par]").forEach(b => b.addEventListener("click", () => { SEL = b.dataset.par.split(","); guardar("comparar", SEL); pintarMenu(); pantallaComparar(); scrollTo(0, 0); }));
    $("#soloDif")?.addEventListener("change", e => { guardar("comparar-diferencias", e.target.checked); const y = scrollY; pantallaComparar(); scrollTo(0, y); });
    app.querySelector(".lugares-comparar").addEventListener("click", e => {
      if (!e.target.closest("[data-lugar]")) return;
      const caja = $("#eligeComparar"); caja.hidden = false;
      eligeCarro(caja, { titulo: "Agregar un carro", sirve: v => !SEL.includes(v.id), listo: id => { if (SEL.length < MAX_COMPARAR) SEL = [...SEL, id]; guardar("comparar", SEL); pintarMenu(); pantallaComparar(); } });
    });
  }

  // Por dónde empezar: el más barato de cada tipo, sacado de la misma guía.
  const baratoDe = t => VENTA.filter(v => valor(v.carroceria) === t && num(v.precio_lista_mxn) != null).sort((a, b) => num(a.precio_lista_mxn) - num(b.precio_lista_mxn))[0];
  const paraEmpezar = () => `<section class="seccion empieza"><h2>Los más baratos de cada tipo</h2><ul>${[["Sedán", "El sedán más barato"], ["SUV", "La SUV más barata"], ["Pickup", "La pickup más barata"]].map(([t, x]) => [baratoDe(t), x]).filter(([v]) => v).map(([v, x]) =>
    `<li><a href="#/ficha/${esc(v.modelo_id)}/${esc(v.id)}"><span class="mini">${miniatura(v)}</span><small>${x}</small><b>${esc(nombreVersion(v))}</b><span>${pesos(num(v.precio_lista_mxn))}</span></a></li>`).join("")}</ul></section>`;
  // Pares de ejemplo: mismo tipo, distinta marca y el precio más parecido, entre los que ya tienen su carro recortado.
  const paresDeEjemplo = () => ["SUV", "Sedán", "Pickup"].map(t => {
    const l = FAMILIAS.map(f => f.g.filter(v => !enPausa(v) && num(v.precio_lista_mxn) != null).sort((a, b) => num(a.precio_lista_mxn) - num(b.precio_lista_mxn))[0]).filter(v => v && valor(v.carroceria) === t && recorteDe(v)).sort((a, b) => num(a.precio_lista_mxn) - num(b.precio_lista_mxn));
    let par = null, menor = Infinity; for (let i = 1; i < l.length; i++) { const d = num(l[i].precio_lista_mxn) / num(l[i - 1].precio_lista_mxn); if (l[i].marca !== l[i - 1].marca && d < menor) { menor = d; par = [l[i - 1], l[i]]; } } return par; }).filter(Boolean);
  const ejemplosComparar = () => `<section class="seccion empieza pares"><h2>O empieza con uno de estos</h2><p class="nota">Mismo tipo y precio muy parecido.</p><ul>${paresDeEjemplo().map(par =>
    `<li><button type="button" data-par="${esc(par.map(v => v.id).join(","))}"><span class="par">${par.map(v => `<span class="mini">${miniatura(v)}</span>`).join("")}</span><b>${par.map(v => esc(v.modelo.startsWith(v.marca) ? v.modelo : `${v.marca} ${v.modelo}`)).join("<i>contra</i>")}</b><span>${par.map(v => pesos(num(v.precio_lista_mxn))).join(" y ")}</span></button></li>`).join("")}</ul></section>`;

  // ---------- Guardados ----------
  function pantallaGuardados() {
    pintarBarra();
    const vs = FAV.map(porId).filter(Boolean); // si un carro ya no existe en la guía, no rompe la pantalla
    app.innerHTML = `<div class="contenedor pantalla">
      <div class="encabezado"><h1>Guardados</h1>${vs.length ? "<p>Los carros que marcaste con el corazón. Se guardan en este celular.</p>" : ""}</div>
      ${vs.length ? `<div class="tarjeta grupo-marca lista-guardados">${vs.map((v, i) => `<div class="guardado" data-id="${esc(v.id)}" style="view-transition-name: g-${esc(v.id)}"><span class="guardado-fondo" aria-hidden="true">${ICONOS.basura}Quitar</span>
        <a class="modelo-fila" href="#/ficha/${esc(v.modelo_id)}/${esc(v.id)}"><span class="mini">${miniatura(v)}</span>
        <span><b>${esc(nombreVersion(v))}</b><span>${num(v.precio_lista_mxn) ? pesos(v.precio_lista_mxn.valor) : "Precio N/D"}${enPausa(v) ? " · en pausa" : ""}</span></span>${ICONOS.sig}</a>
        <button type="button" class="quitar-guardado" data-accion="quitar-guardado" data-id="${esc(v.id)}" aria-label="Quitar ${esc(nombreVersion(v))} de guardados">×</button></div>`).join("")}</div>
        <p class="nota guardados-pista">En el celular también puedes deslizar un carro hacia la izquierda para quitarlo.</p>
        <div class="fila-botones">${vs.length >= 2 ? '<button type="button" class="boton principal" data-accion="comparar-guardados">Comparar los primeros 3</button>' : ""}<button type="button" class="boton mantener" data-accion="vaciar-guardados" data-mantener="Mantén presionado para quitar todos"><span class="mantener-relleno" aria-hidden="true"></span><span>Quitar todos</span></button></div>` : `<div class="vacio-estado"><span class="ico">${ICONOS.guardar}</span><h2>Aún no guardas ningún carro</h2><p>Toca el corazón en tu top o en la ficha de un carro y aquí lo vas a encontrar.</p>
        <div class="fila-botones"><a class="boton principal" href="#/top">Ir a mi top</a><a class="boton" href="#/catalogo">Ver catálogo</a></div></div>${paraEmpezar()}`}
    </div>`;
  }

  // 11 · Cambios de lista (quitar uno, quedar vacío) con transición: lo que queda se acomoda y el mensaje de vacío aparece suave.
  const conTransicion = pinta => {
    const ponVacio = () => app.querySelectorAll(".vacio-estado, .lugar-comparar.vacio").forEach(el => el.classList.add("vacio-entra"));
    if (document.startViewTransition && !sinMov()) document.startViewTransition(() => { pinta(); ponVacio(); });
    else { pinta(); if (!sinMov()) ponVacio(); }
  };
  function quitarGuardado(id) {
    const antes = FAV; FAV = FAV.filter(x => x !== id); guardar("guardados", FAV); pintarMenu(); conTransicion(pantallaGuardados);
    toast("Quitado de guardados.", () => { FAV = antes; guardar("guardados", FAV); pintarMenu(); conTransicion(pantallaGuardados); });
  }
  // 09 · Al guardar, unas chispas rojas salen del corazón (una vez).
  function chispas(boton) {
    if (sinMov()) return;
    const r = boton.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    for (let i = 0; i < 9; i++) {
      const c = document.createElement("i"); c.className = "chispa"; c.setAttribute("aria-hidden", "true");
      c.style.cssText = `left:${x}px;top:${y}px`; document.body.append(c);
      const ang = (i / 9) * Math.PI * 2 + Math.random() * .5, dist = 22 + Math.random() * 16;
      c.animate([{ transform: "translate(-50%,-50%) scale(1)", opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(ang) * dist}px), calc(-50% + ${Math.sin(ang) * dist}px)) scale(.2)`, opacity: 0 }],
        { duration: 520 + Math.random() * 160, easing: "cubic-bezier(.16, 1, .3, 1)" }).finished.then(() => c.remove());
    }
    latido(boton, "golpe");
  }
  // 07 · Mantener presionado: el botón se llena en 0.9 s; si sueltas antes, no pasa nada.
  const MANT = { t: 0, b: null, fin: 0 };
  const soltar = () => { clearTimeout(MANT.t); MANT.b?.classList.remove("llenando"); MANT.b = null; };
  document.addEventListener("pointerdown", e => {
    const b = e.target.closest?.(".mantener"); if (!b || e.button > 0) return;
    soltar(); MANT.b = b; b.classList.add("llenando");
    MANT.t = setTimeout(() => { b.classList.remove("llenando"); MANT.b = null; MANT.fin = Date.now(); b.dataset.listo = "1"; navigator.vibrate?.(15); b.click(); }, 900);
  });
  ["pointerup", "pointercancel", "pointerleave", "scroll"].forEach(ev => document.addEventListener(ev, e => { if (MANT.b && (ev !== "pointerleave" || e.target === MANT.b)) soltar(); }, true));
  document.addEventListener("contextmenu", e => { if (e.target.closest?.(".mantener")) e.preventDefault(); });
  // 06 · En Guardados, deslizar un carro hacia la izquierda lo quita. Lo vertical sigue siendo scroll normal.
  let tira = null;
  document.addEventListener("pointerdown", e => {
    const fila = e.target.closest?.(".guardado .modelo-fila"); if (!fila || e.pointerType === "mouse") return;
    tira = { fila, caja: fila.parentElement, x: e.clientX, y: e.clientY, t: performance.now(), dx: 0, mueve: false, id: e.pointerId };
  });
  document.addEventListener("pointermove", e => {
    if (!tira || e.pointerId !== tira.id) return;
    const dx = e.clientX - tira.x, dy = e.clientY - tira.y;
    if (!tira.mueve) { if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { tira = null; return; } if (Math.abs(dx) < 10) return; tira.mueve = true; tira.caja.classList.add("deslizando"); }
    tira.dx = dx < 0 ? dx : dx / 6; // hacia la derecha casi no se mueve
    tira.fila.style.transform = `translateX(${tira.dx}px)`;
    tira.caja.style.setProperty("--avance", Math.min(1, -tira.dx / 110));
  });
  const acabaTira = e => {
    if (!tira || (e.pointerId != null && e.pointerId !== tira.id)) return;
    const { fila, caja, dx, t, mueve } = tira; tira = null; if (!mueve) return;
    caja.classList.remove("deslizando");
    const vel = -dx / (performance.now() - t);
    fila.addEventListener("click", ev => ev.preventDefault(), { once: true, capture: true });
    if (dx < -110 || (dx < -40 && vel > .6)) {
      fila.animate([{ transform: `translateX(${dx}px)` }, { transform: "translateX(-105%)" }], { duration: 200, easing: "cubic-bezier(.16, 1, .3, 1)", fill: "forwards" })
        .finished.then(() => quitarGuardado(caja.dataset.id));
    } else { fila.animate([{ transform: `translateX(${dx}px)` }, { transform: "none" }], { duration: 220, easing: "cubic-bezier(.16, 1, .3, 1)" }); fila.style.transform = ""; caja.style.setProperty("--avance", 0); }
  };
  document.addEventListener("pointerup", acabaTira); document.addEventListener("pointercancel", acabaTira);

  // ---------- Clics que se repiten en varias pantallas ----------
  document.addEventListener("click", e => {
    // Siguiente / Ver resumen: cambia de pantalla aquí mismo, sin depender de que el navegador avise del cambio de #.
    const sig = e.target.closest("#siguiente");
    if (sig) { e.preventDefault(); const h = sig.getAttribute("href"); if (location.hash !== h) { location.hash = h; mostrar(); } return; }
    const ref = e.target.closest("a.ref");
    if (ref) { e.preventDefault(); document.getElementById(ref.dataset.ref)?.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    const atras = e.target.closest("[data-atras]");
    if (atras) { if (pasos > 0) history.back(); else location.hash = atras.dataset.atras; return; }
    const b = e.target.closest("[data-accion]");
    if (!b) return;
    // 07 · Los botones que borran todo se confirman dejando el dedo encima. Con teclado (Enter) funcionan directo.
    if (b.classList.contains("mantener") && !b.dataset.listo && e.detail !== 0) { if (Date.now() - MANT.fin > 500) toast(b.dataset.mantener); return; }
    delete b.dataset.listo;
    const a = b.dataset.accion;
    if (a === "comparar") { const ok = alternarComparar(b.dataset.id); b.setAttribute("aria-pressed", SEL.includes(b.dataset.id)); if (ok && SEL.includes(b.dataset.id)) volarAComparar(b, b.dataset.id); }
    if (a === "compartir") compartir(b.dataset.mid, b.dataset.id);
    if (a === "tema") ponerTema(document.documentElement.dataset.theme === "dark" ? "light" : "dark", b);
    if (a === "guardar") { alternarGuardado(b.dataset.id); b.setAttribute("aria-pressed", FAV.includes(b.dataset.id)); if (FAV.includes(b.dataset.id)) chispas(b); }
    if (a === "quitar-guardado") quitarGuardado(b.dataset.id);
    if (a === "borrar") {
      const antes = JSON.parse(JSON.stringify(R)), dondeEstaba = location.hash;
      R = { pago: { modo: "contado", enganche: 100000, mensual: 8000, plazo: 60 }, flex: {} }; guardarR();
      toast("Borramos tus respuestas.", () => { R = antes; guardarR(); enPantalla = null; location.hash = dondeEstaba; mostrar(); toast("Listo, regresaron tus respuestas."); });
      enPantalla = null; location.hash = "#/preguntas/1"; mostrar();
    }
    if (a === "quitar-comparar") { SEL = SEL.filter(x => x !== b.dataset.id); guardar("comparar", SEL); pintarMenu(); conTransicion(pantallaComparar); }
    if (a === "reintentar") { enPantalla = null; mostrar(); }
    if (a === "limpiar") { SEL = []; guardar("comparar", SEL); pintarMenu(); conTransicion(pantallaComparar); }
    if (a === "comparar-versiones") { SEL = GRUPOS.get(b.dataset.mid).filter(v => !enPausa(v)).slice(0, MAX_COMPARAR).map(v => v.id); guardar("comparar", SEL); location.hash = "#/comparar"; }
    if (a === "sim-presupuesto") { R.pago.modo = "contado"; R.presupuesto = Number(b.dataset.monto) || null; guardarR(); toast("Listo: tu presupuesto es " + pesos(R.presupuesto)); location.hash = `#/preguntas/${visibles().length}`; }
    if (a === "comparar-rivales") { SEL = b.dataset.ids.split(",").filter(porId); guardar("comparar", SEL); location.hash = "#/comparar"; }
    if (a === "ver-marcas") { const l = $("#hMarcas"), b = e.target.closest("button"), si = l.classList.toggle("todas"); b.setAttribute("aria-expanded", si); b.firstChild.textContent = si ? "Ver menos marcas " : "Ver todas las marcas "; if (!si) l.scrollIntoView({ block: "start" }); return; }
    if (a === "comparar-guardados") { SEL = FAV.slice(0, MAX_COMPARAR); guardar("comparar", SEL); location.hash = "#/comparar"; }
    if (a === "vaciar-guardados") { const antes = FAV; FAV = []; guardar("guardados", FAV); pintarMenu(); conTransicion(pantallaGuardados);
      toast("Quitamos todos tus guardados.", () => { FAV = antes; guardar("guardados", FAV); pintarMenu(); conTransicion(pantallaGuardados); }); }
  });

  // Al tocar el buscador del inicio aparecen todas las marcas; se ocultan al escribir.
  document.addEventListener("focusin", e => {
    if (!e.target.closest?.("#buscarInicio")) return;
    const m = $("#marcasInicio"); if (m) m.hidden = !!e.target.value;
  });
  document.addEventListener("input", e => {
    if (!e.target.closest?.("#buscarInicio")) return;
    const m = $("#marcasInicio"); if (m) m.hidden = !!e.target.value.trim();
  });
  document.addEventListener("submit", e => {
    if (e.target.id !== "buscarInicio") return;
    e.preventDefault(); const q = e.target.q.value.trim();
    location.hash = "#/catalogo" + (q ? "/" + encodeURIComponent(q) : "");
  });

  // ---------- El "router": qué pantalla toca según el # ----------
  let pasos = -1, enPantalla = null;
  function mostrar() {
    if (location.hash === enPantalla) return; // ya está pintada (p. ej. Siguiente la pintó antes del aviso)
    enPantalla = location.hash;
    pasos++; quitarEscena?.();
    const [, ruta = "", a, b] = (location.hash || "#/").split("/").map(decodeURIComponent);
    document.body.dataset.ruta = ruta || "inicio"; menu.classList.remove("escondido"); PILA.classList.remove("baja"); yAntes = 0;
    // En la ficha, las preguntas o el catálogo no se marca "Inicio": no es donde estás.
    const menuDe = { "": "inicio", top: "top", simulador: "simulador", ficha: "catalogo", comparar: "comparar", guardados: "guardados", catalogo: "catalogo", tipo: "catalogo" };
    pintarMenu(menuDe[ruta] || "");
    if (ruta === "preguntas") pantallaPregunta(Number(a) || 1);
    else if (ruta === "resumen") pantallaResumen();
    else if (ruta === "top") pantallaTop();
    else if (ruta === "catalogo") pantallaCatalogo(a);
    else if (ruta === "tipo") pantallaCatalogo("", a);
    else if (ruta === "ficha") pantallaFicha(a, b);
    else if (ruta === "simulador") pantallaSimulador(a, b);
    else if (ruta === "comparar") pantallaComparar();
    else if (ruta === "guardados") pantallaGuardados();
    else if (ruta === "como-calculamos") pantallaComo();
    else pantallaInicio();
    document.title = (barra.querySelector(".titulo-barra")?.textContent || "Inicio") + " · Guía de carros MX";
    scrollTo(0, 0);
  }
  addEventListener("hashchange", mostrar);
  mostrar();
})();
