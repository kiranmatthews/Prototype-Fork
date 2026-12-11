"""Compare actual single-character paintings with their native outline references without changing art."""
import argparse
import hashlib
import json
import unicodedata
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageOps
from scipy import ndimage
from guides import ROOT, BASE, exterior_matte

ART = ROOT/"art/roo-locale-font/individual"
N = 192
LANCZOS = Image.Resampling.LANCZOS


def normalized(mask):
    return np.asarray(mask.crop(mask.getbbox()).resize((N,N), LANCZOS)) > 128


def significant(mask):
    labels, _ = ndimage.label(mask, np.ones((3,3)))
    return int(sum(n >= max(6, mask.sum()*.0015) for n in np.bincount(labels.ravel())[1:]))


def compare(actual, ref):
    union = (actual | ref).sum()
    difference = np.logical_xor(actual, ref)
    far = (ndimage.distance_transform_edt(~actual) > 4) & ref
    extra = (ndimage.distance_transform_edt(~ref) > 4) & actual
    return dict(overlap=round(float(1-difference.sum()/union),3),missing=round(float(far.sum()/ref.sum()),3),
                extra=round(float(extra.sum()/actual.sum()),3), parts=[significant(ref),significant(actual)],
                counters=[significant(ndimage.binary_fill_holes(m)&~m) for m in (ref,actual)])


def menu_shape(mask, size):
    # Keep the kana's aspect ratio when checking a short mark or ring at menu scale.
    small = mask.crop(mask.getbbox())
    small.thumbnail((size, size), LANCZOS)
    ink = np.asarray(small) >= 112
    parts, _ = ndimage.label(ink)
    holes, _ = ndimage.label(ndimage.binary_fill_holes(ink) & ~ink)
    return {
        "parts": int(np.count_nonzero(np.bincount(parts.ravel())[1:] >= 2)),
        "counters": int(np.count_nonzero(np.bincount(holes.ravel())[1:] >= 2)),
    }


def review(row, guides, core, atlas):
    ident = row["id"]
    path = ART/"gold/neutral"/(ident+".png")
    raw = Image.open(path).convert("RGBA")
    if min(raw.size) < 1254:
        raise ValueError(ident+" below native source resolution")
    alpha = raw.getchannel("A").point(lambda v:255 if v>128 else 0)
    source = ImageOps.invert(Image.open(guides/(ident+".png")).convert("L"))
    raised = {"²":"2", "³":"3"}.get(row["char"])
    if raised:
        digit = core[raised]
        source = atlas.crop((digit["x"],digit["y"],digit["x"]+digit["width"],digit["y"]+digit["height"]))
    native = normalized(source)
    if row.get("parent"):
        m=core[row["parent"]]
        parent=atlas.crop((m["x"],m["y"],m["x"]+m["width"],m["y"]+m["height"]))
        native=normalized(parent)
        labels,_=ndimage.label(np.asarray(alpha)>0,np.ones((3,3)))
        label=np.bincount(labels.ravel())[1:].argmax()+1
        body=Image.fromarray(np.uint8(labels==label)*255)
        observed=normalized(body)
    else:
        observed=normalized(alpha)
    stats=compare(observed,native)
    issues=[]
    mark = unicodedata.normalize("NFD", row["char"])[-1]
    if row["region"] == "jp" and mark in ("\u3099", "\u309a"):
        readings = {}
        for size in (32, 48):
            guide, painting = menu_shape(source, size), menu_shape(alpha, size)
            readings[str(size)] = {"guide": guide, "painting": painting}
        # Dakuten are solid strokes. Handakuten also have an enclosed counter.
        features = ("parts", "counters") if mark == "\u309a" else ("parts",)
        for size, sample in readings.items():
            if any(sample["painting"][key] < min(reading["guide"][key] for reading in readings.values()) for key in features):
                issues.append(f"voicing mark at {size}px")
        stats["menuShape"] = readings
    # Extensive faint ink in otherwise empty space is visible against a dark menu.
    matte = exterior_matte(raw)
    stats["exteriorMatte"] = round(matte,4)
    if matte > .015:
        issues.append("exterior transparency")
    if stats["overlap"]<.66 or max(stats["missing"],stats["extra"])>.22:
        issues.append("outline")
    if stats["counters"][0]!=stats["counters"][1]:
        issues.append("counters")
    if abs(stats["parts"][0]-stats["parts"][1])>1:
        issues.append("components")
    alt=guides/((("sc" if row["region"]=="jp" else "jp")+"-u"+format(ord(row["char"]),"04x"))+".png")
    if row["region"] in ("jp","sc") and alt.exists():
        alternate=normalized(ImageOps.invert(Image.open(alt).convert("L")))
        delta=native^alternate
        if delta.any():
            intended=(observed[delta]==native[delta]).mean()
            stats["regionalAgreement"]=round(float(intended),3)
            if intended<.48:issues.append("regional strokes")
    token=hashlib.sha256(path.read_bytes()).hexdigest()
    return raw.crop(alpha.getbbox()),source.crop(source.getbbox()),dict(id=ident,char=row["char"],sha256=token,issues=issues,**stats)


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("work",type=Path);p.add_argument("output",type=Path)
    p.add_argument("--unreviewed",action="store_true");p.add_argument("--limit",type=int,default=36)
    args=p.parse_args()
    args.output.mkdir(exist_ok=True,parents=True)
    records=json.loads((args.work/"repertoire.json").read_text())
    reviewed_path=ART/"neutral-review.json"
    reviewed=json.loads(reviewed_path.read_text()) if reviewed_path.exists() else {}
    core=json.loads(BASE.read_text())["glyphs"];atlas=Image.open(ROOT/"public/fonts/roo-counter-v10.png").getchannel("A")
    rows=[]
    for row in records:
        f=ART/"gold/neutral"/(row["id"]+".png")
        if not f.exists():continue
        if args.unreviewed and hashlib.sha256(f.read_bytes()).hexdigest()==reviewed.get(row["id"]):continue
        rows.append(row)
        if args.limit and len(rows)>=args.limit:break
    if not rows:
        print("No new completed neutral drawings");return
    cols=4;w,h=252,126
    image=Image.new("RGB",(cols*w,((len(rows)+cols-1)//cols)*h),"#20262e")
    draw=ImageDraw.Draw(image);font=ImageFont.truetype(str(args.work.parent/"jp.otf"),13);report=[]
    for k,row in enumerate(rows):
        ink,outline,stats=review(row,args.work/"guides",core,atlas);report.append(stats)
        x=(k%cols)*w;y=(k//cols)*h
        ink.thumbnail((103,89),LANCZOS);outline.thumbnail((88,82),LANCZOS)
        image.paste((197,202,209),(x+58-outline.width//2,y+48-outline.height//2,x+58-outline.width//2+outline.width,y+48-outline.height//2+outline.height),outline)
        image.paste(ink,(x+178-ink.width//2,y+48-ink.height//2),ink)
        text=row["char"]+"   "+row["id"]+("  *" if stats["issues"] else "")
        draw.text((x+w//2,y+106),text,font=font,anchor="mm",fill="#ffd598" if stats["issues"] else "#e7ecee")
    tag=hashlib.sha256("".join(x["sha256"] for x in report).encode()).hexdigest()[:10]
    image.save(args.output/(tag+".png"))
    (args.output/(tag+".json")).write_text(json.dumps(report,indent=2,ensure_ascii=False)+"\n")
    print(tag, len(report), "drawings,",sum(bool(x["issues"]) for x in report),"flagged for closer inspection")

if __name__ == "__main__":
    main()
