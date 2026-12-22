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
  // No son fotos: son siluetas genéricas. Cuando un carro tenga foto con licencia libre
  // (campo "foto" en el JSON), se usa la foto con su crédito.
  const llanta = (x, r = 14) => `<circle cx="${x}" cy="78" r="${r}" class="llanta"/><circle cx="${x}" cy="78" r="${r * 0.45}" class="rin"/>`;
  const vidrio = d => `<path d="${d}" class="vidrio"/>`;
  const SILUETAS = {
    Coupé: `<path d="M14 72Q16 60 46 57L94 41Q108 35 126 35L144 35Q164 37 196 53L218 57Q228 61 228 72L228 78L14 78Z" class="cuerpo-carro"/>${vidrio("M102 53L110 43Q115 40 124 40L126 53ZM132 40L143 40Q156 42 176 53L132 53Z")}${llanta(62)}${llanta(184)}`,
    Convertible: `<path d="M12 72Q14 58 44 55L96 52L104 38L108 39L102 52L196 52L216 56Q228 60 228 72L228 78L12 78Z" class="cuerpo-carro"/><path d="M128 52Q130 42 140 42L150 42Q156 43 156 52Z" class="cuerpo-carro"/>${llanta(60)}${llanta(184)}`,
    Sedán: `<path d="M10 72Q12 58 40 54L72 52L92 33Q99 28 120 28L150 28Q166 29 180 48L212 52Q230 56 230 70L230 78L10 78Z" class="cuerpo-carro"/>${vidrio("M98 49L106 38Q110 33 120 33L122 49ZM128 33L148 33Q160 34 170 49L128 49Z")}${llanta(58)}${llanta(186)}`,
    Hatchback: `<path d="M18 72Q20 56 46 52L78 31Q88 26 120 26L176 26Q188 27 192 38L198 52Q210 56 210 70L210 78L18 78Z" class="cuerpo-carro"/>${vidrio("M86 48L98 35Q103 31 116 31L118 48ZM124 31L172 31Q181 32 184 40L186 48L124 48Z")}${llanta(60)}${llanta(172)}`,
    SUV: `<path d="M12 74Q12 52 38 48L64 24Q70 18 88 18L190 18Q204 18 210 30L218 48Q232 52 232 68L232 78L12 78Z" class="cuerpo-carro"/>${vidrio("M72 46L88 27Q92 23 102 23L122 23L122 46ZM128 23L186 23Q197 23 201 32L207 46L128 46Z")}${llanta(60, 16)}${llanta(186, 16)}`,
    Pickup: `<path d="M10 74Q10 52 36 48L60 24Q66 19 82 19L130 19L130 48L232 48L232 78L10 78Z" class="cuerpo-carro"/>${vidrio("M68 46L84 26Q88 23 96 23L124 23L124 46Z")}${llanta(58, 16)}${llanta(188, 16)}`,
    Van: `<path d="M14 74Q14 40 34 26Q44 18 64 18L214 18Q228 18 228 32L228 78L14 78Z" class="cuerpo-carro"/>${vidrio("M40 44Q44 30 56 26L84 26L84 44ZM92 26L140 26L140 44L92 44ZM148 26L196 26L196 44L148 44Z")}${llanta(58, 15)}${llanta(190, 15)}`,
  };
  const dibujo = v => `<svg viewBox="0 0 240 96" role="img" aria-label="Dibujo de referencia, no es foto del carro">${SILUETAS[valor(v?.carroceria)] || SILUETAS.Sedán}</svg>`;
  // Dibujo grande del inicio: un sedán con luz de arriba a la izquierda.
  const HERO = `<svg class="hero-carro" viewBox="0 0 600 210" aria-hidden="true">
    <defs>
      <linearGradient id="hc-cuerpo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef1f5"/><stop offset="1" stop-color="#8e9aab"/></linearGradient>
      <linearGradient id="hc-vidrio" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5d7290"/><stop offset="1" stop-color="#1a2638"/></linearGradient>
    </defs>
    <ellipse cx="305" cy="196" rx="272" ry="9" fill="#000" opacity=".38"/>
    <path d="M40 150Q38 128 70 120L150 112Q190 80 228 64Q252 56 300 56L360 56Q400 58 440 84L470 104L530 112Q566 118 568 140L568 156Q568 162 560 162L500 162A40 40 0 0 0 420 162L200 162A40 40 0 0 0 120 162L50 162Q40 162 40 150Z" fill="url(#hc-cuerpo)"/>
    <path d="M44 146L560 140L566 156Q566 162 560 162L500 162A40 40 0 0 0 420 162L200 162A40 40 0 0 0 120 162L50 162Q42 160 44 146Z" fill="#6f7c8f" opacity=".55"/>
    <path d="M170 112Q202 86 238 72Q258 66 296 66L300 66L300 112Z" fill="url(#hc-vidrio)"/>
    <path d="M310 66L356 66Q392 68 428 98L436 112L310 112Z" fill="url(#hc-vidrio)"/>
    <path d="M72 126L540 120" stroke="#fff" stroke-width="2" opacity=".7"/>
    <path d="M534 116Q556 118 562 128L540 128Z" fill="#fff" opacity=".9"/>
    <path d="M42 128L60 126L58 136L42 138Z" fill="#c8102e"/>
    ${[160, 460].map(x => `<circle cx="${x}" cy="162" r="34" fill="#0d1520"/><circle cx="${x}" cy="162" r="21" fill="#9aa6b6"/><circle cx="${x}" cy="162" r="7" fill="#3b4656"/>`).join("")}
  </svg>`;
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
