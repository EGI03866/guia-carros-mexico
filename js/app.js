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
//   #/comparar         comparador
//   #/guardados        carros guardados
// Usa las funciones de comun.js, que se carga antes.
// =========================================================
(async () => {
  const app = document.getElementById("app");
  const $ = s => app.querySelector(s);

  let DATOS;
  try { DATOS = await cargarDatos(); } catch (e) {
    app.innerHTML = `<div class="contenedor pantalla"><p class="aviso error">No se pudieron cargar los datos: ${esc(e.message)}</p></div>`;
    return;
  }
  const VS = DATOS.versiones;
  const VENTA = VS.filter(v => !enPausa(v));
  const GRUPOS = agruparPorModelo(VS);
  const porId = id => VS.find(v => v.id === id);

  // Lo que se guarda en el navegador: respuestas, carros para comparar y guardados.
  let R = leer("respuestas", {});
  let SEL = leer("comparar", []).filter(porId);
  let FAV = leer("guardados", []).filter(porId);
  const guardarR = () => guardar("respuestas", R);

  // ---------- Íconos (dibujados con SVG, sin imágenes externas) ----------
  const ic = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ICONOS = {
    buscar: ic('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
    top: ic('<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>'),
    comparar: ic('<path d="M16 3h5v5M21 3l-7 7M8 21H3v-5M3 21l7-7"/>'),
    guardar: ic('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'),
    atras: ic('<path d="m15 18-6-6 6-6"/>'),
    sig: ic('<path d="m9 18 6-6-6-6"/>'),
    abajo: ic('<path d="m6 9 6 6 6-6"/>'),
    lista: ic('<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'),
  };

  // ---------- Dibujos por tipo de carro ----------
  // No son fotos: son ilustraciones genéricas por tipo de carrocería, con luz desde arriba.
  // Cuando un carro tenga foto con licencia libre (campo "foto" en el JSON), se usa la foto con su crédito.
  // Cada tipo: contorno de la carrocería, vidrios, postes (pilares), líneas de puertas, faros, llantas.
  const FORMAS = {
    Sedán: { cintura: 72, r: 23, cy: 105, ruedas: [96, 300], arco: 31,
      cuerpo: "M24 110L21 92Q21 80 36 78L98 72C122 62 150 45 184 41L238 41C262 43 284 59 300 70Q352 74 372 80Q384 84 384 97L382 110L331 110A31 31 0 0 0 269 110L127 110A31 31 0 0 0 65 110Z",
      vidrio: "M106 72C128 62 154 48 185 46L236 46C256 48 274 60 287 71Z", postes: [[196, 203]], puertas: [148, 200, 252], faro: "M362 80Q378 82 382 90L364 89Z", calavera: "M22 84L38 80L38 89L22 91Z", espejo: [276, 70] },
    Hatchback: { cintura: 70, r: 22, cy: 106, ruedas: [100, 292], arco: 30,
      cuerpo: "M30 110L27 90Q27 74 40 70C44 56 52 45 70 42L220 40C244 42 266 57 282 70Q332 74 352 81Q366 86 366 98L364 110L322 110A30 30 0 0 0 262 110L130 110A30 30 0 0 0 70 110Z",
      vidrio: "M54 68C58 56 64 48 79 46L218 45C238 47 256 58 268 69Z", postes: [[72, 84], [162, 169]], puertas: [160, 222], faro: "M344 80Q360 83 364 91L346 90Z", calavera: "M28 76L40 72L40 86L28 88Z", espejo: [262, 69] },
    Coupé: { cintura: 72, r: 23, cy: 105, ruedas: [98, 298], arco: 31,
      cuerpo: "M24 110L21 93Q21 81 36 79L70 75C110 62 142 44 186 42L214 42C240 44 262 58 280 70Q342 74 368 82Q382 86 382 98L380 110L329 110A31 31 0 0 0 267 110L129 110A31 31 0 0 0 67 110Z",
      vidrio: "M88 73C120 61 150 48 187 47L212 47C232 49 251 60 265 70Z", postes: [[150, 156]], puertas: [176, 246], faro: "M362 82Q378 85 380 92L364 91Z", calavera: "M22 85L38 81L38 90L22 92Z", espejo: [258, 70] },
    Convertible: { cintura: 74, r: 23, cy: 105, ruedas: [98, 298], arco: 31,
      cuerpo: "M24 110L21 93Q21 81 36 79L150 76Q160 66 176 66L190 66Q200 68 202 74L248 72L282 70Q342 74 368 82Q382 86 382 98L380 110L329 110A31 31 0 0 0 267 110L129 110A31 31 0 0 0 67 110Z",
      vidrio: "M238 72L214 49L221 48L249 72Z", postes: [], puertas: [176, 246], faro: "M362 82Q378 85 380 92L364 91Z", calavera: "M22 85L38 81L38 90L22 92Z", espejo: [256, 70],
      extra: '<path d="M112 77Q116 68 136 68L150 68Q156 70 156 76Z" fill="#1d2128"/><rect x="196" y="56" width="12" height="18" rx="5" fill="#1d2128"/>' },
    SUV: { cintura: 61, r: 27, cy: 101, ruedas: [94, 304], arco: 35, plastico: true,
      cuerpo: "M22 106L19 82Q19 64 34 60L42 40Q45 30 58 30L234 30Q252 30 266 45L290 64Q346 68 366 76Q380 81 380 95L378 106L339 106A35 35 0 0 0 269 106L129 106A35 35 0 0 0 59 106Z",
      vidrio: "M47 58L53 39Q55 35 63 35L232 35Q247 35 257 47L273 60Z", postes: [[122, 129], [196, 203]], puertas: [126, 200, 262], faro: "M356 76Q374 79 378 88L358 87Z", calavera: "M20 70L34 66L34 82L20 84Z", espejo: [270, 60],
      extra: '<path d="M70 28L224 28" stroke="#2a2f37" stroke-width="3" stroke-linecap="round"/>' },
    Pickup: { cintura: 59, r: 27, cy: 101, ruedas: [92, 306], arco: 35, plastico: true,
      cuerpo: "M20 106L20 64L154 64L160 35Q162 28 172 28L238 28Q252 28 262 42L280 62Q344 66 366 74Q380 79 380 93L378 106L341 106A35 35 0 0 0 271 106L127 106A35 35 0 0 0 57 106Z",
      vidrio: "M166 58L171 36Q173 33 179 33L236 33Q248 33 256 44L270 58Z", postes: [[213, 220]], puertas: [154, 216, 274], faro: "M356 74Q374 77 378 86L358 85Z", calavera: "M20 68L28 68L28 84L20 84Z", espejo: [268, 58] },
    Van: { cintura: 61, r: 24, cy: 104, ruedas: [86, 312], arco: 31,
      cuerpo: "M18 108L16 34Q16 22 30 22L262 22Q284 22 300 40L328 64Q370 70 380 82Q384 88 384 98L382 108L343 108A31 31 0 0 0 281 108L117 108A31 31 0 0 0 55 108Z",
      vidrio: "M26 60L26 30L300 30L314 46L326 60Z", postes: [[90, 98], [172, 180], [254, 260]], puertas: [176, 256], faro: "M366 78Q380 82 382 90L368 89Z", calavera: "M16 64L24 64L24 84L16 84Z", espejo: [318, 62] },
  };
  // Pinturas: [brillo, medio, sombra]. El color sale del modelo para que cada uno se distinga.
  const PINTURAS = { plata: ["#f5f7fa", "#b6bfcb", "#5f6a78"], blanco: ["#ffffff", "#e4e7eb", "#98a0ab"], grafito: ["#99a1ac", "#4a525d", "#1f242b"],
    azul: ["#7d97c4", "#24406f", "#0e1b33"], rojo: ["#ee7b82", "#a8141e", "#560910"], arena: ["#efe4d2", "#b9a586", "#6d5e48"] };
  const ORDEN_PINTURA = ["plata", "grafito", "azul", "blanco", "rojo", "arena"];
  const pinturaDe = id => ORDEN_PINTURA[[...String(id || "")].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7) % ORDEN_PINTURA.length];
  function rueda(x, cy, r) {
    const rayos = Array.from({ length: 10 }, (_, i) => `<path d="M${x} ${cy - r * 0.2}L${x} ${cy - r * 0.62}" transform="rotate(${i * 36} ${x} ${cy})"/>`).join("");
    return `<circle cx="${x}" cy="${cy}" r="${r}" fill="#111317"/><circle cx="${x}" cy="${cy}" r="${r * 0.7}" fill="url(#rin)"/>
      <circle cx="${x}" cy="${cy}" r="${r * 0.62}" fill="#2b3038"/><g stroke="#c3c9d1" stroke-width="${r * 0.11}" stroke-linecap="round">${rayos}</g>
      <circle cx="${x}" cy="${cy}" r="${r * 0.2}" fill="url(#rin)"/><circle cx="${x}" cy="${cy}" r="${r * 0.07}" fill="#2b3038"/>`;
  }
  function dibujo(v, pintura, clase = "") {
    const t = FORMAS[valor(v?.carroceria)] ? valor(v.carroceria) : "Sedán";
    const f = FORMAS[t], p = pintura || pinturaDe(v?.modelo_id || v?.id || t), [c1, c2, c3] = PINTURAS[p];
    const fondoCarro = Number(f.cuerpo.match(/^M\d+ (\d+)/)[1]);
    const r = f.arco - 5, cy = fondoCarro - 4, suelo = cy + r;
    const g = `p-${p}`, clip = `c-${t}`, k = `k-${t}`;
    const arcos = f.ruedas.map(x => `<path d="M${x - f.arco - 2} ${fondoCarro}A${f.arco + 2} ${f.arco + 2} 0 0 1 ${x + f.arco + 2} ${fondoCarro}Z" fill="#15181d"/>`).join("");
    return `<svg class="${clase}" viewBox="0 0 400 ${suelo + 10}" role="img" aria-label="Dibujo de referencia, no es foto del carro">
      <defs>
        <linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset=".45" stop-color="${c2}"/><stop offset=".7" stop-color="${c2}"/><stop offset="1" stop-color="${c3}"/></linearGradient>
        <linearGradient id="vid" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7a90ae"/><stop offset=".45" stop-color="#2c3a4f"/><stop offset="1" stop-color="#101824"/></linearGradient>
        <radialGradient id="rin" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#f2f4f7"/><stop offset="1" stop-color="#7f8893"/></radialGradient>
        <clipPath id="${clip}"><path d="${f.vidrio}"/></clipPath><clipPath id="${k}"><path d="${f.cuerpo}"/></clipPath>
      </defs>
      <ellipse cx="200" cy="${suelo}" rx="190" ry="6" fill="#000" opacity=".3"/>
      ${arcos}
      <path d="${f.cuerpo}" fill="url(#${g})"/>
      <g clip-path="url(#${k})">
        <rect x="0" y="${fondoCarro - (f.plastico ? 11 : 8)}" width="400" height="14" fill="${f.plastico ? "#252a31" : c3}" opacity="${f.plastico ? 1 : 0.5}"/>
        <path d="M0 ${f.cintura + 9}L400 ${f.cintura + 7}" stroke="#fff" stroke-width="1.6" opacity=".6"/>
        <path d="M0 ${f.cintura + 10}L400 ${f.cintura + 8}" stroke="${c3}" stroke-width="1" opacity=".35"/>
        <g stroke="${c3}" stroke-width="1" opacity=".5">${f.puertas.map(x => `<path d="M${x} ${f.cintura}L${x + 1} ${fondoCarro - 9}"/>`).join("")}</g>
        ${f.puertas.slice(0, -1).map(x => `<rect x="${x + 12}" y="${f.cintura + 14}" width="13" height="3" rx="1.5" fill="${c3}" opacity=".75"/>`).join("")}
      </g>
      <path d="${f.cuerpo}" fill="none" stroke="${c3}" stroke-width=".8" opacity=".6"/>
      <path d="${f.vidrio}" fill="url(#vid)"/>
      <g clip-path="url(#${clip})">${f.postes.map(([a, b]) => `<rect x="${a}" y="0" width="${b - a}" height="140" fill="#161b23"/>`).join("")}
        <path d="M70 90L180 10L215 10L105 90Z" fill="#fff" opacity=".12"/></g>
      <rect x="${f.espejo[0] - 2}" y="${f.espejo[1] - 2}" width="15" height="8" rx="4" fill="url(#${g})" stroke="${c3}" stroke-width=".8"/>
      <path d="${f.faro}" fill="#f4f7fb" stroke="#7d8692" stroke-width=".8"/>
      <path d="${f.calavera}" fill="#a8121c" stroke="#5a0a10" stroke-width=".6"/>
      ${f.extra || ""}
      ${f.ruedas.map(x => rueda(x, cy, r)).join("")}
    </svg>`;
  }
  const HERO = dibujo({ carroceria: { valor: "Sedán" } }, "plata", "hero-carro");
  function imagen(v, extra = "") {
    if (v.foto?.url) return `<div class="imagen"><img src="${esc(v.foto.url)}" alt="${esc(nombreVersion(v))}" loading="lazy">${extra}</div>
      <p class="credito">Foto: ${esc(v.foto.autor)}, ${esc(v.foto.licencia)}${v.foto.pagina ? `, <a href="${esc(v.foto.pagina)}" target="_blank" rel="noopener">ver origen</a>` : ""}</p>`;
    return `<div class="imagen">${dibujo(v)}${extra}<span class="dibujo-aviso">Dibujo de referencia</span></div>`;
  }

  // ---------- Avisos cortos ----------
  let tiempoToast;
  function toast(texto) {
    document.querySelector(".toast")?.remove();
    const t = document.createElement("div");
    t.className = "toast"; t.setAttribute("role", "status"); t.textContent = texto;
    document.body.append(t);
    clearTimeout(tiempoToast); tiempoToast = setTimeout(() => t.remove(), 2600);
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
  const botonComparar = (id, texto = false) => `<button type="button" class="${texto ? "boton chico" : "icono-boton"}" data-accion="comparar" data-id="${esc(id)}" aria-pressed="${SEL.includes(id)}" aria-label="Comparar" title="Comparar">${ICONOS.comparar}${texto ? "Comparar" : ""}</button>`;
  const botonGuardar = (id, texto = false) => `<button type="button" class="${texto ? "boton chico" : "icono-boton"}" data-accion="guardar" data-id="${esc(id)}" aria-pressed="${FAV.includes(id)}" aria-label="Guardar" title="Guardar">${ICONOS.guardar}${texto ? "Guardar" : ""}</button>`;

  // ---------- Barra de arriba y menú de abajo ----------
  const barra = document.getElementById("barra");
  const menu = document.getElementById("menu");
  function pintarBarra(titulo, atras) {
    barra.innerHTML = titulo
      ? `<button type="button" class="atras" data-atras="${esc(atras || "#/")}" aria-label="Regresar">${ICONOS.atras}</button><span class="titulo-barra">${esc(titulo)}</span>`
      : `<a class="logo" href="#/">Guía de carros<span>México</span></a><a class="barra-link" href="#/catalogo">Catálogo</a>`;
  }
  function pintarMenu(actual = menu.dataset.actual) {
    menu.dataset.actual = actual || "";
    const items = [["inicio", "#/", "Buscar", ICONOS.buscar, 0], ["top", "#/top", "Mi top", ICONOS.top, 0],
      ["comparar", "#/comparar", "Comparar", ICONOS.comparar, SEL.length], ["guardados", "#/guardados", "Guardados", ICONOS.guardar, FAV.length]];
    menu.innerHTML = `<ul>${items.map(([k, href, t, i, n]) => `<li><a href="${href}" ${k === actual ? 'aria-current="page"' : ""}>${i}${t}${n ? `<span class="globo">${n}</span>` : ""}</a></li>`).join("")}</ul>`;
  }

  // ---------- Cuestionario ----------
  const visibles = () => PREGUNTAS.filter(q => !q.mostrarSi || q.mostrarSi(R));
  const opciones = q => opcionesDeDatos(q.id, VENTA) || q.opciones.map(([v, t]) => [v, t, null]);
  function textoRespuesta(q) {
    const r = R[q.id];
    if (q.id === "presupuesto") return r ? "Hasta " + pesos(r) : "Sin límite";
    if (r == null || (Array.isArray(r) && !r.length) || r === "") return "Me da igual";
    const nombre = Object.fromEntries(opciones(q).map(([v, t]) => [v, t]));
    if (q.ordenada) return r.map((x, i) => `${i + 1}. ${nombre[x]}`).join(", ");
    return Array.isArray(r) ? r.map(x => nombre[x] || x).join(", ") : nombre[r] || r;
  }
  function conteo() {
    let si = 0, duda = 0;
    for (const v of VENTA) { const e = cumple(v, R).estado; if (e === "si") si++; else if (e === "duda") duda++; }
    return si || duda
      ? `<b>${si}</b> ${si === 1 ? "versión cumple" : "versiones cumplen"}${duda ? ` y <b>${duda}</b> por confirmar` : ""}`
      : "Ninguna versión cumple todo. Prueba a cambiar alguna respuesta.";
  }

  function pantallaPregunta(n) {
    const qs = visibles();
    n = Math.min(Math.max(1, n), qs.length);
    const q = qs[n - 1];
    pintarBarra("Cuestionario", n > 1 ? `#/preguntas/${n - 1}` : "#/");
    let cuerpo = "";
    if (q.tipo === "rango") {
      const val = R.presupuesto || PRESUPUESTO_SIN_LIMITE;
      cuerpo = `<output class="cifra" id="cifra" for="rango">${val >= PRESUPUESTO_SIN_LIMITE ? "Sin límite" : pesos(val)}</output>
        <input type="range" id="rango" min="300000" max="${PRESUPUESTO_SIN_LIMITE}" step="50000" value="${val}" aria-label="Presupuesto máximo">
        <div class="rango-extremos"><span>$300,000</span><span>Sin límite</span></div>`;
    } else {
      const ops = opciones(q);
      const marcado = x => (q.tipo === "uno" ? R[q.id] === x : (R[q.id] || []).includes(x));
      const input = q.tipo === "uno" ? "radio" : "checkbox";
      cuerpo = `<div class="opciones">
        ${q.tipo === "uno" ? `<label class="opcion" data-marca="✓"><input type="radio" name="${q.id}" value="" ${!R[q.id] ? "checked" : ""}> Me da igual</label>` : ""}
        ${ops.map(([v, t, c], i) => {
          const orden = q.ordenada ? (R[q.id] || []).indexOf(v) + 1 : 0;
          const vacia = c === 0;
          return `<label class="opcion" data-marca="${orden || "✓"}"><input type="${input}" name="${q.id}" value="${esc(v)}" id="op-${i}" ${marcado(v) ? "checked" : ""} ${vacia && !marcado(v) ? "disabled" : ""}>
            ${esc(t)}${c != null ? ` <small>${vacia ? "aún no hay" : c}</small>` : ""}</label>`;
        }).join("")}
      </div>`;
    }
    const ultima = n === qs.length;
    const contestada = q.tipo === "rango" ? true : Array.isArray(R[q.id]) ? R[q.id].length : !!R[q.id];
    app.innerHTML = `<div class="contenedor pantalla">
      <div class="seccion">
        <div class="paso-info"><span>Pregunta ${n} de ${qs.length}</span><a href="#/resumen">Ver respuestas</a></div>
        <div class="progreso" aria-hidden="true"><i style="width:${(n / qs.length) * 100}%"></i></div>
      </div>
      <fieldset class="pregunta">
        <legend>${esc(q.titulo)}</legend>
        ${q.ayuda ? `<p class="nota">${esc(q.ayuda)}</p>` : ""}
        ${cuerpo}
      </fieldset>
      <div class="pie-paso">
        <p class="conteo" id="conteo" aria-live="polite">${conteo()}</p>
        <div class="fila-botones">
          <a class="boton" href="${n > 1 ? `#/preguntas/${n - 1}` : "#/"}">Atrás</a>
          <a class="boton principal" id="siguiente" href="${ultima ? "#/resumen" : `#/preguntas/${n + 1}`}">${ultima ? "Ver resumen" : contestada ? "Siguiente" : "Saltar"}</a>
        </div>
      </div>
    </div>`;

    // Al contestar se guarda de inmediato; no hay que darle a "guardar".
    app.querySelector(".pregunta").addEventListener("input", e => {
      const t = e.target;
      if (q.tipo === "rango") {
        const n = Number(t.value);
        R.presupuesto = n >= PRESUPUESTO_SIN_LIMITE ? null : n;
        $("#cifra").textContent = R.presupuesto ? pesos(n) : "Sin límite";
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
      $("#conteo").innerHTML = conteo();
      const ok = Array.isArray(R[q.id]) ? R[q.id].length : q.tipo === "rango" || !!R[q.id];
      if (!ultima) $("#siguiente").textContent = ok ? "Siguiente" : "Saltar";
    });
  }

  function pantallaResumen() {
    pintarBarra("Tus respuestas", `#/preguntas/${visibles().length}`);
    const qs = visibles();
    app.innerHTML = `<div class="contenedor pantalla">
      <div class="encabezado"><h1>Tus respuestas</h1><p>Toca una para cambiarla.</p></div>
      <div class="tarjeta resumen-respuestas">${qs.map((q, i) => `<a href="#/preguntas/${i + 1}">${esc(q.titulo)}<span>${esc(textoRespuesta(q))}</span>${ICONOS.sig}</a>`).join("")}</div>
      <p class="conteo">${conteo()}</p>
      <div class="fila-botones"><a class="boton principal" href="#/top">Ver mi top</a><button type="button" class="boton" data-accion="borrar">Borrar respuestas</button></div>
    </div>`;
  }

  // ---------- Inicio ----------
  function pantallaInicio() {
    pintarBarra();
    const hay = Object.values(R).some(x => (Array.isArray(x) ? x.length : x));
    const fecha = new Date(DATOS.actualizado + "T12:00:00").toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });
    const tipos = opcionesDeDatos("tipo", VENTA).filter(([, , c]) => c);
    const marcas = [...new Set(VENTA.map(v => v.marca))].sort().map(m => {
      const vs = VENTA.filter(v => v.marca === m);
      return { m, modelos: new Set(vs.map(v => v.modelo_id)).size, versiones: vs.length, desde: precioDesde(vs) };
    });
    const pasos = [["Contesta", "Presupuesto, uso, tipo, equipo y lo que más te importa. Puedes saltar lo que no te importe."],
      ["Revisa tu top", "Cada carro dice por qué quedó en su lugar y qué datos no publica la marca."],
      ["Compara", "Hasta 3 versiones lado a lado, con la fuente oficial de cada dato."]];
    app.innerHTML = `<div class="contenedor pantalla">
      <section class="hero">
        <div class="hero-texto">
          <h1>Elige tu próximo carro con datos oficiales</h1>
          <p class="entrada">Precios de lista, fichas técnicas y equipo de las páginas de cada marca en México. Si un dato no se publica, lo decimos.</p>
          <form class="buscador" id="buscarInicio" role="search"><span class="sr-only">Buscar un carro</span>${ICONOS.buscar}<input type="search" name="q" placeholder="Busca un modelo, p. ej. Corolla" autocomplete="off"></form>
          <div class="fila-botones">
            <a class="boton principal" href="#/preguntas/1">${hay ? "Seguir el cuestionario" : "Encontrar mi carro"}</a>
            <a class="boton" href="${hay ? "#/top" : "#/catalogo"}">${hay ? "Ver mi top" : "Ver catálogo"}</a>
          </div>
        </div>
        ${HERO}
        <p class="meta">Precios revisados al ${esc(fecha)} · ${VENTA.length} versiones · ${marcas.length} marcas</p>
      </section>

      <section class="seccion">
        <h2>Cómo funciona</h2>
        <div class="pasos">${pasos.map(([t, d]) => `<div><h3>${t}</h3><p>${d}</p></div>`).join("")}</div>
      </section>

      <section class="seccion">
        <div class="seccion-titulo"><h2>Por tipo</h2><a href="#/catalogo">Ver todo</a></div>
        <div class="tipos">${tipos.map(([t, , c]) => `<a class="tipo" href="#/tipo/${encodeURIComponent(t)}"><span><b>${esc(t)}</b><span>${c} ${c === 1 ? "versión" : "versiones"}</span></span><span class="mini">${dibujo({ carroceria: { valor: t } })}</span></a>`).join("")}</div>
      </section>

      <section class="seccion">
        <h2>Por marca</h2>
        <div class="marcas">${marcas.map(x => `<a class="marca-fila" href="#/catalogo/${encodeURIComponent(x.m)}">
          <span><b>${esc(x.m)}</b><span>${x.modelos} ${x.modelos === 1 ? "modelo" : "modelos"} · ${x.versiones} ${x.versiones === 1 ? "versión" : "versiones"}</span></span>
          <span class="desde">${x.desde ? "desde <b>" + pesos(x.desde) + "</b>" : ""}</span></a>`).join("")}</div>
      </section>

      <section class="seccion confianza">
        <h2>De dónde salen los datos</h2>
        <div class="pasos">
          <div><h3>Solo fuentes oficiales</h3><p>Páginas, fichas técnicas y listas de precios de cada marca en México, y Latin NCAP para pruebas de choque.</p></div>
          <div><h3>Cada dato con su fuente</h3><p>En las fichas, el número entre corchetes lleva al documento de donde salió.</p></div>
          <div><h3>Sin inventar</h3><p>Si la marca no lo publica, sale como N/D.</p></div>
        </div>
      </section>
      ${hay ? '<button type="button" class="boton texto" data-accion="borrar">Borrar mis respuestas y empezar de cero</button>' : ""}
    </div>`;
    $("#buscarInicio").addEventListener("submit", e => { e.preventDefault(); location.hash = "#/catalogo/" + encodeURIComponent(e.target.q.value.trim()); });
  }

  // ---------- Top ----------
  const MAXIMOS = { potencia_hp: Math.max(...VENTA.map(v => num(v.potencia_hp) || 0)), rendimiento_combinado_kml: Math.max(...VENTA.map(v => num(v.rendimiento_combinado_kml) || 0)) };
  const barraDato = (nombre, d, sufijo) => `<div class="barra">${nombre}<span class="riel">${num(d) ? `<i style="width:${Math.round((num(d) / MAXIMOS[nombre === "Potencia" ? "potencia_hp" : "rendimiento_combinado_kml"]) * 100)}%"></i>` : ""}</span>${num(d) ? `<b>${num(d)}${sufijo}</b>` : '<span class="nd">N/D</span>'}</div>`;
  function tarjetaCarro(x, lugar) {
    const v = x.v;
    const razones = (x.detalle || []).slice(0, 3).map(d => `<li><b>${esc(CRITERIOS[d.criterio].texto[0].toUpperCase() + CRITERIOS[d.criterio].texto.slice(1))}:</b> ${esc(CRITERIOS[d.criterio].mostrar(d.valor))}${d.de > 1 ? ` (${d.lugar}º de ${d.de})` : ""}</li>`);
    const chips = [valor(v.carroceria), valor(v.transmision), valor(v.traccion) && "Tracción " + valor(v.traccion).toLowerCase(), num(v.aceleracion_0_100_s) && `0-100 en ${segundos(v.aceleracion_0_100_s.valor)} s`].filter(Boolean);
    return `<li class="tarjeta carro">
      ${imagen(v, `${lugar ? `<span class="lugar">${lugar}</span>` : ""}${x.puntos != null && lugar !== "?" ? `<span class="puntos">${x.puntos} pts</span>` : ""}`)}
      <div class="cuerpo">
        <h3><a href="#/ficha/${esc(v.modelo_id)}/${esc(v.id)}">${esc(nombreVersion(v))}</a></h3>
        <div class="precio">${mostrarDato(v.precio_lista_mxn, { formato: pesos })}</div>
        <div class="barras">${barraDato("Potencia", v.potencia_hp, " hp")}${barraDato("Rendimiento", v.rendimiento_combinado_kml, " km/l")}</div>
        <div class="chips">${chips.map(c => `<span class="chip">${esc(c)}</span>`).join("")}</div>
        ${x.razones?.length ? `<p class="razones-titulo">Por confirmar</p><ul class="razones">${x.razones.map(r => `<li>${esc(r)}</li>`).join("")}</ul>` : ""}
        ${razones.length ? `<p class="razones-titulo">En lo que te importa</p><ul class="razones">${razones.join("")}</ul>` : ""}
        ${x.faltan?.length ? `<p class="nota">La marca no publica: ${esc([...new Set(x.faltan)].join(", "))}.</p>` : ""}
        <div class="acciones"><a class="boton principal chico" href="#/ficha/${esc(v.modelo_id)}/${esc(v.id)}">Ver ficha</a>${botonComparar(v.id)}${botonGuardar(v.id)}</div>
      </div>
    </li>`;
  }
  function pantallaTop() {
    pintarBarra();
    const si = [], duda = [], no = [];
    for (const v of VENTA) { const c = cumple(v, R); (c.estado === "si" ? si : c.estado === "duda" ? duda : no).push({ v, razones: c.razones }); }
    const puntos = new Map(puntuar([...si, ...duda].map(x => x.v), R).map(x => [x.v.id, x]));
    const ord = arr => arr.map(x => ({ ...puntos.get(x.v.id), razones: x.razones })).sort((a, b) => b.puntos - a.puntos);
    const top = ord(si), porConfirmar = ord(duda);
    const w = pesosCriterios(R);
    const criterios = Object.entries(w).sort((a, b) => b[1] - a[1]).map(([c]) => CRITERIOS[c].texto);
    const contesto = Object.values(R).some(x => (Array.isArray(x) ? x.length : x));
    app.innerHTML = `<div class="contenedor pantalla">
      <div class="encabezado">
        <h1>${top.length ? `Tu top ${top.length}` : "Ningún carro cumple todo"}</h1>
        ${contesto
          ? `<p>Ordenado por ${esc(criterios.slice(0, 4).join(", "))}${criterios.length > 4 ? " y más" : ""}.</p><p><a href="#/resumen">Ver o cambiar tus respuestas</a></p>`
          : `<p>Aún no contestas el cuestionario, así que están todos, ordenados por precio.</p><p><a class="boton principal" href="#/preguntas/1">Contestar el cuestionario</a></p>`}
      </div>
      ${top.length ? `<ol class="lista dos">${top.map((x, i) => tarjetaCarro({ ...x, razones: [] }, i + 1)).join("")}</ol>`
        : `<p class="aviso">Prueba a subir el presupuesto o a quitar algún requisito.${duda.length ? " Abajo hay carros por confirmar." : ""}</p>`}
      <p class="nota">Los puntos (de 0 a 100) comparan solo contra los carros de esta lista y solo en lo que te importa: no son una calificación del carro. Salen de datos publicados por las marcas.</p>
      ${porConfirmar.length ? `<section class="seccion"><h2>Por confirmar (${porConfirmar.length})</h2>
        <p class="nota">No fallan en nada de lo que pediste, pero la marca no publica algo que preguntaste. Pregunta en la agencia.</p>
        <ol class="lista dos">${porConfirmar.map(x => tarjetaCarro(x, "?")).join("")}</ol></section>` : ""}
      ${no.length ? `<details class="tarjeta bloque"><summary>No cumplen (${no.length}) <small>ver por qué</small>${ICONOS.abajo}</summary>
        <dl class="datos">${no.map(({ v, razones }) => `<div><dt><a href="#/ficha/${esc(v.modelo_id)}/${esc(v.id)}">${esc(nombreVersion(v))}</a></dt><dd>${esc(razones.join(" "))}</dd></div>`).join("")}</dl></details>` : ""}
    </div>`;
  }

  // ---------- Catálogo ----------
  function pantallaCatalogo(marcaFiltro, tipoInicial = "") {
    pintarBarra("Catálogo", "#/");
    let tipo = tipoInicial;
    const tipos = opcionesDeDatos("tipo", VS).filter(([, , c]) => c);
    app.innerHTML = `<div class="contenedor pantalla">
      <div class="encabezado"><h1>Catálogo</h1><p>${GRUPOS.size} modelos y ${VS.length} versiones, incluyendo las que están en pausa.</p></div>
      <label class="buscador"><span class="sr-only">Buscar</span>${ICONOS.buscar}<input type="search" id="buscar" placeholder="Busca marca, modelo o versión" value="${esc(marcaFiltro || "")}" autocomplete="off"></label>
      <div class="versiones" id="filtroTipo">${[["", "Todos"], ...tipos].map(([t, n]) => `<button type="button" class="opcion pequena" data-tipo="${esc(t)}" aria-pressed="${t === tipo}">${esc(n)}</button>`).join("")}</div>
      <div id="resultados" class="lista"></div>
    </div>`;
    $("#filtroTipo").addEventListener("click", e => {
      const b = e.target.closest("[data-tipo]"); if (!b) return;
      tipo = b.dataset.tipo; app.querySelectorAll("#filtroTipo button").forEach(x => x.setAttribute("aria-pressed", x === b)); pintar();
    });
    const pintar = () => {
      const t = $("#buscar").value.trim().toLowerCase();
      const marcas = [...new Set(VS.map(v => v.marca))].sort();
      const html = marcas.map(m => {
        const filas = [...GRUPOS.entries()].filter(([, g]) => g[0].marca === m && (!t || g.some(v => nombreVersion(v).toLowerCase().includes(t))) && (!tipo || g.some(v => valor(v.carroceria) === tipo))).map(([mid, g]) => {
          const venta = g.filter(v => !enPausa(v)), desde = precioDesde(venta);
          return `<a class="modelo-fila" href="#/ficha/${esc(mid)}"><span class="mini">${g[0].foto?.url ? `<img src="${esc(g[0].foto.url)}" alt="" loading="lazy">` : dibujo(g[0])}</span>
            <span><b>${esc(g[0].marca)} ${esc(g[0].modelo)}${typeof g[0].anio_modelo === "number" ? " " + g[0].anio_modelo : ""}</b>
            <span>${venta.length ? `${venta.length} ${venta.length === 1 ? "versión" : "versiones"}${desde ? " · desde " + pesos(desde) : ""}` : '<span class="etiqueta-pausa">En pausa</span>'}</span></span>${ICONOS.sig}</a>`;
        });
        return filas.length ? `<div class="tarjeta grupo-marca"><h3>${esc(m)}</h3>${filas.join("")}</div>` : "";
      }).join("");
      $("#resultados").innerHTML = html || '<p class="aviso">No encontramos ese carro en la guía. Puede que aún no lo agreguemos.</p>';
    };
    $("#buscar").addEventListener("input", pintar);
    pintar();
  }

  // ---------- Ficha ----------
  function pantallaFicha(mid, vid) {
    const vs = GRUPOS.get(mid) || (porId(mid) && GRUPOS.get(porId(mid).modelo_id));
    if (!vs) { pintarBarra("Ficha", "#/catalogo"); app.innerHTML = `<div class="contenedor pantalla"><p class="aviso error">No encontramos ese carro.</p><a class="boton" href="#/catalogo">Ver todos los carros</a></div>`; return; }
    const v = vs.find(x => x.id === vid) || vs.find(x => !enPausa(x)) || vs[0];
    const base = vs[0];
    const titulo = `${base.marca} ${base.modelo}${typeof base.anio_modelo === "number" ? " " + base.anio_modelo : ""}`;
    pintarBarra(titulo, "#/catalogo");
    const refs = crearReferencias(DATOS);
    const venta = vs.filter(x => !enPausa(x)), desde = precioDesde(venta);
    const pausadas = vs.filter(enPausa);
    const etiqueta = x => (x.modelo !== base.modelo ? x.modelo + " " : "") + (x.version && x.version !== "N/D" ? x.version : "Versión no publicada");
    const fila = ([nombre, campo, op]) => {
      const d = v[campo];
      return `<div><dt>${esc(nombre)}</dt><dd>${mostrarDato(d, op)}${refs.marca(d)}${d?.nota ? `<span class="dato-nota">${esc(d.nota)}</span>` : ""}</dd></div>`;
    };
    const otros = [...GRUPOS.entries()].filter(([m, g]) => m !== base.modelo_id && g[0].marca === base.marca && g[0].modelo === base.modelo);
    app.innerHTML = `<div class="contenedor pantalla">
      <div class="carro portada">${imagen(v)}</div>
      <div class="encabezado">
        <h1>${esc(titulo)}</h1>
        ${desde ? `<p class="precio-chico">Desde ${pesos(desde)}</p>` : ""}
        ${pausadas.length ? `<p class="aviso">${pausadas.length === vs.length ? "Ya no se vende en agencia." : `${pausadas.length} de ${vs.length} versiones ya no se venden en agencia.`}${[...new Set(pausadas.flatMap(x => x.estado_fuente || []))].map(c => refs.marcaClave(c)).join("")}</p>` : ""}
      </div>
      ${vs.length > 1 ? `<nav class="versiones" aria-label="Versiones">${vs.map(x => `<a class="opcion pequena" href="#/ficha/${esc(mid)}/${esc(x.id)}" ${x.id === v.id ? 'aria-current="true"' : ""}>${esc(etiqueta(x))}${enPausa(x) ? " · pausa" : ""}</a>`).join("")}</nav>` : ""}
      <div class="tarjeta relleno">
        <h2>${esc(etiqueta(v))} ${enPausa(v) ? '<span class="etiqueta-pausa">En pausa</span>' : ""}</h2>
        <div class="precio">${mostrarDato(v.precio_lista_mxn, { formato: pesos })}${refs.marca(v.precio_lista_mxn)}</div>
        ${v.precio_lista_mxn?.nota ? `<p class="nota">${esc(v.precio_lista_mxn.nota)}</p>` : ""}
        ${precioViejo(DATOS, v) ? `<p class="aviso">Este precio tiene más de ${DIAS_PRECIO_VIEJO} días sin revisarse.</p>` : ""}
        <div class="acciones">${enPausa(v) ? "" : botonComparar(v.id, true)}${botonGuardar(v.id, true)}
          ${venta.length > 1 ? `<button type="button" class="boton chico texto" data-accion="comparar-versiones" data-mid="${esc(mid)}">Comparar versiones</button>` : ""}</div>
      </div>
      ${SECCIONES.map(([nombre, filas], i) => {
        const nd = filas.filter(([, c]) => esND(v[c])).length;
        return `<details class="tarjeta bloque" ${i < 2 ? "open" : ""}><summary>${esc(nombre)}${nd ? `<small>${nd} N/D</small>` : ""}${ICONOS.abajo}</summary><dl class="datos">${filas.map(fila).join("")}</dl></details>`;
      }).join("")}
      ${(v.notas || []).length ? `<section class="seccion"><h2>Notas</h2>${v.notas.map(n => `<p class="aviso">${esc(n)}</p>`).join("")}</section>` : ""}
      ${otros.length ? `<section class="seccion"><h2>Otros años</h2><div class="chips">${otros.map(([m, g]) => `<a class="opcion pequena" href="#/ficha/${esc(m)}">${esc(g[0].anio_modelo)}</a>`).join("")}</div></section>` : ""}
      <section class="seccion"><h2>Fuentes</h2><p class="nota">Los números entre corchetes [1] de arriba llevan aquí.</p>${refs.lista()}</section>
    </div>`;
  }

  // ---------- Comparador ----------
  function ganadores(fila, gana) {
    if (!gana) return new Set();
    const cv = fila.map((d, i) => ({ d, i })).filter(x => typeof valor(x.d) === "number");
    if (cv.length < 2 || new Set(cv.map(x => x.d.unidad || "")).size > 1) return new Set();
    const nums = cv.map(x => x.d.valor), mejor = gana === "menor" ? Math.min(...nums) : Math.max(...nums);
    if (nums.every(n => n === mejor)) return new Set();
    return new Set(cv.filter(x => x.d.valor === mejor).map(x => x.i));
  }
  function pantallaComparar() {
    pintarBarra();
    const marcas = [...new Set(VS.map(v => v.marca))].sort();
    const opcionesCarro = marcas.map(m => `<optgroup label="${esc(m)}">${VS.filter(v => v.marca === m).map(v => `<option value="${esc(v.id)}">${esc(nombreVersion(v))}${enPausa(v) ? " (en pausa)" : ""}</option>`).join("")}</optgroup>`).join("");
    const vs = SEL.map(porId);
    const refs = crearReferencias(DATOS);
    const tabla = vs.length < 2 ? "" : `<div class="tarjeta desliza"><table class="tabla">
      <thead><tr><th scope="col"><span class="sr-only">Dato</span></th>${vs.map(v => `<th scope="col"><a href="#/ficha/${esc(v.modelo_id)}/${esc(v.id)}">${esc(nombreVersion(v))}</a>${enPausa(v) ? ' <span class="etiqueta-pausa">Pausa</span>' : ""}</th>`).join("")}</tr></thead>
      <tbody>${SECCIONES.map(([nombre, filas]) => `<tr class="seccion-fila"><th colspan="${vs.length + 1}" scope="colgroup">${esc(nombre)}</th></tr>` + filas.map(([t, campo, op, gana]) => {
        const f = vs.map(v => v[campo]); const g = ganadores(f, gana);
        return `<tr><th scope="row">${esc(t)}</th>${f.map((d, i) => `<td class="${g.has(i) ? "mejor" : ""}">${mostrarDato(d, op)}${refs.marca(d)}${g.has(i) ? '<span class="sr-only"> (el mejor)</span>' : ""}</td>`).join("")}</tr>`;
      }).join("")).join("")}</tbody></table></div>`;
    app.innerHTML = `<div class="contenedor pantalla">
      <div class="encabezado"><h1>Comparar</h1><p>Elige hasta 3 versiones. Lo mejor de cada fila sale en verde con un punto.</p></div>
      <div class="selectores">${[0, 1, 2].map(i => `<label class="selector">Carro ${i + 1}<select data-lugar="${i}"><option value="">Ninguno</option>${opcionesCarro}</select></label>`).join("")}</div>
      ${vs.length < 2 ? `<p class="aviso">${vs.length ? "Elige al menos otra versión." : "Elige 2 o 3 versiones arriba, o toca el botón de comparar en el top o en una ficha."}</p>` : ""}
      ${vs.some(enPausa) ? '<p class="aviso">Ojo: una de las versiones ya no se vende en agencia.</p>' : ""}
      ${tabla}
      ${vs.length ? '<button type="button" class="boton texto" data-accion="limpiar">Quitar todos</button>' : ""}
      ${vs.length >= 2 ? `<section class="seccion"><h2>Fuentes</h2>${refs.lista()}</section>` : ""}
    </div>`;
    app.querySelectorAll("select").forEach((s, i) => { s.value = SEL[i] || ""; });
    app.querySelector(".selectores").addEventListener("change", () => {
      SEL = [...new Set([...app.querySelectorAll("select")].map(s => s.value).filter(Boolean))];
      guardar("comparar", SEL); pintarMenu(); pantallaComparar();
    });
  }

  // ---------- Guardados ----------
  function pantallaGuardados() {
    pintarBarra();
    const vs = FAV.map(porId);
    app.innerHTML = `<div class="contenedor pantalla">
      <div class="encabezado"><h1>Guardados</h1><p>${vs.length ? "Los carros que marcaste con el corazón. Se guardan en este celular." : "Aún no guardas ningún carro. Toca el corazón en el top o en una ficha."}</p></div>
      ${vs.length ? `<div class="tarjeta grupo-marca">${vs.map(v => `<a class="modelo-fila" href="#/ficha/${esc(v.modelo_id)}/${esc(v.id)}"><span class="mini">${dibujo(v)}</span>
        <span><b>${esc(nombreVersion(v))}</b><span>${num(v.precio_lista_mxn) ? pesos(v.precio_lista_mxn.valor) : "Precio N/D"}${enPausa(v) ? " · en pausa" : ""}</span></span>${ICONOS.sig}</a>`).join("")}</div>
        <div class="fila-botones">${vs.length >= 2 ? '<button type="button" class="boton principal" data-accion="comparar-guardados">Comparar los primeros 3</button>' : ""}<button type="button" class="boton" data-accion="vaciar-guardados">Quitar todos</button></div>` : '<a class="boton principal" href="#/top">Ir a mi top</a>'}
    </div>`;
  }

  // ---------- Clics que se repiten en varias pantallas ----------
  document.addEventListener("click", e => {
    const ref = e.target.closest("a.ref");
    if (ref) { e.preventDefault(); document.getElementById(ref.dataset.ref)?.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    const atras = e.target.closest("[data-atras]");
    if (atras) { if (pasos > 0) history.back(); else location.hash = atras.dataset.atras; return; }
    const b = e.target.closest("[data-accion]");
    if (!b) return;
    const a = b.dataset.accion;
    if (a === "comparar") { alternarComparar(b.dataset.id); b.setAttribute("aria-pressed", SEL.includes(b.dataset.id)); }
    if (a === "guardar") { alternarGuardado(b.dataset.id); b.setAttribute("aria-pressed", FAV.includes(b.dataset.id)); }
    if (a === "borrar") { R = {}; guardarR(); toast("Respuestas borradas."); location.hash = "#/preguntas/1"; }
    if (a === "limpiar") { SEL = []; guardar("comparar", SEL); pintarMenu(); pantallaComparar(); }
    if (a === "comparar-versiones") { SEL = GRUPOS.get(b.dataset.mid).filter(v => !enPausa(v)).slice(0, MAX_COMPARAR).map(v => v.id); guardar("comparar", SEL); location.hash = "#/comparar"; }
    if (a === "comparar-guardados") { SEL = FAV.slice(0, MAX_COMPARAR); guardar("comparar", SEL); location.hash = "#/comparar"; }
    if (a === "vaciar-guardados") { FAV = []; guardar("guardados", FAV); pintarMenu(); pantallaGuardados(); }
  });

  // ---------- El "router": qué pantalla toca según el # ----------
  let pasos = -1;
  function mostrar() {
    pasos++;
    const [, ruta = "", a, b] = (location.hash || "#/").split("/").map(decodeURIComponent);
    const menuDe = { top: "top", comparar: "comparar", guardados: "guardados" };
    pintarMenu(menuDe[ruta] || "inicio");
    if (ruta === "preguntas") pantallaPregunta(Number(a) || 1);
    else if (ruta === "resumen") pantallaResumen();
    else if (ruta === "top") pantallaTop();
    else if (ruta === "catalogo") pantallaCatalogo(a);
    else if (ruta === "tipo") pantallaCatalogo("", a);
    else if (ruta === "ficha") pantallaFicha(a, b);
    else if (ruta === "comparar") pantallaComparar();
    else if (ruta === "guardados") pantallaGuardados();
    else pantallaInicio();
    document.title = (barra.querySelector(".titulo-barra")?.textContent || "Inicio") + " · Guía de carros MX";
    scrollTo(0, 0);
  }
  addEventListener("hashchange", mostrar);
  mostrar();
})();
