# Parte data/carros.json (el archivo maestro, el que se edita) en dos para que la página cargue rápido:
#   data/indice.json            lo que ocupan el catálogo, el cuestionario y el top (solo valores, sin fuentes)
#   data/fichas/<modelo>.json   la ficha completa de cada modelo, con sus fuentes; se baja al abrir el carro
# Úsalo cada vez que cambies carros.json:  python3 herramientas/partir.py
import json, pathlib, re, shutil
raiz = pathlib.Path(__file__).resolve().parent.parent
d = json.loads((raiz / "data/carros.json").read_text())

# Campos que se usan fuera de la ficha (filtros, cuestionario, puntaje, orden, destacados).
CAMPOS = ["precio_lista_mxn", "carroceria", "pasajeros", "combustible", "potencia_hp", "torque", "transmision", "traccion",
          "aceleracion_0_100_s", "velocidad_max_kmh", "peso_kg", "rendimiento_combinado_kml", "rendimiento_ciudad_kml",
          "rendimiento_carretera_kml", "largo_mm", "alto_mm", "distancia_ejes_mm", "rines", "cajuela_l", "frenado_emergencia", "camara", "punto_ciego",
          "crucero_adaptativo", "carplay", "android_auto", "quemacocos", "vestiduras", "pantalla_pulg", "latin_ncap",
          "latin_ncap_parecido", "bolsas_aire", "cajuela_metodo", "autonomia_km", "autonomia_electrica_km", "autonomia_norma", "consumo_kwh_100km", "bateria_kwh",
          "cajuela_2a_l", "cajuela_3a_l", "carga_util_kg", "arrastre_kg", "rendimiento_modo", "precio_minimo_mxn",
          "precio_promo", "promo_condicion", "promo_vence", "precio_contado", "servicio_anual_mxn", "carroceria_detalle", "autonomia_texto"]
BASE = ["id", "modelo_id", "marca", "modelo", "version", "anio_modelo", "estado", "foto"]

# ---------- Validación ----------
# 1) Rangos: si una cifra es imposible para esa carrocería, el script se detiene y no genera nada.
#    La corrección va en carros.json: el dato bueno con su fuente, o N/D con una nota si la fuente trae el error.
# 2) Hermanas: avisa (sin detenerse) si una versión se aleja más de 15% de las demás del mismo modelo.
#    Muchas diferencias son reales (caja larga, híbrido con tanque chico); las ya revisadas van en REVISADAS.
RANGOS = {  # campo: {carrocería: (mínimo, máximo)}; "*" es para las demás
    "largo_mm": {"*": (3300, 5900), "Pickup": (4400, 7000), "Van": (4100, 7500)},
    "ancho_mm": {"*": (1550, 2500), "Van": (1650, 2800)},
    "alto_mm": {"*": (1100, 1650), "SUV": (1400, 2150), "Pickup": (1550, 2400), "Van": (1650, 3000)},
    "distancia_ejes_mm": {"*": (2200, 3600), "Pickup": (2700, 4500), "Van": (2600, 4600)},
    "peso_kg": {"*": (750, 3300), "Pickup": (1200, 5000), "SUV": (950, 4700), "Van": (1100, 5500)},
    "potencia_hp": {"*": (60, 1300)}, "aceleracion_0_100_s": {"*": (1.8, 20)}, "velocidad_max_kmh": {"*": (80, 420)},
    "rendimiento_combinado_kml": {"*": (4, 40)}, "rendimiento_ciudad_kml": {"*": (3.5, 40)}, "rendimiento_carretera_kml": {"*": (5, 45)},
    "tanque_l": {"*": (25, 140)}, "cajuela_l": {"*": (80, 3000), "Van": (150, 20000)}, "pasajeros": {"*": (2, 9), "Van": (2, 20)},
    "pantalla_pulg": {"*": (4, 60)}, "precio_lista_mxn": {"*": (180000, 20000000)},
    "autonomia_km": {"*": (100, 900)}, "autonomia_electrica_km": {"*": (20, 250)}, "bateria_kwh": {"*": (5, 230)},
    "carga_ac_kw": {"*": (2, 23)}, "carga_dc_kw": {"*": (15, 500)}, "consumo_kwh_100km": {"*": (8, 45)},
    "cajuela_2a_l": {"*": (150, 3000)}, "cajuela_3a_l": {"*": (80, 1500)}, "carga_util_kg": {"*": (400, 3600)}, "arrastre_kg": {"*": (300, 12000)}, "precio_desde_mxn": {"*": (180000, 20000000)},
}
HERMANAS = ["largo_mm", "ancho_mm", "alto_mm", "distancia_ejes_mm", "peso_kg", "tanque_l"]
REVISADAS = {  # (modelo, campo): por qué la diferencia es real
    ("chevrolet-silverado-2026", "distancia_ejes_mm"): "doble cabina y cabina regular",
    ("ford-transit-2027", "alto_mm"): "techo bajo", ("ford-transit-2027", "tanque_l"): "gasolina y diésel",
    ("ford-f-150-2026", "tanque_l"): "la híbrida lleva tanque chico", ("ford-lobo-2026", "tanque_l"): "la híbrida lleva tanque chico",
    ("ford-e-transit-2026", "alto_mm"): "techo bajo", ("ford-e-transit-2027", "alto_mm"): "techo bajo",
    ("vw-crafter-cargo-2025", "distancia_ejes_mm"): "chasis mediano", ("vw-crafter-cargo-2026", "distancia_ejes_mm"): "chasis mediano",
    ("range-rover", "tanque_l"): "así lo publica la marca, según el motor",
    ("bmw-serie3-2026", "tanque_l"): "híbrido conectable", ("bmw-x3-2027", "tanque_l"): "híbrido conectable", ("bmw-x5-2026", "tanque_l"): "híbrido conectable",
    ("cupra-formentor-2027", "tanque_l"): "híbrido conectable", ("cupra-terramar-2027", "tanque_l"): "híbrido conectable",
}
def validar(versiones):
    import statistics
    n = lambda v, c: (v.get(c) or {}).get("valor") if isinstance((v.get(c) or {}).get("valor"), (int, float)) else None
    malos, avisos, grupos = [], [], {}
    for v in versiones:
        grupos.setdefault(v["modelo_id"], []).append(v)
        forma = v["carroceria"]["valor"]
        for c, r in RANGOS.items():
            x, (a, b) = n(v, c), r.get(forma, r["*"])
            if x is not None and not a <= x <= b: malos.append(f'{v["id"]}: {c} = {x} (para {forma} debe ir de {a} a {b})')
        if n(v, "largo_mm") and n(v, "distancia_ejes_mm") and not .5 <= n(v, "distancia_ejes_mm") / n(v, "largo_mm") <= .75:
            malos.append(f'{v["id"]}: distancia entre ejes {n(v, "distancia_ejes_mm")} no cuadra con largo {n(v, "largo_mm")}')
    for mid, vs in grupos.items():
        for c in HERMANAS:
            xs = [n(v, c) for v in vs if n(v, c)]
            if len(xs) < 2 or (mid, c) in REVISADAS: continue
            med = statistics.median(xs)
            avisos += [f'{v["id"]}: {c} = {n(v, c)}, sus hermanas andan en {med:g}' for v in vs if n(v, c) and abs(n(v, c) / med - 1) > .15]
    # La cajuela con la 3ª fila en uso no puede ser más grande que con esa fila abatida.
    malos += [f'{v["id"]}: cajuela con 3ª fila en uso mayor que con la fila abatida' for v in versiones if n(v, "cajuela_3a_l") and n(v, "cajuela_2a_l") and n(v, "cajuela_3a_l") >= n(v, "cajuela_2a_l")]
    return malos, avisos
malos, avisos = validar(d["versiones"])
for a in avisos: print("REVISA", a)
if malos:
    print("\n".join("FUERA DE RANGO " + m for m in malos)); raise SystemExit("No se generó nada: corrige data/carros.json.")
print("Validación: 0 fuera de rango,", len(avisos), "por revisar")

def compacto(x):
    if not isinstance(x, dict) or x.get("valor") in (None, "N/D"): return None
    assert not isinstance(x["valor"], (list, dict)), x
    return [x["valor"], x["unidad"]] if x.get("unidad") else x["valor"]

# Versiones sin precio: el más bajo que sí se conoce (el «desde» de la marca o el de otra versión del mismo modelo).
# Sirve para no sugerir como «por confirmar» algo que claramente rebasa el presupuesto. No se enseña como su precio.
def minimos(versiones):
    val = lambda v, c: (v.get(c) or {}).get("valor") if isinstance((v.get(c) or {}).get("valor"), (int, float)) else None
    por = {}
    for v in versiones: por.setdefault((v["marca"], v["modelo"]), []).append(v)
    out = {}
    for vs in por.values():
        for v in vs:
            if val(v, "precio_lista_mxn"): continue
            ps = [p for p in ([val(v, "precio_desde_mxn")] if val(v, "precio_desde_mxn") else [val(o, "precio_lista_mxn") for o in vs]) if p]
            if ps: out[v["id"]] = {"valor": min(ps)}
    return out
MINIMOS = minimos(d["versiones"])
TIPOS = ["Marca México", "Distribuidor", "EE. UU.", "Marca, otro país", "Prensa", "Latin NCAP"]
raros = {f["tipo"] for f in d["fuentes"].values()} - set(TIPOS)
if raros: raise SystemExit(f"Tipo de fuente sin nombre: {raros}")
val = lambda v, c: (v.get(c) or {}).get("valor") if (v.get(c) or {}).get("valor") != "N/D" else None
# Fechas: el día se cuenta en Sonora, no en UTC, y la fecha de la portada sale de las fuentes, no se escribe a mano.
from datetime import datetime
from zoneinfo import ZoneInfo
hoy = datetime.now(ZoneInfo("America/Hermosillo")).date().isoformat()
futuras = [k for k, f in d["fuentes"].items() if (f.get("consultado") or "") > hoy]
if futuras: raise SystemExit(f"Fuentes con fecha de mañana (¿se anotó en UTC?): {futuras[:5]}")
fechas = sorted({d["fuentes"][v["precio_lista_mxn"]["fuente"]]["consultado"] for v in d["versiones"] if val(v, "precio_lista_mxn") and v.get("estado") != "en_pausa"})
d["actualizado"] = fechas[-1]
# Promociones: siempre por debajo del precio de lista y con condición y fecha.
for v in d["versiones"]:
    p = val(v, "precio_promo")
    if p and not (p < val(v, "precio_lista_mxn") and val(v, "promo_condicion") and re.search(r"\d{4}-\d\d-\d\d", val(v, "promo_vence") or "")): raise SystemExit(f'{v["id"]}: promoción incompleta o más cara que el precio de lista')
indice = {"actualizado": d["actualizado"], "precios_fechas": [fechas[0], fechas[-1]], "nota": d.get("nota"), "n_fuentes": len(d["fuentes"]),
          "tipos_fuente": {t: sum(f["tipo"] == t for f in d["fuentes"].values()) for t in TIPOS if any(f["tipo"] == t for f in d["fuentes"].values())}, "campos": CAMPOS,
          "versiones": [[{k: v[k] for k in BASE if k in v}, [compacto(MINIMOS.get(v["id"]) if c == "precio_minimo_mxn" else v.get(c)) for c in CAMPOS]] for v in d["versiones"]]}
(raiz / "data/indice.json").write_text(json.dumps(indice, ensure_ascii=False, separators=(",", ":")))

carpeta = raiz / "data/fichas"
shutil.rmtree(carpeta, ignore_errors=True); carpeta.mkdir()
modelos = {}
for v in d["versiones"]: modelos.setdefault(v["modelo_id"], []).append(v)
for mid, vs in modelos.items():
    usadas = {x["fuente"] for v in vs for x in v.values() if isinstance(x, dict) and x.get("fuente")} | {c for v in vs for c in v.get("estado_fuente", [])}
    ficha = {"versiones": vs, "fuentes": {c: d["fuentes"][c] for c in sorted(usadas) if c in d["fuentes"]}}
    (carpeta / f"{mid}.json").write_text(json.dumps(ficha, ensure_ascii=False, separators=(",", ":")))
print("indice.json", (raiz / "data/indice.json").stat().st_size, "bytes;", len(modelos), "fichas")

# ---------- Páginas para compartir ----------
# WhatsApp, Facebook y X no corren JavaScript: leen unas etiquetas (Open Graph) del HTML para armar
# la tarjeta con foto y título. Como todo vive en index.html con "#", cada modelo tiene aquí una página
# chica, c/<modelo>.html, con su foto, nombre y precio, que te manda a la ficha en cuanto abre.
# Si la página cambia de dirección, cambia SITIO (debe terminar en "/").
import html as _h
SITIO = "https://egi03866.github.io/guia-carros-mexico/"
POR_DEFECTO = "img/compartir.jpg"
e = lambda s: _h.escape(str(s), quote=True)
precio = lambda v: (v.get("precio_lista_mxn") or {}).get("valor")
c = raiz / "c"
shutil.rmtree(c, ignore_errors=True); c.mkdir()
for mid, vs in modelos.items():
    v0 = vs[0]
    nombre = f'{v0["marca"]} {v0["modelo"]} {v0["anio_modelo"]}'
    venta = [v for v in vs if v.get("estado") != "en_pausa"]
    ps = [p for p in (precio(v) for v in venta) if isinstance(p, (int, float))]
    partes = []
    if not venta: partes.append("Ya no se vende en agencia")
    elif ps: partes.append(f"Desde ${min(ps):,.0f} de lista")
    partes.append(f'{len(vs)} versi{"ón" if len(vs) == 1 else "ones"}')
    desc = " · ".join(partes) + ". Ficha técnica con la fuente de cada dato."
    foto = next((v["foto"] for v in vs if v.get("foto")), None)
    img = SITIO + (foto["url"] if foto else POR_DEFECTO)
    url = f"{SITIO}c/{mid}.html"
    credito = f'<p>Foto: {e(foto["autor"])}, {e(foto["licencia"])}.</p>' if foto else ""
    # Texto real para quien abre la página sin JavaScript (buscadores, lectores): versiones con su precio.
    versiones = "".join(f'<li>{e(v.get("version") or "")}: {f"${precio(v):,.0f}" if isinstance(precio(v), (int, float)) else "N/D"}{" (en pausa)" if v.get("estado") == "en_pausa" else ""}</li>' for v in vs)
    (c / f"{mid}.html").write_text(f"""<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(nombre)} · Guía de carros MX</title>
<meta name="description" content="{e(desc)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Guía de carros MX"><meta property="og:locale" content="es_MX">
<meta property="og:title" content="{e(nombre)}"><meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{e(url)}"><meta property="og:image" content="{e(img)}"><meta property="og:image:alt" content="{e(nombre)}">
<meta name="twitter:card" content="summary_large_image"><link rel="canonical" href="{e(url)}">
<script>var v=new URLSearchParams(location.search).get("v");location.replace("../index.html#/ficha/{e(mid)}"+(v?"/"+encodeURIComponent(v):""));</script>
</head><body style="font-family:sans-serif;padding:24px;max-width:720px;margin:auto;line-height:1.5">
<h1>{e(nombre)}</h1><p>{e(desc)}</p>
<h2>Versiones y precio de lista</h2><ul>{versiones}</ul>
<p><a href="../index.html#/ficha/{e(mid)}">Ver la ficha completa de {e(nombre)}</a>: motor, consumo, medidas, seguridad y equipo, con la fuente de cada dato.</p>{credito}</body></html>
""")
print(len(modelos), "páginas para compartir en c/")

# ---------- Para buscadores ----------
# sitemap.xml: la lista de páginas que Google debe conocer (portada + una por modelo).
# No va robots.txt: en GitHub Pages de proyecto Google solo lo lee en la raíz del dominio, no en /guia-carros-mexico/.
# El sitemap se da de alta a mano en Google Search Console.
fecha = d["actualizado"]
urls = [SITIO] + [f"{SITIO}c/{mid}.html" for mid in modelos]
(raiz / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + "".join(f"<url><loc>{e(u)}</loc><lastmod>{fecha}</lastmod></url>\n" for u in urls) + "</urlset>\n")
print(len(urls), "direcciones en sitemap.xml")
