# Hace la versión chica de cada foto (img/fotos/m/<modelo>.jpg, 480x360) para las listas y el catálogo.
# Las fotos grandes (800x600) solo se cargan en la ficha. Uso: python3 herramientas/miniaturas.py
import pathlib
from PIL import Image
raiz = pathlib.Path(__file__).resolve().parent.parent / "img/fotos"
(raiz / "m").mkdir(exist_ok=True)
hechas = 0
for f in sorted(raiz.glob("*.jpg")):
    m = raiz / "m" / f.name
    if m.exists() and m.stat().st_mtime >= f.stat().st_mtime:
        continue
    im = Image.open(f).convert("RGB")
    im.thumbnail((480, 360), Image.LANCZOS)
    im.save(m, "JPEG", quality=74, optimize=True, progressive=True)
    hechas += 1
print(hechas, "miniaturas nuevas;", len(list((raiz / "m").glob("*.jpg"))), "en total")
