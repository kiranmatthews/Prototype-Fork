"""Collect production characters and identify distinct Japanese and Simplified Chinese outlines."""
import json
import unicodedata
from collections import Counter
from pathlib import Path
from fontTools.pens.recordingPen import RecordingPen
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
MESSAGES = ROOT / "src/i18n/messages"
SPEECH = ROOT / "public/characters/storm-head/dialogue.json"
BASE = ROOT / "public/fonts/roo-counter-v10.json"
NATIVE_NAMES = "English 日本語 Français Deutsch Español Português (Brasil) 한국어 简体中文"
# Include productive upper-case letters and punctuation, even when a particular translation
# currently uses their lower-case forms. Roo has always set Latin display copy in capitals.
WESTERN = "ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÑÒÓÔÕÖØŒÙÚÛÜÝŸẞªº¡¿«»‹›‘’“”„–—…·×∞←↑→↓↗⏱⤓◀▶●○＋#=<>[]|~@*_$°²³½¾"

def exterior_matte(image):
    """Measure faint visible pixels well outside the painted silhouette."""
    import numpy as np
    from scipy import ndimage
    alpha = np.asarray(image.getchannel("A").resize((314,314), Image.Resampling.BOX))
    solid = alpha >= 112
    distant = (ndimage.distance_transform_edt(~solid) > 2.5) & (alpha >= 16)
    count = int(distant.sum())
    return count / max(1,int(solid.sum())) if count > 36 else 0.0


def regional_shape(font, glyphs, char):
    name = font.getBestCmap()[ord(char)]
    pen = RecordingPen()
    glyphs[name].draw(pen)
    return pen.value, font["hmtx"][name]


def character_counts(code):
    catalog = json.loads((MESSAGES / (code + ".json")).read_text())
    dialogue = (cue["translations"].get(code, "") for cue in json.loads(SPEECH.read_text())["subtitles"])
    return Counter(unicodedata.normalize("NFC", "".join(catalog.values()) + "".join(dialogue)).upper())

def records(jp, sc):
    jp_glyphs, sc_glyphs = jp.getGlyphSet(), sc.getGlyphSet()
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
        if (char in ja and char in zh and ord(char) >= 0x2e80
                and regional_shape(jp, jp_glyphs, char) != regional_shape(sc, sc_glyphs, char)):
            yield dict(char=char, region="jp", count=frequency)
            yield dict(char=char, region="sc", count=frequency)
        else:
            region = "sc" if char in zh and char not in ja and ord(char) >= 0x3000 else "jp" if ord(char) >= 0x3000 and char not in western else "common"
            yield dict(char=char, region=region, count=frequency)
