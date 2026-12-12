"""Check the audio register against the checkout without changing approvals."""
import argparse
import csv
import hashlib
import json
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[2]
INDEX = ROOT / 'docs' / 'audio'


def require(ok, message):
    if not ok:
        raise SystemExit(message)


def read(name, fields):
    with (INDEX / (name + '.csv')).open(encoding='utf-8', newline='') as stream:
        rows = list(csv.DictReader(stream))
    for line, row in enumerate(rows, 2):
        require(None not in row and all(row.get(k) for k in fields.split()),
                f'{name}.csv line {line} needs review')
    return rows


def unique(rows, key):
    by_key = {r[key]: r for r in rows}
    require(len(rows) == len(by_key), f'duplicate {key}')
    return by_key


def same(expected, actual, label):
    delta = set(expected) ^ set(actual)
    require(not delta, f'{label} changed. Check {sorted(delta)}')


def verify_hash(path, row):
    require(path.is_file() and hashlib.sha256(path.read_bytes()).hexdigest() == row['sha256'],
            f'recheck rights for {path}')


def verify_assets(current):
    # The three silent videos were inspected with ffprobe. New media must be classified.
    silent = {'public/skate/assets/social-share-BTyKkrTx.mp4',
              'art/carlisle-cone/review/motion-cycles.webm',
              'art/carlisle-shipyard/integration/repair/cone/motion-cycles.webm'}
    types = set('.wav .mp3 .m4a .ogg .oga .opus .flac .aif .aiff .aac .webm .mov .mp4 .m4v .mid'.split())
    names = subprocess.check_output(['git', 'ls-files', '-z'], cwd=ROOT).decode().split('\0')
    tracked = {p for p in names if Path(p).suffix.lower() in types and (ROOT / p).is_file()}
    public = {p.relative_to(ROOT).as_posix() for p in (ROOT / 'public').rglob('*')
              if p.suffix.lower() in types and p.is_file()}
    same((tracked | public) - silent, current, 'audio paths')
    baseline = json.loads((Path(__file__).parent / 'originals.json').read_text(encoding='utf-8'))
    ids = {}
    for path, row in current.items():
        verify_hash(ROOT / path, row)
        proof = row['evidence']
        require((ROOT / proof).is_file() or re.fullmatch('git [0-9a-f]{8,40}', proof),
                f'missing local evidence for {path}')
        if path.startswith('public/sfx/'):
            old = baseline['files'][path[len('public/sfx/'):]]
            require((old['id'] or '') == row['ID'] and old['sha256'] == row['sha256'],
                    f'mixer assignment changed for {path}')
        if row['ID']:
            require(row['ID'] not in ids, 'duplicate ID ' + row['ID'])
            ids[row['ID']] = row
    same((v['id'] for v in baseline['files'].values() if v['id']), ids, 'mixer IDs')
    return ids


def verify_routes(ids, requests, materials):
    # coverage.mjs checks this generated table against the live TypeScript map.
    doc = (ROOT / 'docs/PLAYER_SOUND_MAP.md').read_text(encoding='utf-8')
    table = doc.split('## Logical requests\n')[1].split('| Channel |')[0]
    expected = dict(re.findall(r'^\| \x60([^|]+)\x60 \| ([^|]+) \|$', table, re.M))
    expected.update({'channel/wallride': 'wallrideLoop', 'channel/body-drag': 'Planned, silent',
                     'channel/mud-rev': 'Planned, silent'})
    same(expected, requests, 'requests')
    for cue, target in expected.items():
        output = requests[cue]['output']
        require((output or 'Planned, silent') == target.strip(chr(96)), f'route differs for {cue}')
        require(not output or output in ids, f'unknown ID for {cue}')
    for key, row in ids.items():
        same((n for n, r in requests.items() if r['output'] == key), row['requests'].split(), key)
    same((n.split('.')[0] for n in expected if '.' in n), materials, 'materials')


def verify_park(rows, current, ids):
    source = ROOT / rows[0]['evidence']
    banks = re.findall(r'\x60(\{[^\n]*?"slices"[^\n]*?\})\x60', source.read_text(encoding='utf-8'))
    require(len(banks) == 1, 'recheck the embedded park audio index')
    data = json.loads(banks[0])
    expected = {(key, i): (group['file'], group['bus'], start, length)
                for key, group in data.items()
                for i, (start, length) in enumerate(group['slices'], 1)}
    actual = {(r['cue'], int(r['take'])): (r['bank'], r['bus'], float(r['start_s']), float(r['duration_s']))
              for r in rows}
    require(len(rows) == len(actual) and actual == expected, 'park slices changed')
    clips = {'push': 'boardPush', 'flick': 'boardScuff', 'board.down': 'boardDown'}
    for r in rows:
        cue = r['cue']
        link = clips[cue] + r['take'] if cue in clips else ''
        require(r['related_ID'] == link and (not link or link in ids), 'check skate extract ' + cue)
        for name in r['containers'].split():
            require(name.startswith(r['bank'] + '-') and 'public/skate/assets/' + name in current,
                    'unknown park bank ' + name)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--samples', type=Path, help='optional unpacked review Samples directory')
    args = parser.parse_args()
    current = unique(read('current', 'path scope decision rights origin evidence next_action sha256'), 'path')
    candidates = unique(read('candidates', 'candidate file fit creator license original proof download sha256 listening_note'), 'candidate')
    unique(list(candidates.values()), 'sha256')
    requests = unique(read('requests', 'request state next_action'), 'request')
    surfaces = unique(read('surfaces', 'material stop next_action'), 'material')
    park = read('park-slices', 'cue bank start_s duration_s rights evidence decision containers')
    ids = verify_assets(current)
    verify_routes(ids, requests, surfaces)
    verify_park(park, current, ids)
    for record in [*current.values(), *requests.values(), *surfaces.values()]:
        for column, value in record.items():
            if column.endswith(('options', '_sources')):
                for code in value.split():
                    require(code in candidates, f'unknown candidate {code}')
    for code, row in candidates.items():
        require(not row['compare_ID'] or row['compare_ID'] in ids, f'unknown comparison for {code}')
        require(re.fullmatch('[a-f0-9]{64}', row['sha256']), f'invalid hash for {code}')
        if args.samples:
            verify_hash(args.samples / (code + Path(row['file']).suffix), row)
    print(f'Index matches {len(current)} files, {len(ids)} IDs, {len(requests)} routes including overrides, '
          f'{len(surfaces)} surfaces, {len(park)} park slices and {len(candidates)} candidate records.')
    print('Consistency only. Rights and listening decisions require review.')


if __name__ == '__main__':
    main()
