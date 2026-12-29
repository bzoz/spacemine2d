"""Buduje grę do jednego pliku: build/spacemine2d.html (i build/sim.js do testów w node).

    python tools/buduj.py            strona i, gdy trzeba, symulacja
Potrzebne obok: ../spacemine (symulacja i dane; repo prywatne) i ../emsdk.
Wynik zawiera dane z ../spacemine, więc build/ nie idzie do repo.
"""
import json
import os
import re
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

TU = Path(__file__).resolve().parent.parent
GRA = TU.parent / "spacemine"
SDK = TU.parent / "emsdk"
EM = str(SDK / "upstream/emscripten/em++.exe")
B = TU / "build"
FLAGI = ["-std=c++20", "-O2", "-fwasm-exceptions", f"-I{GRA / 'sim/include'}"]
STATKI = ["empty_ship", "stage_stage4", "stage_build"]
ENV = dict(os.environ, EM_CONFIG=str(SDK / ".emscripten"))

sys.path.insert(0, str(GRA / "tools"))
import jsonc  # noqa: E402


def em(*args):
    r = subprocess.run([EM, *map(str, args)], env=ENV, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if r.returncode:
        sys.exit(r.stderr[-6000:])


def dane():
    """Pliki danych bez komentarzy, geometrii modeli i odstępów."""
    cel = B / "data"
    pliki = [*(GRA / "data/modules").glob("*.json"), *(GRA / "data/hulls").glob("*.json"),
             *[GRA / f"data/ships/{s}.json" for s in STATKI], *[GRA / f"data/{n}.json" for n in ("faults", "items")]]
    zmiana = False
    for p in pliki:
        w = cel / p.relative_to(GRA / "data")
        if w.exists() and w.stat().st_mtime >= p.stat().st_mtime:
            continue
        d = jsonc.load(str(p))
        d.pop("_comment", None)
        w.parent.mkdir(parents=True, exist_ok=True)
        w.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        zmiana = True
    return zmiana


def main():
    t0 = time.time()
    (B / "obj").mkdir(parents=True, exist_ok=True)
    nagl = max(p.stat().st_mtime for p in (GRA / "sim/include").rglob("*.h"))
    prace = []
    for src in [*(GRA / "sim/src").glob("*.cpp"), TU / "src/most.cpp"]:
        o = B / "obj" / (src.stem + ".o")
        if not o.exists() or o.stat().st_mtime < max(src.stat().st_mtime, nagl):
            prace.append((src, o))
    with ThreadPoolExecutor(8) as pula:
        list(pula.map(lambda p: em(*FLAGI, "-c", p[0], "-o", p[1]), prace))
    if dane() or prace or not (B / "sim.js").exists():
        em(*sorted((B / "obj").glob("*.o")), "-O2", "-fwasm-exceptions", "-sSINGLE_FILE=1", "-sMODULARIZE=1",
           "-sEXPORT_NAME=SpacemineSim", "-sENVIRONMENT=web,node", "-sALLOW_MEMORY_GROWTH=1", "-sSTACK_SIZE=2097152",
           "-sEXPORTED_RUNTIME_METHODS=ccall,cwrap,HEAPF64", f"--embed-file={B / 'data'}@/data", "-o", B / "sim.js")
    html = TU / "src/index.html"
    if html.exists():
        s = html.read_text(encoding="utf-8")
        s = re.sub(r'<link rel="stylesheet" href="(.+?)">', lambda m: "<style>\n" + (TU / "src" / m[1]).read_text(encoding="utf-8") + "</style>", s)

        def skrypt(m):
            p = B / "sim.js" if m[1] == "sim.js" else TU / "src" / m[1]
            return "<script>\n" + p.read_text(encoding="utf-8").replace("</script", "<\\/script") + "\n</script>"
        s = re.sub(r'<script src="(.+?)"></script>', skrypt, s)
        (B / os.environ.get("PLIK", "spacemine2d.html")).write_text(s, encoding="utf-8")
        print("build/spacemine2d.html", round(len(s) / 1e6, 1), "MB")
    print(f"{len(prace)} plików C++, {time.time() - t0:.0f} s")


main()
