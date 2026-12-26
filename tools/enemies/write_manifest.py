"""Write the public roster inventory from the actual final GLBs and provenance."""
import hashlib
import json
from pathlib import Path
import struct

ROOT = Path(__file__).resolve().parents[2]
LABELS = dict(grunt='Coral Crab', spiker='Bristleback', turtle='Mossback',
              charger='Russet Bull', hopper='Spring Frog', floater='Violet Watcher',
              sentry='Ember Sentry', spinner='Brass Whirler')
records = []
for kind, label in LABELS.items():
    path = ROOT / 'public/enemies' / (kind + '.glb')
    data = path.read_bytes()
    length = struct.unpack_from('<I', data, 12)[0]
    gltf = json.loads(data[20:20 + length])
    spec = json.loads((ROOT / 'tools/enemies/rigs' / (kind + '.json')).read_text())
    digest = hashlib.sha256(data).hexdigest()
    if digest != spec['outputSha256']:
        raise ValueError(f'{kind}: model and reviewed provenance differ')
    record = dict(kind=kind, name=label, file=kind + '.glb', sha256=digest,
                  bytes=len(data), provider='Meshy', generationTaskId=spec['providerTaskId'],
                  generatedSurfaceSha256=spec.get('generatedSourceSha256', spec['sourceSha256']),
                  rig='Custom model-specific skin' if gltf.get('skins') else 'Articulated rigid parts',
                  triangles=sum(gltf['accessors'][p['indices']]['count'] // 3
                                for mesh in gltf['meshes'] for p in mesh['primitives']),
                  clips=[clip.get('name', '') for clip in gltf.get('animations', [])])
    if spec.get('walkSourceSha256'):
        record['walk'] = dict(provider='Meshy', sourceFbxSha256=spec['walkSourceSha256'],
                              adaptation='Model-specific IK retarget of existing user-owned quadruped walk',
                              sourceFps=60, sourceDurationSeconds=1)
    records.append(record)
# The moa, bot and fish have independent asset pipelines. Keep their audited
# provenance intact when the quadrupeds or shared performances are refreshed.
inventory = ROOT / 'public/enemies/manifest.json'
manifest = json.loads(inventory.read_text())
previous = {row['kind']: row for row in manifest['enemies']}
for kind in ('moa', 'carrier', 'leaper'):
    entry = previous[kind]
    path = ROOT / ('public/enemies/' + entry['file'] if 'file' in entry else entry['source'])
    if hashlib.sha256(path.read_bytes()).hexdigest() != entry['sha256']:
        raise ValueError(f'{kind}: refresh its dedicated record before updating shared roles')
    records.append(entry)

guardian = json.loads((ROOT / 'tools/tribal-guardian/tripo-web.json').read_text())
data = (ROOT / 'public/enemies/tribal-guardian.glb').read_bytes()
gltf = json.loads(data[20:20 + struct.unpack_from('<I', data, 12)[0]])
triangles = sum(gltf['accessors'][p['indices']]['count'] // 3
                for mesh in gltf['meshes'] for p in mesh['primitives'])
if not triangles == guardian['actualTriangles'] <= 30_000:
    raise ValueError('Tripo Smart Mesh must retain its full reviewed triangle budget')
sources = {row['kind']: row for row in records}
sources['tribal-guardian'] = dict(file='tribal-guardian.glb', bytes=len(data),
    sha256=hashlib.sha256(data).hexdigest(), provider='Tripo', generationTaskId=guardian['modelId'],
    triangles=triangles, clips=[clip['name'] for clip in gltf['animations']],
    rig=f"{guardian['mode']}, {guardian['joints']}-joint {guardian['rigPreset']}",
    source='tools/tribal-guardian/tripo-web.json')
for role, name, source in (
    ('snapper', 'Reef Snapper', 'grunt'), ('ironback', 'Ironback', 'turtle'),
    ('burrower', 'Sandspine', 'spiker'), ('hunter', 'Trail Hunter', 'tribal-guardian'),
    ('mortar', 'Cinder Mortar', 'sentry'), ('diver', 'Plummet', 'floater'),
    ('sweeper', 'Razor Reel', 'spinner'), ('pouncer', 'Thunder Toad', 'hopper'),
):
    original = sources[source]
    records.append(dict(kind=role, name=name, sharedWith=source,
                        **{k: original[k] for k in ('file', 'sha256', 'bytes', 'provider',
                           'generationTaskId', 'triangles', 'rig', 'clips')}))
manifest['enemies'] = records
manifest['runtimeBytes'] = sum({row.get('file'): row['bytes'] for row in records}.values())
inventory.write_text(json.dumps(manifest, indent=2) + '\n')
print(f'{len(records)} enemies, {manifest["runtimeBytes"] / 1048576:.2f} MiB')
