"""Pack loading titles from the actual 512-pixel gold frames used by the game."""
import argparse
import hashlib
import io
import json
import shutil
from pathlib import Path

from PIL import Image
from guides import BASE, MESSAGES, ROOT

ART = ROOT / "art/roo-locale-font/runtime"
METRICS = ROOT / "src/roo-type/individual-metrics.json"
PORTABLE = ROOT / "public/fonts/roo-locales/individual.json"
LANGUAGES = ("fr", "de", "es", "pt-BR", "ja", "zh-Hans")
GUTTER = 3


def frame(char, language, core, base_image, metadata, regional_keys):
    if char in core:
        glyph = core[char]
        x, y, width, height = (glyph[key] for key in ("x", "y", "width", "height"))
        return base_image.crop((x, y, x + width, y + height))
    first, other = ("sc", "jp") if language == "zh-Hans" else ("jp", "sc")
    for region in (first, "common", other):
        entry = metadata["glyphs"].get(region + "/" + char)
        if entry is None:
            continue
        # A regional counterpart can be paint-ready before the requested form.
        # Use it here only when the language does not have its own distinct outline.
        if region == other and first + "/" + char in regional_keys:
            return None
        name, width, height, _, _, _, size, digest = entry
        source = (ART / name).read_bytes()
        if len(source) != size or hashlib.sha256(source).hexdigest() != digest:
            raise ValueError(f"{name} disagrees with the approved art")
        with Image.open(io.BytesIO(source)) as strip:
            gutter = metadata["gutter"]
            if strip.size != (3 * (width + 2*gutter), 2 * (height + 2*gutter)):
                raise ValueError(f"{name} has unexpected cell dimensions")
            return strip.convert("RGBA").crop((gutter, gutter, gutter + width, gutter + height))
    return None


def pack_word(word, sources, language, directory):
    rects = {}
    x, y, line_height, width = GUTTER, GUTTER, 0, 0
    for char, image in sources.items():
        if x + image.width + GUTTER > 2048:
            x = GUTTER
            y += line_height + 2 * GUTTER
            line_height = 0
        rects[char] = [x, y, image.width, image.height]
        x += image.width + 2 * GUTTER
        line_height = max(line_height, image.height)
        width = max(width, x - GUTTER)
    atlas = Image.new("RGBA", (width, y + line_height + GUTTER))
    for char, image in sources.items():
        atlas.paste(image, tuple(rects[char][:2]))
    encoded = io.BytesIO()
    atlas.save(encoded, format="WEBP", lossless=True, exact=True, method=5)
    encoded.seek(0)
    with Image.open(encoded) as decoded:
        if decoded.convert("RGBA").tobytes() != atlas.tobytes():
            raise ValueError(f"{word} lost source pixels")
    payload = encoded.getvalue()
    digest = hashlib.sha256(payload).hexdigest()
    name = f"painted-loading-{language.lower()}-{digest[:12]}.webp"
    (directory / name).write_bytes(payload)
    return dict(language=language, file=name, width=atlas.width, height=atlas.height,
                rects=[rects[c] for c in word], bytes=len(payload), sha256=digest)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--install", nargs="+", choices=LANGUAGES, help="Install these reviewed word textures")
    args = parser.parse_args()
    args.output.mkdir(exist_ok=True, parents=True)
    metadata = json.loads(METRICS.read_text())
    core = json.loads(BASE.read_text())["glyphs"]
    regional_keys = json.loads((ROOT / "src/roo-type/locale-metrics.json").read_text())["glyphs"]
    base_image = Image.open(BASE.with_suffix(".png")).convert("RGBA")
    words = {}
    for language in args.install or LANGUAGES:
        word = json.loads((MESSAGES / (language + ".json")).read_text())["LOADING"].upper()
        if all(char in core for char in word):
            continue
        sources = {c: frame(c, language, core, base_image, metadata, regional_keys) for c in dict.fromkeys(word)}
        missing = [c for c, image in sources.items() if image is None]
        if missing:
            message = f"{language} {word} is waiting for {', '.join(missing)}"
            if args.install:
                raise ValueError(message)
            print(message)
            continue
        words[word] = pack_word(word, sources, language, args.output)
        print(f"{language} {word}: {words[word]['bytes']} exact texture bytes")
    (args.output / "loading-words.json").write_text(json.dumps(words, ensure_ascii=False, indent=2) + "\n")
    if args.install:
        installed = metadata.setdefault("loadingWords", {})
        for text, item in words.items():
            for old in [key for key, value in installed.items() if value["language"] == item["language"]]:
                del installed[old]
            shutil.copyfile(args.output / item["file"], ART / item["file"])
            installed[text] = item
        encoded = json.dumps(metadata, ensure_ascii=False, separators=(",", ":")) + "\n"
        METRICS.write_text(encoded)
        PORTABLE.write_text(encoded)


if __name__ == "__main__":
    main()
