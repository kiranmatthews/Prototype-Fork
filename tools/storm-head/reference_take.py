"""Retarget a synchronized Rusty Rails reference to Storm and Bone Man."""
import argparse
import json
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.spatial.transform import Rotation, Slerp

ASSETS = Path(__file__).resolve().parents[2] / 'public/characters/storm-head'
FRONT = np.array([0., 0., 1.])


def unit(v):
    return v / max(np.linalg.norm(v), 1e-8)


def clamp01(v):
    return np.clip(v, 0, 1)


def smooth(v):
    u = clamp01(v)
    return u * u * (3 - 2 * u)


def basis(x, y):
    x = unit(x)
    z = unit(np.cross(x, y))
    return Rotation.from_matrix(np.column_stack([x, np.cross(z, x), z]))


def amount(rotation, weight):
    return Rotation.from_rotvec(rotation.as_rotvec() * np.asarray(weight)[..., None])


def smooth_quats(q, sigma):
    q = np.array(q)
    for i in range(1, len(q)):
        if q[i] @ q[i-1] < 0:
            q[i] *= -1
    return Rotation.from_quat(gaussian_filter1d(q, sigma, axis=0, mode='nearest'))


def retarget_body(raw, source_time):
    frames = raw['frames']
    source = np.array([f['time'] for f in frames])
    aspect = raw['aspect']
    # Fill a detector dropout from its two valid neighbours before smoothing.
    valid = [i for i, f in enumerate(frames) if f['world'] is not None]
    def landmarks(key, scale):
        values = np.array([frames[i][key] for i in valid]) * scale
        series = values.reshape(len(valid), -1).T
        filled = np.stack([np.interp(source, source[valid], col) for col in series], axis=1)
        return gaussian_filter1d(filled.reshape(-1, *values.shape[1:]), .72, axis=0, mode='nearest')
    world = landmarks('world', [1, -1, -1, 1])
    image = landmarks('image', [aspect, -1, -aspect, 1])
    joints = {}
    accents = {'torso': [], 'left': [], 'right': []}
    torso = []
    def put(name, rot):
        joints.setdefault(name, []).append(rot.as_quat())
    def aim(a, b, resting=False):
        direction = unit(w[b,:3] - w[a,:3])
        depth = np.clip(direction[2], -.85, .89)
        if resting:  # a wrist below the portrait has unreliable estimated depth
            depth = .25 + .28 * depth
        xy = unit(im[b,:2] - im[a,:2])
        return unit(np.r_[xy * np.sqrt(1 - depth * depth), depth] * .77 + direction * .23)

    for i, f in enumerate(frames):
        w, im = world[i], image[i]
        shoulder = (w[11,:3] + w[12,:3]) / 2
        hips = (w[23,:3] + w[24,:3]) / 2
        measured = basis(w[11,:3] - w[12,:3], shoulder - hips)
        if i == 0:
            neutral = measured
        torso_rot = amount(measured * neutral.inv(), .85)
        pitch = torso_rot.as_euler('YXZ')[1]
        load = smooth((pitch - .045)/.19)
        torso_rot = torso_rot * Rotation.from_rotvec([.085 * load, 0, 0])
        accents['torso'].append(-load)
        # Split the measured lean/turn at the lumbar and thoracic joints.
        spine = amount(torso_rot, .47)
        put('spine', spine)
        put('chest', spine.inv() * torso_rot)
        torso.append(torso_rot.as_quat())
        for side, sign, sh in [('Left', 1, 11), ('Right', -1, 12)]:
            el, wr = sh+2, sh+4
            upper = aim(sh, el)
            lower = aim(el, wr, im[wr,1] < -.95 and im[wr,3] < .60)
            # Both hands hang below the portrait before the first lift and
            # after the cross-chest sweep. The detector can fold a hidden
            # forearm upwards, so settle it along the visible hanging sleeve.
            bookend = max(1-smooth((source[i]-.08)/.22), smooth((source[i]-6.55)/.39))
            hidden = not f[side.lower()] and im[wr,1] < -.92 and im[wr,3] < .60
            settle = bookend if hidden else 0
            if hidden:
                hang = smooth((-upper[1]-.38)/.43) * smooth((-im[wr,1]-.88)/.23)
                hang *= 1-smooth((im[wr,3]-.23)/.37)
                blend = max(settle, hang)
                lower = unit((1-blend)*lower + blend*np.array([.06*sign,-.95,.30]))
                upper = unit((1-.6*settle)*upper + .6*settle*np.array([.18*sign,-.97,.14]))
            # Bone Man's head is wider than the actor's. Open the outside arc
            # of the raised arms, leaving the cross-chest gesture untouched.
            outside = smooth((sign * (im[wr,0] - im[sh,0]) - .015)/.18)
            raised = smooth((im[wr,1] - im[sh,1] + .03)/.42)
            space = outside * raised
            upper = unit(upper + np.array([.22*sign, .035, -.12])*space)
            lower = unit(lower + np.array([.19*sign, .03, -.09])*space)
            accents[side.lower()].append(raised * (.55 + .45 * outside))
            # Let the collar rise with an overhead reach. The inverse below
            # preserves the captured upper-arm direction after this shoulder lift.
            lift = smooth((upper[1] + .52) / 1.16)
            collar = Rotation.from_rotvec([0, 0, sign * lift * .19])
            put('clavicle' + side, collar)
            bend = np.arccos(np.clip(upper @ lower, -1, 1))
            bend = np.clip(bend, .10, 2.50)
            palmward = lower - upper * (upper @ lower)
            # A nearly straight elbow has an ambiguous twist. Give it a gentle forward bend.
            palmward += (FRONT - upper * upper[2]) * max(0, .30 - np.linalg.norm(palmward))
            arm = basis(np.cross(-upper, palmward), -upper)
            elbow = Rotation.from_rotvec([-bend, 0., 0.])
            put('shoulder' + side, (torso_rot * collar).inv() * arm)
            put('elbow' + side, elbow)
            hand = f[side.lower()]
            # Pose landmarks keep a palm direction when fingers move beyond the portrait.
            forward = unit((w[sh+6,:3] + w[sh+8,:3]) / 2 - w[wr,:3])
            knuckles = unit(w[sh+6,:3] - w[sh+8,:3]) * sign
            curls = [.20, .23, .27, .24]
            if hand:
                pts = np.array(hand)[:,:3] * [aspect, -1, -aspect]
                forward = unit(pts[9] - pts[0])
                knuckles = unit(pts[17] - pts[5]) * sign
                curls = []
                for a, b, c, d in [(5,6,7,8),(9,10,11,12),(17,18,19,20),(1,2,3,4)]:
                    angle = np.arccos(np.clip(unit(pts[b]-pts[a]) @ unit(pts[d]-pts[c]), -1, 1))
                    curls.append(float(clamp01(angle / 2.65)))
            elif upper[1] > -.2:
                curls = [.10, .13, .17, .16]
            forearm = arm * elbow
            palm = basis(knuckles, -forward)
            below = max(settle, smooth((-im[wr,1]-.93)/.20) * (1-smooth((im[wr,3]-.15)/.50)))
            if not hand and below:
                relaxed = basis(np.cross(-lower, [sign,0,0]), -lower)
                palm = palm * amount(palm.inv() * relaxed, below)
            # The glove has a medial palm mount and an editable rest orientation.
            # Store its desired visual orientation in wrist-parent space.
            local_palm = forearm.inv() * palm
            put('palm' + side, local_palm)
            for digit,curl in zip(('Index','Middle','Outer','Thumb'), curls):
                for joint, angle in [('Proximal', .94), ('Distal', 1.04)] if digit == 'Thumb' else [('Proximal', .92), ('Middle', 1.28), ('Distal', 1.08)]:
                    spread = {'Index': -.07, 'Outer': .08}.get(digit, 0) * sign if joint == 'Proximal' else 0
                    name = ('thumb' if digit == 'Thumb' else 'finger' + digit) + joint + side
                    put(name, Rotation.from_euler('XYZ', [.06 + angle*curl, 0, spread]))
    def sample(series, blur):
        return Slerp(source, smooth_quats(series, blur))(np.clip(source_time, source[0], source[-1]))
    output = {k:sample(v, 1.55 if k.startswith('palm') else .85).as_quat().round(5).tolist() for k,v in joints.items()}
    # A short counter-motion follows each change in extension. It decays as
    # the actor settles, and never changes the planted legs.
    lengths = {}
    for key,data in accents.items():
        signal = gaussian_filter1d(data, .90)
        previous = np.interp(source-.12, source, signal)
        values = np.clip(signal + .28*(signal-previous), -1, 1)
        lengths[key] = np.interp(source_time, source, values).round(4).tolist()
    return output, sample(torso, .85), lengths


def bake(name, face, body=None):
    baseline = json.loads((ASSETS/'performance.json').read_text())
    dialogue = json.loads((ASSETS/'dialogue.json').read_text())['metadata']
    times = np.array(baseline['times'])
    source_time = times - dialogue['leadingSilence']
    start, end = dialogue['speechStart'], dialogue['speechEnd']
    mix = smooth((times-start+.17)/.22) * (1-smooth((times-end)/.24))
    source = np.array(face['times'])
    valid = np.array(face['tracked'], dtype=bool)
    sample_t = np.clip(source_time, source[valid][0], source[valid][-1])
    weights = gaussian_filter1d(np.array(face['weights'])[valid], .48, axis=0, mode='nearest')
    captured = {k:np.interp(sample_t, source[valid], v) for k,v in zip(face['channels'], weights.T)}
    # Storm has its own brow proportions and broad cartoon mouth corners.
    # Keep the reference's asymmetry, flatten the tracker’s stylized brow bias.
    for key in captured:
        if key.startswith('brow'): captured[key] *= .72
    left, right = captured['mouthSmileLeft'], captured['mouthSmileRight']
    captured['Face_Smile'] = np.minimum(left, right) * .57
    captured['Face_Smirk'] = np.maximum(0, left-right) * .43
    captured['mouthSmileLeft'], captured['mouthSmileRight'] = left*.62, right*.62
    # The two stylized reference eyes have different neutral tracker scores.
    # Retain the shared direction and avoid pulling the pupils towards one another.
    horizontal = .37 * (captured['eyeLookOutLeft'] - captured['eyeLookInLeft'] +
                        captured['eyeLookInRight'] - captured['eyeLookOutRight'])
    vertical = .34 * (captured['eyeLookUpLeft'] - captured['eyeLookDownLeft'] +
                      captured['eyeLookUpRight'] - captured['eyeLookDownRight'])
    for direction, keys in [(horizontal, ('eyeLookOutLeft','eyeLookInRight')),
                            (-horizontal, ('eyeLookInLeft','eyeLookOutRight')),
                            (vertical, ('eyeLookUpLeft','eyeLookUpRight')),
                            (-vertical, ('eyeLookDownLeft','eyeLookDownRight'))]:
        for key in keys: captured[key] = np.maximum(0, direction)
    baseline_channels = dict(zip(baseline['channels'], np.array(baseline['weights']).T))
    supported = ('brow', 'cheek', 'eyeBlink', 'eyeLook', 'mouthSmile', 'mouthFrown', 'mouthStretch',
                 'mouthUpperUp', 'mouthLowerDown', 'mouthRoll', 'mouthPucker', 'mouthFunnel', 'jawOpen', 'mouthClose', 'Face_')
    channels = sorted(k for k in captured if k.startswith(supported))
    values = np.stack([captured[k]*mix + baseline_channels.get(k, 0)*(1-mix) for k in channels], axis=1)
    orient = Slerp(source[valid], smooth_quats(np.array(face['rotations'])[valid], .60))(sample_t)
    # The facial tracker measures the head relative to the camera. Remove the
    # body turn already played by the rib cage so the neck does not double it.
    body_tracks = {}
    if body:
        body_tracks, torso, lengths = retarget_body(body, source_time)
        orient = torso.inv() * orient
    base_rot = Rotation.from_quat(baseline['rotations'])
    rotation = base_rot * amount(base_rot.inv() * orient, mix)
    track = dict(version=1, source=name, times=baseline['times'], channels=channels,
                 weights=values.round(4).tolist(), rotations=rotation.as_quat().round(5).tolist())
    if body_tracks:
        track['bodyRotations'] = body_tracks
        track['bodyAccents'] = lengths
    (ASSETS / ('performance-' + name + '.json')).write_text(json.dumps(track, separators=(',', ':'), allow_nan=False) + '\n')
    print(name, len(times), 'samples,',len(body_tracks),'body tracks')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('take', choices=['kling','avatar'])
    parser.add_argument('face', type=Path)
    parser.add_argument('--body', type=Path)
    args = parser.parse_args()
    if (args.take == 'avatar') != bool(args.body): parser.error('Supply the body capture for the avatar take')
    bake(args.take, json.loads(args.face.read_text()), json.loads(args.body.read_text()) if args.body else None)
