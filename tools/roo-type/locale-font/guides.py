"""Make position-locked ImageGen guides from the game's copy and regional Black outlines."""
import argparse
import hashlib
import json
import unicodedata
from collections import Counter
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[3]
MESSAGES = ROOT / "src/i18n/messages"
SPEECH = ROOT / "public/characters/storm-head/dialogue.json"
BASE = ROOT / "public/fonts/roo-counter-v10.json"
NATIVE_NAMES = "English 日本語 Français Deutsch Español Português (Brasil) 한국어 简体中文"
# Include productive upper-case letters and punctuation, even when a particular translation
# currently uses their lower-case forms. Roo has always set Latin display copy in capitals.
WESTERN = "ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÑÒÓÔÕÖØŒÙÚÛÜÝŸẞªº¡¿«»‹›‘’“”„–—…·×∞←↑→↓↗⏱⤓◀▶●○＋#=<>[]|~@*_$°²³½¾"
CELL, SIDE = 240, 5

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def font_ink(font, char, cell=CELL):
    canvas = Image.new("L", (cell, cell))
    l, t, r, b = font.getbbox(char)
    ImageDraw.Draw(canvas).text(((cell - l - r) / 2, (cell - t - b) / 2), char, font=font, fill=255)
    return canvas

def character_counts(code):
    catalog = json.loads((MESSAGES / (code + ".json")).read_text())
    dialogue = (cue["translations"].get(code, "") for cue in json.loads(SPEECH.read_text())["subtitles"])
    return Counter(unicodedata.normalize("NFC", "".join(catalog.values()) + "".join(dialogue)).upper())

def records(jp, sc):
    existing = json.loads(BASE.read_text())["glyphs"]
    counts = {code: character_counts(code) for code in ("ja", "zh-Hans", "de", "es", "fr", "pt-BR")}
    ja = set(counts["ja"]) | set("日本語")
    zh = set(counts["zh-Hans"]) | set("简体中文")
    western = set(WESTERN) | set(NATIVE_NAMES.upper())
    for code in counts:
        western.update(c for c in counts[code] if ord(c) < 0x2e80)
    for char in sorted(western | ja | zh):
        if char in existing or char.isspace() or unicodedata.category(char) in ("Cc", "Cf"):
            continue
        frequency = sum(count[char] for count in counts.values())
        if char in ja and char in zh and ord(char) >= 0x3400 and ImageChops.difference(font_ink(jp, char), font_ink(sc, char)).getbbox():
            yield dict(char=char, region="jp", count=frequency)
            yield dict(char=char, region="sc", count=frequency)
        else:
            region = "sc" if char in zh and char not in ja and ord(char) >= 0x3000 else "jp" if ord(char) >= 0x3000 and char not in western else "common"
            yield dict(char=char, region=region, count=frequency)

def latin_guide(char, face, symbols, atlas, metrics):
    # Keep the shipped parent outline in each accent guide, exactly as a type
    # designer would reuse the A in À, Á and Â. The model paints the whole cell.
    if char == "⤓":
        guide = Image.new("L", (CELL,CELL))
        d = ImageDraw.Draw(guide)
        d.polygon([(104,38),(135,38),(135,109),(167,109),(120,161),(73,109),(104,109)], fill=255)
        d.rectangle((65,173,175,193),fill=255)
        return guide
    if char == "⏱":
        return font_ink(symbols, char)
    decomp = unicodedata.normalize("NFD", char)
    if len(decomp) != 2 or decomp[0] not in metrics or not unicodedata.combining(decomp[1]):
        return font_ink(face,char)
    g=metrics[decomp[0]]
    x,y,w,h=(g[k] for k in ("x","y","width","height"))
    body=atlas.crop((x,y,x+w,y+h))
    body=body.crop(body.getbbox())
    body.thumbnail((153,139),Image.Resampling.LANCZOS)
    result=Image.new("L",(CELL,CELL))
    below=decomp[1]=="\u0327"
    result.paste(body,((CELL-body.width)//2,39 if below else 66))
    markfont=face
    accented=Image.new("L",(CELL,CELL))
    draw=ImageDraw.Draw(accented)
    draw.text((CELL/2,180),char,font=markfont,anchor="ms",fill=255)
    body_top=180+face.getbbox(decomp[0],anchor="ls")[1]
    body_bottom=180+face.getbbox(decomp[0],anchor="ls")[3]
    mark=accented.crop((0,body_bottom-1,CELL,CELL) if below else (0,0,CELL,body_top-1))
    if mark.getbbox():
        mark=mark.crop(mark.getbbox())
        mark.thumbnail((64,38),Image.Resampling.LANCZOS)
        result.paste(mark,((CELL-mark.width)//2,38+body.height if below else 61-mark.height))
    return result

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path, help="Work directory containing the pinned jp.otf and sc.otf")
    args = parser.parse_args()
    out = args.directory
    jp = ImageFont.truetype(str(out / "jp.otf"), 177)
    sc = ImageFont.truetype(str(out / "sc.otf"), 177)
    latin=ImageFont.truetype(str(out/"latin.ttf"),166)
    symbols=ImageFont.truetype(str(out/"symbols.ttf"),177)
    metrics=json.loads(BASE.read_text())["glyphs"]
    atlas=Image.open(ROOT/"public/fonts/roo-counter-v10.png").convert("RGBA").getchannel("A")
    rows = list(records(jp, sc))
    # Keep the source order immutable after art is generated. Extra copy can append a new sheet.
    rows.sort(key=lambda x: ({"common":0,"jp":1,"sc":2}[x["region"]], -x["count"], ord(x["char"])))
    frozen = ROOT/"art/roo-locale-font/sheets.json"
    manifest = json.loads(frozen.read_text()) if frozen.exists() else []
    assigned = {(char,region) for sheet in manifest for char,region in sheet["glyphs"]}
    new = [[row["char"],row["region"]] for row in rows if (row["char"],row["region"]) not in assigned]
    for i in range(0,len(new),SIDE*SIDE):
        manifest.append({"id":f"sheet-{len(manifest):02}","glyphs":new[i:i+SIDE*SIDE]})
    for sheet in manifest:
        name=sheet["id"]
        group=[{"char":char,"region":region} for char,region in sheet["glyphs"]]
        canvas = Image.new("RGB", (CELL*SIDE, CELL*SIDE), "white")
        for n, row in enumerate(group):
            mask = font_ink(sc if row["region"] == "sc" else jp, row["char"])
            if ord(row["char"]) < 0x2e80:
                mask = latin_guide(row["char"], latin, symbols, atlas, metrics)
            pos = ((n%SIDE)*CELL, (n//SIDE)*CELL)
            canvas.paste((0,0,0), (*pos, pos[0]+CELL, pos[1]+CELL), mask)
        canvas.save(out / (name+".png"))
    (out/"sheets.json").write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n")
    print(len(rows), "glyphs,",len(set(row["char"] for row in rows)),"characters,",len(manifest),"sheets")
    print("Fonts",digest(out/"jp.otf"),digest(out/"sc.otf"))
if __name__=="__main__":
    main()
