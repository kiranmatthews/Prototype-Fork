"""Prepare the supplied Rusty Rails recording and Storm's original acting."""
import argparse
import json
import re
import subprocess
import tempfile
import wave
from pathlib import Path

import av
import numpy as np
from scipy.spatial.transform import Rotation


ASSETS = Path(__file__).resolve().parents[2] / "public/characters/storm-head"
BEAT = .80
FPS = 30
CAPTIONS = ["Alright dudes,", "time to slurp back", "a hot cup of", "mama June's hot boilene",
            "and shred these", "rusty rails"]
# Each key uses seconds in the original recording. Negative times are the lead-in.
# Head and chest keys are pitch, yaw and roll in degrees. Eyes lead the turns.
HEAD = [
    (-.80, -2.8, 4, -3.0), (-.20, -2.8, 4, -3.0), (.14, -3.8, 5, -3.4),
    (.68, -1.3, 1, -1.3), (1.17, 1.1, -2, .4), (1.62, -.8, -2, .3),
    (1.94, -.6, -1, -.1), (2.38, 4.2, -8.2, 2.5), (2.74, .5, -6.4, 1.8),
    (3.22, 2.0, -5.1, 1.1), (3.63, .8, -1.4, -.4), (4.18, -1.4, 4, -2.1),
    (4.62, -2.2, 5, -2.7), (5.12, -.5, 2.8, -1.4), (5.43, .1, 1.7, -.6),
    (5.89, -2.2, 10.3, -2.6), (6.24, -1.7, 9.1, -2.1), (6.70, .3, 5, .3),
    (7.08, 1.1, 2.6, -.5), (7.49, -2.7, 4.6, -3.1), (7.79, -2.2, 4.1, -2.8),
]
CHEST = [
    (-.80, 0, 0, 0), (.66, .5, .8, -.4), (1.42, -.3, -.9, .3),
    (2.4, 2.1, -2.6, 1.1), (2.90, .8, -2, .6), (4.25, -.4, 1.2, -.55),
    (5.42, .3, .1, .1), (5.93, 1.6, 3.0, -.9), (6.5, .75, 2.1, -.5),
    (7.38, -.6, 1.0, -.45), (7.82, -.35, .65, -.2),
]
GAZE = [
    (-.80, .12, .02), (-.16, .12, .02), (.02, .16, .06), (.67, .11, .05),
    (1.48, .10, .03), (1.74, -.11, -.13), (2.15, -.31, -.29), (2.54, -.22, -.18),
    (2.82, -.04, -.05), (3.42, -.08, -.10), (3.59, .15, .05), (4.28, .12, .09),
    (5.18, .08, .03), (5.45, .37, .04), (5.83, .27, .01), (6.37, .19, -.05),
    (6.62, .04, .01), (6.94, .13, .04), (7.46, .13, .035),
]
SMILE = [(-.80, .74), (-.10, .74), (.18, .17), (.61, .08), (1.24, .10),
         (1.48, .27), (1.68, .29), (1.86, .06), (2.5, .035), (3.36, .07),
         (3.81, .14), (4.22, .19), (4.51, .06), (5.19, .13), (5.40, .28),
         (5.69, .085), (6.33, .12), (7.05, .16), (7.29, .29), (7.54, .80), (7.76, .76)]
BROW = [(-.8, .15), (.05, .19), (.37, .48), (.86, .25), (1.4, .12),
        (1.8, .22), (2.28, .055), (2.73, .10), (3.03, .28), (3.46, .14),
        (3.90, .35), (4.31, .25), (4.66, .43), (5.23, .13), (5.72, .26),
        (6.10, .085), (6.71, .10), (7.14, .26), (7.58, .17)]
# Each entry is an end fraction, speech pose and strength. Split diphthongs
# let the lips and jaw move through the vowel.
SHAPES = {}
for names, shape, strength in [
    ('M B P', 'A', 1.0), ('F V', 'G', .89), ('L DH TH', 'H', .67),
    ('T D N', 'B', .62), ('S Z', 'B', .82), ('K G NG', 'B', .66),
    ('SH ZH CH JH', 'E', .49), ('R ER', 'E', .51), ('W UW', 'F', .87),
    ('AO UH', 'E', .81), ('AA AE', 'D', .74), ('AH', 'C', .70),
    ('Schwa HH', 'C', .39), ('EH', 'C', .83), ('IH IY', 'C', .54), ('Y', 'B', .67),
]:
    for name in names.split():
        SHAPES[name] = [(1, shape, strength)]
SHAPES.update(AY=[(.61, 'D', .72), (1, 'C', .62)], EY=[(.60, 'C', .77), (1, 'B', .55)],
              OY=[(.58, 'E', .90), (1, 'C', .59)], OW=[(.58, 'E', .76), (1, 'F', .72)],
              AW=[(.58, 'D', .72), (1, 'F', .78)])


def curve(t, keys):
    prev = keys[0]
    for following in keys[1:]:
        if t <= following[0]:
            u = np.clip((t - prev[0]) / (following[0] - prev[0]), 0, 1)
            ease = u * u * (3 - 2 * u)
            return np.array(prev[1:]) * (1 - ease) + np.array(following[1:]) * ease
        prev = following
    return np.array(prev[1:])


def blink(t, center):
    return curve(t - center, [(-.085, 0), (-.014, .97), (.011, 1), (.13, 0)])[0]


def rotation(t, keys):
    pitch, yaw, roll = curve(t, keys)
    return Rotation.from_euler("YXZ", [yaw, pitch, roll], degrees=True).as_quat().round(6).tolist()


def acting(duration):
    times = [i / FPS for i in range(int(duration * FPS) + 1)]
    if duration > times[-1]:
        times.append(duration)
    poses, head, chest = [], [], []
    for time in times:
        t = time - BEAT
        smile = curve(t, SMILE)[0]
        brow = curve(t, BROW)[0]
        h, v = curve(t, GAZE)
        left = max(blink(t, x) for x in (1.52, 5.39, 7.77))
        right = max(blink(t, x + .012) for x in (1.52, 5.39, 7.77))
        poses.append(dict(
            Face_Smile=smile, Face_Smirk=.045 + .29 * smile,
            mouthSmileLeft=.085 + .15 * smile, mouthSmileRight=.055 + .11 * smile,
            cheekSquintLeft=.11 + .23 * smile, cheekSquintRight=.08 + .20 * smile,
            browInnerUp=.18 * brow, browOuterUpLeft=brow + .105, browOuterUpRight=.58 * brow,
            browDownRight=.11 + .10 * smile, browDownLeft=.045,
            eyeBlinkLeft=left + (1 - left) * (.09 + .12 * smile),
            eyeBlinkRight=right + (1 - right) * (.075 + .10 * smile),
            eyeLookOutLeft=max(0, h), eyeLookInRight=max(0, h),
            eyeLookInLeft=max(0, -h), eyeLookOutRight=max(0, -h),
            eyeLookUpLeft=max(0, v), eyeLookUpRight=max(0, v),
            eyeLookDownLeft=max(0, -v), eyeLookDownRight=max(0, -v)))
        head.append(rotation(t, HEAD))
        chest.append(rotation(t, CHEST))
    channels = list(poses[0])
    return dict(version=1, source="authored", times=[round(t, 6) for t in times], channels=channels,
                weights=[[round(float(p[k]), 4) for k in channels] for p in poses],
                rotations=head, chestRotations=chest, tracked=[False] * len(times))


def decode(source):
    with av.open(str(source)) as media:
        stream = media.streams.audio[0]
        resample = av.AudioResampler(format="s16", layout="mono", rate=stream.rate)
        samples = [out.to_ndarray().ravel() for frame in media.decode(stream) for out in resample.resample(frame)]
        samples.extend(out.to_ndarray().ravel() for out in resample.resample(None))
        return stream.rate, np.concatenate(samples)


def wav(path, rate, samples):
    with wave.open(str(path), 'wb') as out:
        out.setparams((1, 2, rate, 0, 'NONE', ''))
        out.writeframes(samples.astype('<i2').tobytes())


def alignment(log, kind):
    pattern = r"##" + kind + r"\[([0-9.]+)-([0-9.]+)\]: (\S+)"
    return [(float(a), float(b), word) for a, b, word in re.findall(pattern, log)]


def dialogue(log, duration):
    words = [(a, b, re.sub(r'\(\d+\)$', '', word)) for a, b, word in alignment(log, 'word')
             if not word.startswith('<')]
    if [w for _, _, w in words] != ' '.join(CAPTIONS).lower().replace(',', '').split():
        raise ValueError('The speech alignment differs from the supplied transcript')
    captions, offset = [], 0
    for line in CAPTIONS:
        end = offset + len(line.split())
        captions.append(dict(start=round(BEAT + words[offset][0], 3), end=round(BEAT + words[end-1][1], 3), text=line))
        offset = end
    cues = []

    def cue(a, b, value, strength=1):
        a, b = round(a, 5), round(b, 5)
        if b > a:
            cues.append(dict(start=a, end=b, value=value, strength=strength))

    end = 0
    for start, stop, phone in alignment(log, 'rawPhone'):
        a, b = BEAT + start, BEAT + stop
        if a < end - .001:
            raise ValueError('Overlapping phonemes')
        cue(end, a, 'X')
        end = a
        for fraction, shape, strength in SHAPES[phone]:
            boundary = a + (b - a) * fraction
            cue(end, boundary, shape, strength)
            end = boundary
    cue(end, duration, 'X')
    return dict(metadata=dict(duration=duration, leadingSilence=BEAT, trailingSilence=BEAT,
                              speechStart=captions[0]['start'], speechEnd=captions[-1]['end']),
                mouthCues=cues, subtitles=captions)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('recording', type=Path)
    parser.add_argument('rhubarb', type=Path)
    args = parser.parse_args()
    rate, source = decode(args.recording)
    padding = round(BEAT * rate)
    audio = np.pad(source, (padding, padding))
    duration = len(audio) / rate
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp)
        transcript, log = folder / 'line.txt', folder / 'alignment.log'
        transcript.write_text(' '.join(CAPTIONS))
        wav(folder / 'voice.wav', rate, source)
        subprocess.run([str(args.rhubarb.resolve()), '-q', '--dialogFile', str(transcript),
                        '--logLevel', 'Debug', '--logFile', str(log), '-o', str(folder / 'mouth.tsv'),
                        str(folder / 'voice.wav')], check=True)
        speech = dialogue(log.read_text(), duration)
    perf = acting(duration)
    wav(ASSETS / 'dialogue.wav', rate, audio)
    # Retiming a performance preserves translated captions for unchanged lines.
    dialogue_path = ASSETS / 'dialogue.json'
    if dialogue_path.exists():
        previous = json.loads(dialogue_path.read_text())
        translations = {cue['text']: cue['translations'] for cue in previous.get('subtitles', [])
                        if cue.get('translations')}
        for cue in speech['subtitles']:
            if cue['text'] in translations:
                cue['translations'] = translations[cue['text']]
    dialogue_path.write_text(json.dumps(speech, ensure_ascii=False, indent=2) + '\n')
    (ASSETS / 'performance.json').write_text(json.dumps(perf, separators=(',', ':'), allow_nan=False) + '\n')
    print(f'{duration:.3f}s, {len(speech["mouthCues"])} mouth cues, {len(perf["times"])} authored samples')


if __name__ == '__main__':
    main()
