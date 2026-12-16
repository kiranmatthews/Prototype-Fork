#!/usr/bin/env python3
"""Prepare the world map's compact texture batch.

The world map shows every landmark model at once, each at a few hundred pixels,
so it does not need the texture sizes a level's close-up props keep. This tool
resizes and re-encodes the images inside public/map-landmarks/*.glb and writes
them to release-textures/map-compact/. The release build applies that batch
(tools/release-map-textures.mjs); the authoring models are never written.

  python3 tools/prepare-map-textures.py

Rerun after adding or changing a map landmark model, then commit the batch.
"""
import argparse
import hashlib
import importlib.util
import io
import json
import struct
from pathlib import Path

from PIL import Image, features

ROOT = Path(__file__).resolve().parents[1]
# The shared role-aware filter: colour in linear light with a light sharpen,
# normals as renormalised vectors, packed data linearly.
_spec = importlib.util.spec_from_file_location('top40_textures', ROOT / 'tools/prepare-top40-glb-textures.py')
_top40 = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_top40)

LIMITS = {'baseColorTexture': 512, 'emissiveTexture': 512, 'normalTexture': 256,
          'metallicRoughnessTexture': 128, 'occlusionTexture': 128}
COLOUR = {'baseColorTexture', 'emissiveTexture'}
COLOUR_QUALITY = 86
digest = lambda data: hashlib.sha256(data).hexdigest()


def encode(image, role):
    """Lossy WebP for opaque colour; exact pixels for normals, packed data and alpha."""
    stream = io.BytesIO()
    opaque = image.mode == 'RGB'
    if role in COLOUR and opaque:
        image.save(stream, format='WEBP', quality=COLOUR_QUALITY, method=6, use_sharp_yuv=True)
        return stream.getvalue(), False
    image.save(stream, format='WEBP', lossless=True, quality=100, method=6, exact=True)
    data = stream.getvalue()
    assert Image.open(io.BytesIO(data)).convert(image.mode).tobytes() == image.tobytes()
    return data, True


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--out', type=Path, default=ROOT / 'release-textures/map-compact')
    args = parser.parse_args()
    out = args.out.resolve()
    assert out != ROOT / 'public' and ROOT / 'public' not in out.parents
    encoded = out / 'encoded'
    encoded.mkdir(parents=True, exist_ok=True)
    jobs, models, kept = {}, [], set()
    for file in sorted((ROOT / 'public/map-landmarks').glob('*.glb')):
        raw = file.read_bytes()
        size = struct.unpack_from('<I', raw, 12)[0]
        doc = json.loads(raw[20:20 + size])
        binary = raw[28 + size:]
        roles = _top40.roles_by_image(doc)
        model = {'file': 'map-landmarks/' + file.name, 'sourceSha256': digest(raw), 'images': []}
        for index, image in enumerate(doc.get('images', [])):
            uses = roles.get(index, set())
            # Leave anything unusual exactly as the earlier release steps made it.
            if len(uses) != 1 or 'uri' in image or image.get('mimeType') not in ('image/png', 'image/jpeg', 'image/webp'):
                continue
            role = next(iter(uses))
            if role not in LIMITS:
                continue
            view = doc['bufferViews'][image['bufferView']]
            start = view.get('byteOffset', 0)
            data = binary[start:start + view['byteLength']]
            key = (digest(data), role)
            if key not in jobs:
                original = Image.open(io.BytesIO(data))
                width, height = original.size
                ratio = min(1, LIMITS[role] / max(width, height))
                target = (max(1, round(width * ratio)), max(1, round(height * ratio)))
                resized = _top40.bicubic_sharper(original, target, role)
                if resized.getextrema()[3] == (255, 255):
                    resized = resized.convert('RGB')
                payload, lossless = encode(resized, role)
                name = digest(payload)
                (encoded / (name + '.webp')).write_bytes(payload)
                jobs[key] = {'role': role, 'sha256': name, 'bytes': len(payload), 'width': target[0], 'height': target[1],
                             'lossless': lossless, 'sourceSha256': key[0], 'sourceBytes': len(data),
                             'sourceWidth': width, 'sourceHeight': height}
                print(json.dumps({'file': file.name, 'image': index, 'role': role, 'from': [width, height], 'to': list(target), 'bytes': len(payload)}), flush=True)
            kept.add(jobs[key]['sha256'])
            model['images'].append({'index': index, **jobs[key]})
        if model['images']:
            models.append(model)
    for stale in encoded.glob('*.webp'):
        if stale.stem not in kept:
            stale.unlink()
    manifest = {'v': 1,
                'scope': 'public/map-landmarks/*.glb as the world map shows them; release build only',
                'limits': LIMITS,
                'resampling': 'Bicubic, linear-light colour + unsharp 0.6/60/2; vector-normalized normals; linear data',
                'encoding': {'pillow': Image.__version__, 'libwebp': features.version('webp'),
                             'colour': f'WebP quality {COLOUR_QUALITY}, method 6, sharp YUV',
                             'other': 'WebP lossless, method 6, exact'},
                'models': models}
    (out / 'manifest.json').write_text(json.dumps(manifest, separators=(',', ':')) + '\n')
    images = [image for model in models for image in model['images']]
    print(json.dumps({'models': len(models), 'imageUses': len(images), 'uniqueImages': len(kept),
                      'encodedBytes': sum(job['bytes'] for job in jobs.values()),
                      'sourceBytes': sum(job['sourceBytes'] for job in jobs.values())}), flush=True)


if __name__ == '__main__':
    main()
