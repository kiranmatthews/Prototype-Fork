"""Archive one ImageGen result verbatim and record its identity and source resolution."""
import argparse
import hashlib
import json
import os
import re
import tempfile
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
ART = ROOT / "art/roo-locale-font/individual"

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("record", type=Path, help="JSON with one glyph, region, palette, lighting, prompt and references")
    parser.add_argument("source", type=Path)
    args = parser.parse_args()
    item = json.loads(args.record.read_text())
    char = item["character"]
    if len(char) != 1 or item["region"] not in ("common", "jp", "sc"):
        raise ValueError("Each input must name exactly one Unicode character and its regional form")
    if item["palette"] not in ("gold", "bonus") or item["lighting"] not in ("neutral", "left", "right"):
        raise ValueError("Unknown palette or lighting state")
    size = Image.open(args.source).size
    if size[0] != size[1] or size[0] < 1254:
        raise ValueError(f"Generated source {size} must match the square original masters at 1254 pixels or larger")
    if not re.fullmatch(r"[\w.-]+", args.source.name):
        raise ValueError("Invalid generated filename")
    out = ART / item["palette"] / item["lighting"] / f"{item['region']}-u{ord(char):04x}.png"
    out.parent.mkdir(exist_ok=True, parents=True)
    data = args.source.read_bytes()
    # Publish complete bytes atomically when two individual jobs finish close together.
    with tempfile.NamedTemporaryFile(dir=out.parent, prefix=".painting-", delete=False) as candidate:
        candidate.write(data)
        os.fchmod(candidate.fileno(), 0o644)
    try:
        os.link(candidate.name, out)
    except FileExistsError:
        if out.read_bytes() != data:
            raise ValueError(f"Another candidate already occupies {out}")
    finally:
        os.unlink(candidate.name)
    item.update(file=str(out.relative_to(ART)), size=list(size), source=args.source.name,
                sha256=hashlib.sha256(data).hexdigest())
    with (ART / "renders.jsonl").open("a") as manifest:
        manifest.write(json.dumps(item, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f"{item['file']} · {size[0]}×{size[1]}")
if __name__ == "__main__":
    main()
