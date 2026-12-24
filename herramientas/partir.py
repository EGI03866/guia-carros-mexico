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
          "rendimiento_carretera_kml", "largo_mm", "cajuela_l", "frenado_emergencia", "camara", "punto_ciego",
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
