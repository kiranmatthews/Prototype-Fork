"""Register and pack the six separately painted states of an individual Boneman glyph."""
import argparse
import hashlib
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFont
from scipy import ndimage, signal

from guides import ROOT, BASE, exterior_matte

ART = ROOT / "art/roo-locale-font/individual"
STATES = [(palette, light) for palette in ("gold", "bonus") for light in ("neutral", "left", "right")]
PACK_VERSION = 3
GUTTER = 2
CAP = 512
LANCZOS = Image.Resampling.LANCZOS


def cropped_master(path, state=None):
    image = Image.open(path).convert("RGBA")
    if image.width != image.height or image.width < 1254:
        raise ValueError(f"{path} must be a square master of at least 1254 pixels")
    if state and exterior_matte(image) > .015:
        raise ValueError(f"{state} needs another transparent painting (visible haze around the silhouette)")
    alpha = np.asarray(image.getchannel("A"))
    components, count = ndimage.label(alpha >= 112, np.ones((3, 3)))
    areas = np.bincount(components.ravel())
    keep_ids = np.flatnonzero(areas[1:] >= max(6, int((alpha >= 112).sum() * .00008))) + 1
    if not count or not keep_ids.size:
        raise ValueError(f"{path} has no opaque artwork")
    inside = np.isin(components, keep_ids)
    # Exclude isolated matte specks in empty gutters. Preserve the model's antialiasing.
    support = ndimage.binary_dilation(inside, iterations=3)
    matte = Image.fromarray(np.where(support, alpha, 0).astype(np.uint8))
    image.putalpha(matte)
    return image.crop(matte.getbbox())


def shape(image):
    return np.asarray(image.getchannel("A")) >= 112


def outline_fit(source, neutral, initial_scale):
    # Align the intact painting. A tiny change in an acute or serif tip can make
    # the outer box a poor guide to the position of the rest of the character.
    reduction = 280 / max(neutral.size)
    def mask(image, scale):
        size = tuple(max(1, round(length * scale * reduction)) for length in image.size)
        return np.asarray(image.getchannel("A").resize(size, Image.Resampling.BILINEAR)) >= 112

    target = mask(neutral, 1)
    target_area = int(target.sum())
    best_score = -1
    best = (initial_scale, 0, 0)
    for adjustment in np.linspace(.976, 1.024, 17):
        scale = initial_scale * adjustment
        ink = mask(source, scale)
        correlation = signal.correlate(target.astype(np.float32), ink.astype(np.float32), mode="full", method="fft")
        centre = [(t-s)//2 + s-1 for t,s in zip(target.shape,ink.shape)]
        # Search within five samples at the reduced comparison size.
        start_y, start_x = (max(0, c-5) for c in centre)
        window = correlation[start_y:centre[0]+6, start_x:centre[1]+6]
        dy, dx = np.unravel_index(window.argmax(), window.shape)
        intersect = round(float(window[dy,dx]))
        score = intersect / max(1, target_area + int(ink.sum()) - intersect)
        if score > best_score:
            best_score = score
            best = (scale, (dx+start_x-centre[1])/reduction, (dy+start_y-centre[0])/reduction)
    return best


def refine_outline_fit(source, neutral, coarse):
    # Thin features such as clock hands can fall between samples of the coarse fit.
    target = shape(neutral)
    target_area = int(target.sum())
    alpha = source.getchannel("A")
    base_scale, base_x, base_y = coarse
    radius = max(2, int(np.ceil(max(neutral.size) / 280)))
    best, best_score = coarse, -1.
    for scale in base_scale * np.linspace(.992, 1.008, 17):
        width, height = (max(1, round(length*scale)) for length in source.size)
        ink = np.asarray(alpha.resize((width, height), LANCZOS)) >= 112
        ink_area = int(ink.sum())
        cx = (neutral.width-width)/2
        cy = (neutral.height-height)/2
        x0, y0 = round(cx+base_x), round(cy+base_y)
        for y in range(y0-radius, y0+radius+1):
            top, bottom = max(0, y), min(neutral.height, y+height)
            if top >= bottom:
                continue
            for x in range(x0-radius, x0+radius+1):
                left, right = max(0, x), min(neutral.width, x+width)
                if left >= right:
                    continue
                common_ink = ink[top-y:bottom-y, left-x:right-x] & target[top:bottom, left:right]
                intersection = np.count_nonzero(common_ink)
                score = intersection / (target_area + ink_area - intersection)
                if score > best_score:
                    best, best_score = (scale, x-cx, y-cy), score
    return best


def alignment(placed, neutral):
    src, dst = shape(placed), shape(neutral)
    overlap = (src & dst).sum() / (src | dst).sum()
    distance, nearest = ndimage.distance_transform_edt(~src, return_indices=True)
    outward = ndimage.distance_transform_edt(~dst)[src]
    edge99 = max(np.quantile(distance[dst], .995), np.quantile(outward, .995))
    return overlap, edge99, nearest


def register(source, neutral, state):
    if state == STATES[0]:
        return neutral, {"overlap": 1., "edge99": 0.}
    # A single uniform fit and centering preserve the artist's stroke geometry.
    scale = min(neutral.width/source.width, neutral.height/source.height)
    fitted = source.resize((round(source.width*scale), round(source.height*scale)), LANCZOS)
    placed = Image.new("RGBA", neutral.size)
    placed.paste(fitted, ((neutral.width-fitted.width)//2, (neutral.height-fitted.height)//2))
    overlap, edge99, nearest = alignment(placed, neutral)
    edge_limit = max(neutral.size) * .014
    margin = 0
    extra = {}
    if overlap < .92 or edge99 > edge_limit:
        margin = round(.05 * max(neutral.size)) + 2
        target = Image.new("RGBA", (neutral.width+2*margin, neutral.height+2*margin))
        target.paste(neutral, (margin, margin))

        def measure(fit):
            factor, dx, dy = fit
            size = tuple(max(1, round(length*factor)) for length in source.size)
            canvas = Image.new("RGBA", target.size)
            x = margin + round((neutral.width-size[0])/2+dx)
            y = margin + round((neutral.height-size[1])/2+dy)
            canvas.paste(source.resize(size, LANCZOS), (x, y))
            return canvas, alignment(canvas, target)

        # Score the whole painting, including tips outside the neutral frame.
        fit = outline_fit(source, neutral, scale)
        placed, (overlap, edge99, nearest) = measure(fit)
        if overlap < .92 or edge99 > edge_limit:
            fit = refine_outline_fit(source, neutral, fit)
            placed, (overlap, edge99, nearest) = measure(fit)
        neutral = target
        fitted_scale, dx, dy = fit
        extra = {"scaleRatio": round(float(fitted_scale/scale),5), "offset": [round(float(dx),2),round(float(dy),2)]}
    if overlap < .92 or edge99 > edge_limit:
        raise ValueError(f"{state} needs another painting or registration review (overlap {overlap:.3f}, edge {edge99:.1f}px)")
    pixels = np.array(placed)
    active = np.asarray(neutral.getchannel("A")) > 0
    fringe = active & (pixels[:, :, 3] < 112)
    # Ordinary texture edge bleed copies existing painted pixels into the antialiasing fringe.
    # The six frames then share one silhouette while retaining their own painted RGB.
    pixels[fringe, :3] = pixels[nearest[0][fringe], nearest[1][fringe], :3]
    pixels[:, :, 3] = np.asarray(neutral.getchannel("A"))
    pixels[~active] = 0
    registered = Image.fromarray(pixels)
    if margin:
        registered = registered.crop((margin,margin,registered.width-margin,registered.height-margin))
    return registered, {"overlap": round(float(overlap), 5), "edge99": round(float(edge99), 2), **extra}


def placement(row, neutral, font, core):
    char = row["char"]
    parent = core.get(row.get("parent", ""))
    if parent:
        components, _ = ndimage.label(shape(neutral), np.ones((3, 3)))
        biggest = np.bincount(components.ravel())[1:].argmax() + 1
        sy, sx = ndimage.find_objects(components)[biggest - 1]
        scale = (parent["inkRight"] - parent["inkLeft"]) / (sx.stop-sx.start)
        left = parent["inkLeft"] - sx.start*scale
        top = parent["inkTop"] if "CEDILLA" in row["name"] else parent["inkBottom"] - neutral.height*scale
        return left, top, parent["advance"], scale
    mask, offset = font.getmask2(char, anchor="ls")
    x0, y0, x1, y1 = mask.getbbox()
    cjk = ord(char) >= 0x2e80
    units = (1.02 if cjk else 1.17) / font.size
    left = (x0+offset[0])*units
    top = (.88 if cjk else .95) + (y0+offset[1])*units
    width = (x1-x0)*units
    advance = font.getlength(char)*units
    scale = (y1-y0)*units / neutral.height
    return left + (width - neutral.width*scale)/2, top, advance, scale


def proof(image, guide, path):
    sheet = Image.new("RGB", (440, 230), "#20242b")
    for i, asset in enumerate((guide, image)):
        asset = asset.copy()
        asset.thumbnail((198, 198), LANCZOS)
        at = (110 + 220*i - asset.width//2, 115 - asset.height//2)
        sheet.paste(asset, at, asset.getchannel("A") if asset.mode == "RGBA" else None)
    sheet.save(path)


def pack(row, fonts, work, output, core):
    ident = row["id"]
    paths = [ART / palette / lighting / (ident+".png") for palette, lighting in STATES]
    if not all(path.is_file() for path in paths):
        return False
    hashes = [hashlib.sha256(path.read_bytes()).hexdigest() for path in paths]
    stem = "painted-" + ident + "-" + hashlib.sha256((str(PACK_VERSION)+"".join(hashes)).encode()).hexdigest()[:12]
    record = output / (ident + ".json")
    if record.is_file() and json.loads(record.read_text()).get("file") == stem+".webp":
        return True
    neutral = cropped_master(paths[0], STATES[0])
    frames, quality = [], []
    for state, path in zip(STATES, paths):
        fitted, stats = register(neutral if state == STATES[0] else cropped_master(path, state), neutral, state)
        frames.append(fitted)
        quality.append(stats)
    # Reject identical lighting and check that both colourways actually came from different paintings.
    for a, b in ((0, 1), (0, 2), (1, 2), (0, 3), (3, 4), (3, 5), (4, 5)):
        if np.array_equal(np.asarray(frames[a]), np.asarray(frames[b])):
            raise ValueError(f"{ident} duplicate state {a}/{b}")
    cp = ord(row["char"])
    family = "arrows" if row["char"] == "⤓" else "symbols" if row["char"] == "⏱" else "sc" if row["region"] == "sc" else "jp" if cp >= 0x2e80 else "latin"
    left, top, step, scale = placement(row, neutral, fonts[family], core)
    w, h = max(1, round(neutral.width*scale*CAP)), max(1, round(neutral.height*scale*CAP))
    for cap in (128, 256, CAP):
        size = (max(1, round(w*cap/CAP)), max(1, round(h*cap/CAP)))
        stride = (size[0]+2*GUTTER, size[1]+2*GUTTER)
        strip = Image.new("RGBA", (stride[0]*3, stride[1]*2))
        for i, frame in enumerate(frames):
            strip.paste(frame.resize(size, LANCZOS), ((i % 3)*stride[0]+GUTTER, (i // 3)*stride[1]+GUTTER))
        name = stem + ("" if cap == CAP else f"-cap{cap}") + ".webp"
        strip.save(output / name, lossless=True, exact=True, method=5)
        with Image.open(output / name) as decoded:
            if not np.array_equal(np.asarray(decoded.convert("RGBA")), np.asarray(strip)):
                # Lossless WebP normalizes invisible RGB. Compare every visible sample and all alpha.
                aa, bb = np.asarray(decoded.convert("RGBA")), np.asarray(strip)
                if not np.array_equal(aa[:,:,3], bb[:,:,3]) or not np.array_equal(aa[bb[:,:,3]>0], bb[bb[:,:,3]>0]):
                    raise ValueError(name+" changed visible pixels")
    proof(neutral, Image.open(work / "guides" / (ident + ".png")), output / (ident + "-proof.png"))
    record.write_text(json.dumps(dict(character=row["char"], region=row["region"], file=stem+".webp",
                          width=w, height=h, cap=CAP, left=round(left,5), top=round(top,5),
                          advance=round(step,5), sources=hashes, registration=quality),
                          ensure_ascii=False, indent=2)+"\n")
    return True


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("fonts", type=Path)
    parser.add_argument("work", type=Path, help="Individual outline references and repertoire.json")
    parser.add_argument("output", type=Path)
    parser.add_argument("ids", nargs="*")
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    paths = {"jp":"jp.otf", "sc":"sc.otf", "latin":"latin.ttf", "symbols":"symbols.ttf", "arrows":"arrows.otf"}
    fonts = {name: ImageFont.truetype(str(args.fonts / file), 720) for name, file in paths.items()}
    core = json.loads(BASE.read_text())["glyphs"]
    roster = json.loads((args.work/"repertoire.json").read_text())
    selected = [row for row in roster if not args.ids or row["id"] in args.ids]
    if set(args.ids) - {row["id"] for row in selected}:
        raise ValueError("Unknown character/region ID")
    packed = 0
    rejected = 0
    for row in selected:
        try:
            packed += pack(row, fonts, args.work, args.output, core)
        except ValueError as error:
            rejected += 1
            print(f"{row['id']}: {error}", file=sys.stderr)
    print(f"{packed} of {len(selected)} selected glyphs have all six native paintings")
    if rejected:
        raise SystemExit(f"{rejected} glyphs need another source painting or registration review")

if __name__ == "__main__":
    main()
