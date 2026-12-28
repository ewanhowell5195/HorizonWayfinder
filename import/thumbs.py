import json
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools" / "map"))
import pretty_json

SPHERES = ROOT / "public" / "photospheres"
OUT = SPHERES / "thumbs"
CACHE = ROOT / "import" / "thumbs"
MIDS = SPHERES / "mid"
CELL = (128, 64)
COLUMNS = 32
QUALITY = 70
MID = (1024, 512)
MID_QUALITY = 60


def shrink(path):
    with Image.open(path) as image:
        return image.convert("RGB").resize(CELL, Image.Resampling.BOX).tobytes()


def middle(path):
    with Image.open(path) as image:
        image.convert("RGB").resize(MID, Image.Resampling.LANCZOS).save(MIDS / path.name, quality=MID_QUALITY)


def cells(game):
    listing = CACHE / f"{game}.json"
    sheet = CACHE / f"{game}.png"
    if not listing.exists() or not sheet.exists():
        return {}
    cached = json.loads(listing.read_text("utf-8"))
    if not isinstance(cached, dict) or cached["cell"] != list(CELL):
        return {}
    names = cached["names"]
    with Image.open(sheet) as image:
        image = image.convert("RGB")
        found = {}
        for n, name in enumerate(names):
            x, y = n % COLUMNS * CELL[0], n // COLUMNS * CELL[1]
            found[name] = image.crop((x, y, x + CELL[0], y + CELL[1])).tobytes()
        return found


def main():
    index = json.loads((SPHERES / "photospheres.json").read_text("utf-8"))
    OUT.mkdir(exist_ok=True)
    CACHE.mkdir(exist_ok=True)
    MIDS.mkdir(exist_ok=True)
    listing = {"cell": list(CELL), "columns": COLUMNS, "games": {}}
    everything = {name for spheres in index.values() for name in spheres}
    for stale in MIDS.glob("*.avif"):
        if stale.stem not in everything:
            stale.unlink()
    with ProcessPoolExecutor() as workers:
        missing = [SPHERES / f"{name}.avif" for name in sorted(everything) if not (MIDS / f"{name}.avif").exists()]
        list(workers.map(middle, missing, chunksize=4))
        print(f"{len(missing)} new mids")
        for game, spheres in index.items():
            names = sorted(spheres)
            found = cells(game)
            missing = [name for name in names if name not in found]
            for name, pixels in zip(missing, workers.map(shrink, [SPHERES / f"{name}.avif" for name in missing], chunksize=4)):
                found[name] = pixels
            rows = (len(names) + COLUMNS - 1) // COLUMNS
            sheet = Image.new("RGB", (COLUMNS * CELL[0], rows * CELL[1]))
            for n, name in enumerate(names):
                sheet.paste(Image.frombytes("RGB", CELL, found[name]), (n % COLUMNS * CELL[0], n // COLUMNS * CELL[1]))
            sheet.save(CACHE / f"{game}.png")
            (CACHE / f"{game}.json").write_text(json.dumps({"cell": list(CELL), "names": names}), "utf-8")
            sheet.save(OUT / f"{game}.avif", quality=QUALITY)
            listing["games"][game] = names
            print(f"{game}: {len(names)} thumbs, {len(missing)} new")
    (OUT / "thumbs.json").write_text(pretty_json.text(listing), encoding="utf8", newline="\n")


if __name__ == "__main__":
    main()
