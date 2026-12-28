# Parte data/carros.json (el archivo maestro, el que se edita) en dos para que la página cargue rápido:
#   data/indice.json            lo que ocupan el catálogo, el cuestionario y el top (solo valores, sin fuentes)
#   data/fichas/<modelo>.json   la ficha completa de cada modelo, con sus fuentes; se baja al abrir el carro
# Úsalo cada vez que cambies carros.json:  python3 herramientas/partir.py
import json, pathlib, shutil
raiz = pathlib.Path(__file__).resolve().parent.parent
d = json.loads((raiz / "data/carros.json").read_text())

# Campos que se usan fuera de la ficha (filtros, cuestionario, puntaje, orden, destacados).
CAMPOS = ["precio_lista_mxn", "carroceria", "pasajeros", "combustible", "potencia_hp", "torque", "transmision", "traccion",
          "aceleracion_0_100_s", "velocidad_max_kmh", "peso_kg", "rendimiento_combinado_kml", "rendimiento_ciudad_kml",
          "rendimiento_carretera_kml", "largo_mm", "alto_mm", "distancia_ejes_mm", "rines", "cajuela_l", "frenado_emergencia", "camara", "punto_ciego",
          "crucero_adaptativo", "carplay", "android_auto", "quemacocos", "vestiduras", "pantalla_pulg", "latin_ncap"]
BASE = ["id", "modelo_id", "marca", "modelo", "version", "anio_modelo", "estado", "foto"]

def compacto(x):
    if not isinstance(x, dict) or x.get("valor") in (None, "N/D"): return None
    assert not isinstance(x["valor"], (list, dict)), x
    return [x["valor"], x["unidad"]] if x.get("unidad") else x["valor"]

indice = {"actualizado": d["actualizado"], "nota": d.get("nota"), "n_fuentes": len(d["fuentes"]), "campos": CAMPOS,
          "versiones": [[{k: v[k] for k in BASE if k in v}, [compacto(v.get(c)) for c in CAMPOS]] for v in d["versiones"]]}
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
    desc = " · ".join(partes) + ". Ficha técnica con la fuente oficial de cada dato."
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
<p><a href="../index.html#/ficha/{e(mid)}">Ver la ficha completa de {e(nombre)}</a>: motor, consumo, medidas, seguridad y equipo, con la fuente oficial de cada dato.</p>{credito}</body></html>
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
