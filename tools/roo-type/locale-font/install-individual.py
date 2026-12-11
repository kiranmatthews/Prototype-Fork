"""Publish reviewed native font bitmaps and metrics. This step never paints a glyph."""
import argparse
import hashlib
import json
import shutil
from pathlib import Path
from guides import ROOT

METRICS = ROOT / "src/roo-type/individual-metrics.json"
PORTABLE = ROOT / "public/fonts/roo-locales/individual.json"
RUNTIME = ROOT / "art/roo-locale-font/runtime"
ART = ROOT / "art/roo-locale-font/individual"

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("packed", type=Path)
    parser.add_argument("ids", nargs="+", help="Visually reviewed individual character/region IDs")
    args = parser.parse_args()
    data = json.loads(METRICS.read_text()) if METRICS.exists() else {
        "version": 1, "cap": 512, "rows": ["counter", "bonus"], "columns": ["neutral", "left", "right"], "glyphs": {}}
    data["gutter"] = 2
    data["glyphFields"] = ["texture","width","height","left","top","advance","bytes","sha256"]
    data["bearingUnit"] = "cap height"
    renders = {}
    for ledger in (ART/"selected-renders.jsonl", ART/"renders.jsonl"):
        if ledger.is_file():
            for line in ledger.read_text().splitlines():
                row = json.loads(line)
                renders[(row["file"], row["sha256"])] = row
    review_path = ART / "approved.json"
    review = json.loads(review_path.read_text()) if review_path.is_file() else {}
    RUNTIME.mkdir(exist_ok=True)
    for ident in args.ids:
        rec = json.loads((args.packed/(ident+".json")).read_text())
        key = rec["region"] + "/" + rec["character"]
        files = [f"{palette}/{light}/{ident}.png" for palette in ("gold","bonus") for light in ("neutral","left","right")]
        if len(rec["sources"]) != len(files):
            raise ValueError(f"{ident} needs six paintings")
        for name, digest in zip(files, rec["sources"]):
            if (name, digest) not in renders or hashlib.sha256((ART/name).read_bytes()).hexdigest() != digest:
                raise ValueError(f"{ident} source paintings changed after packing")
        for suffix in ("", "-cap128", "-cap256"):
            name = rec["file"].replace(".webp", suffix+".webp")
            if not (RUNTIME/name).is_file():
                shutil.copyfile(args.packed/name, RUNTIME/name)
        texture = (RUNTIME/rec["file"]).read_bytes()
        data["glyphs"][key] = [rec["file"],rec["width"],rec["height"],rec["left"],rec["top"],rec["advance"],
                               len(texture),hashlib.sha256(texture).hexdigest()]
        review[ident] = {"sources":rec["sources"], "registration":rec["registration"]}
    data["glyphs"] = dict(sorted(data["glyphs"].items()))
    encoded = json.dumps(data, ensure_ascii=False, separators=(",", ":"))+"\n"
    METRICS.write_text(encoded)
    PORTABLE.write_text(encoded)
    review_path.write_text(json.dumps(dict(sorted(review.items())), indent=2)+"\n")
    selected = []
    for ident in sorted(review):
        files = [f"{palette}/{light}/{ident}.png" for palette in ("gold","bonus") for light in ("neutral","left","right")]
        if len(review[ident]["sources"]) != len(files):
            raise ValueError(f"{ident} has an incomplete source review")
        for name, digest in zip(files, review[ident]["sources"]):
            selected.append(renders[(name, digest)])
    (ART/"selected-renders.jsonl").write_text("".join(json.dumps(item, ensure_ascii=False, separators=(",", ":"))+"\n" for item in selected))
    wanted = {entry[0] for entry in data["glyphs"].values()}
    for ident in args.ids:
        for asset in RUNTIME.glob("painted-"+ident+"-*.webp"):
            canonical = asset.name.replace("-cap128", "").replace("-cap256", "")
            if canonical not in wanted:
                asset.unlink()
    print(f"Reviewed glyphs at {data['cap']} pixels per cap: {len(data['glyphs'])}")
if __name__ == "__main__":
    main()
