"""Prepare single, flat outline references for individual Boneman ImageGen paintings."""
import argparse
import json
import unicodedata
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from fontTools.ttLib import TTFont
from guides import ROOT, records

SIZE = 1254
OCCUPIED = 904

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("fonts", type=Path, help="Directory with the pinned JP/SC Black, Latin and symbol fonts")
    parser.add_argument("output", type=Path)
    parser.add_argument("--only", nargs="+", help="Recreate selected single-character references")
    args = parser.parse_args()
    folder = args.output / "guides"
    folder.mkdir(exist_ok=True, parents=True)
    bonus = ROOT / "public/fonts/roo-bonus-v10.json"
    original = json.loads(bonus.read_text())["glyphs"]["E"]
    x, y, width, height = (original[key] for key in ("x", "y", "width", "height"))
    with Image.open(bonus.with_suffix(".png")) as atlas:
        atlas.crop((x, y, x + width, y + height)).save(args.output / "bonus-style.png")
    files = {"jp":"jp.otf","sc":"sc.otf","latin":"latin.ttf","symbols":"symbols.ttf","arrows":"arrows.otf"}
    fonts = {key: ImageFont.truetype(str(args.fonts / filename), 940) for key, filename in files.items()}
    coverage = {key: set(TTFont(args.fonts / filename).getBestCmap()) for key, filename in files.items()}
    # Shape comparison for locale variants uses the same reference em as the shipped repertoire.
    rows = list(records(ImageFont.truetype(str(args.fonts / "jp.otf"), 177),
                        ImageFont.truetype(str(args.fonts / "sc.otf"), 177)))
    rows.sort(key=lambda row: (-row["count"], ord(row["char"]), row["region"]))
    for row in rows:
        char, region = row["char"], row["region"]
        ident = f"{region}-u{ord(char):04x}"
        row.update(id=ident, name=unicodedata.name(char))
        parent = unicodedata.normalize("NFD", char)
        if len(parent) == 2 and "A" <= parent[0] <= "Z" and unicodedata.combining(parent[1]):
            row["parent"] = parent[0]
        family = region if region in ("jp", "sc") else "jp" if ord(char) >= 0x3000 else "latin"
        if char == "⤓":
            family = "arrows"
        elif char == "⏱":
            family = "symbols"
        if ord(char) not in coverage[family]:
            raise ValueError(f"{family} has no {ident} character")
        if args.only and ident not in args.only:
            continue
        font = fonts[family]
        left, top, right, bottom = font.getbbox(char)
        mask = Image.new("L", (max(1, right-left), max(1, bottom-top)))
        ImageDraw.Draw(mask).text((-left, -top), char, font=font, fill=255)
        bbox = mask.getbbox()
        if not bbox:
            raise ValueError(f"Missing outline for {ident}")
        mask = mask.crop(bbox)
        scale = OCCUPIED / max(mask.size)
        mask = mask.resize((max(1, round(mask.width*scale)), max(1, round(mask.height*scale))), Image.Resampling.LANCZOS)
        guide = Image.new("L", (SIZE, SIZE), 255)
        guide.paste(0, ((SIZE-mask.width)//2, (SIZE-mask.height)//2,
                        (SIZE-mask.width)//2 + mask.width, (SIZE-mask.height)//2 + mask.height), mask)
        guide.save(folder / f"{ident}.png", optimize=True)
    (args.output / "repertoire.json").write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n")
    print(f"{len(rows)} separate character and regional outline references")

if __name__ == "__main__":
    main()
