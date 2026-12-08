"""Refine Storm's 60 Hz ElevenLabs / HeyGen performance into a smooth, super-expressive cartoon take.

Pure Python (standard library only). Reads the retargeted avatar performance JSON
from reference_take.py along with dialogue.json and dialogue.wav, and bakes:
- Smooth, velocity-limited body & head motion with hierarchical arm/wrist/finger follow-through
- Living breathing bookends, anticipatory inhale, face-clear hot-cup reach, and an alive 'rusty rails' finish
- Super-expressive cartoon facial acting across Storm's Blender Studio morph targets
  (asymmetric brows, Duchenne cheek squints, comic squash/compression, slurp cheek puff,
  stoked skate grit, crisp Pixar-style eye saccades, and five natural blinks)
- Expressive torso & arm segment elasticity accents with finite settles and planted feet

Usage:
  python3 tools/storm-head/polish_avatar_take.py <input-avatar.json> [output.json]
"""
import argparse
import json
import math
import struct
import wave
from pathlib import Path

ASSETS = Path(__file__).resolve().parents[2] / "public/characters/storm-head"


# ---------- Pure-Python math & quaternion utilities ----------

def clamp(x, lo, hi):
    return lo if x < lo else hi if x > hi else x


def clamp01(x):
    return clamp(x, 0.0, 1.0)


def smoothstep(x):
    u = clamp01(x)
    return u * u * (3.0 - 2.0 * u)


def smootherstep(x):
    u = clamp01(x)
    return u * u * u * (u * (u * 6.0 - 15.0) + 10.0)


def lerp(a, b, t):
    return a + (b - a) * t


def qnorm(q):
    n = math.sqrt(q[0]*q[0] + q[1]*q[1] + q[2]*q[2] + q[3]*q[3])
    if n < 1e-12:
        return [0.0, 0.0, 0.0, 1.0]
    return [c / n for c in q]


def qdot(a, b):
    return a[0]*b[0] + a[1]*b[1] + a[2]*b[2] + a[3]*b[3]


def qconj(q):
    return [-q[0], -q[1], -q[2], q[3]]


def qmul(a, b):
    ax, ay, az, aw = a
    bx, by, bz, bw = b
    return [
        aw*bx + ax*bw + ay*bz - az*by,
        aw*by - ax*bz + ay*bw + az*bx,
        aw*bz + ax*by - ay*bx + az*bw,
        aw*bw - ax*bx - ay*by - az*bz,
    ]


def qslerp(a, b, t):
    d = qdot(a, b)
    if d < 0.0:
        b = [-c for c in b]
        d = -d
    if d > 0.9999:
        return qnorm([lerp(x, y, t) for x, y in zip(a, b)])
    theta = math.acos(min(1.0, d))
    s = math.sin(theta)
    w1 = math.sin((1.0 - t) * theta) / s
    w2 = math.sin(t * theta) / s
    return qnorm([w1*x + w2*y for x, y in zip(a, b)])


def qangle_deg(a, b):
    return math.degrees(2.0 * math.acos(min(1.0, abs(qdot(a, b)))))


def euler_yxz_to_quat(pitch_deg, yaw_deg, roll_deg):
    p = math.radians(pitch_deg) * 0.5
    y = math.radians(yaw_deg) * 0.5
    r = math.radians(roll_deg) * 0.5
    qy = [0.0, math.sin(y), 0.0, math.cos(y)]
    qx = [math.sin(p), 0.0, 0.0, math.cos(p)]
    qz = [0.0, 0.0, math.sin(r), math.cos(r)]
    return qnorm(qmul(qmul(qy, qx), qz))


def q_from_rotvec(rx, ry, rz):
    ang = math.sqrt(rx*rx + ry*ry + rz*rz)
    if ang < 1e-10:
        return [0.0, 0.0, 0.0, 1.0]
    s = math.sin(ang * 0.5) / ang
    return [rx * s, ry * s, rz * s, math.cos(ang * 0.5)]


def q_to_rotvec(q):
    q = qnorm(q)
    if q[3] < 0.0:
        q = [-c for c in q]
    vlen = math.sqrt(q[0]*q[0] + q[1]*q[1] + q[2]*q[2])
    if vlen < 1e-10:
        return [0.0, 0.0, 0.0]
    ang = 2.0 * math.atan2(vlen, q[3])
    s = ang / vlen
    return [q[0] * s, q[1] * s, q[2] * s]


def q_scale(q, factor):
    rv = q_to_rotvec(q)
    return q_from_rotvec(rv[0]*factor, rv[1]*factor, rv[2]*factor)


def ensure_continuity(quats):
    out = [list(qnorm(quats[0]))]
    for i in range(1, len(quats)):
        q = list(qnorm(quats[i]))
        if qdot(q, out[-1]) < 0.0:
            q = [-c for c in q]
        out.append(q)
    return out


def gaussian_smooth_1d(vals, sigma_samples):
    if sigma_samples <= 1e-6:
        return list(vals)
    n = len(vals)
    radius = max(1, int(math.ceil(sigma_samples * 3.5)))
    kernel = [math.exp(-0.5 * (k / sigma_samples) ** 2) for k in range(-radius, radius + 1)]
    ksum = sum(kernel)
    kernel = [w / ksum for w in kernel]
    out = [0.0] * n
    for i in range(n):
        acc = 0.0
        for k, w in enumerate(kernel, -radius):
            j = min(n - 1, max(0, i + k))
            acc += vals[j] * w
        out[i] = acc
    return out


def gaussian_smooth_quats(quats, sigma_samples):
    cont = ensure_continuity(quats)
    if sigma_samples <= 1e-6:
        return cont
    cols = [gaussian_smooth_1d([q[c] for q in cont], sigma_samples) for c in range(4)]
    return ensure_continuity([[cols[0][i], cols[1][i], cols[2][i], cols[3][i]] for i in range(len(cont))])


def shift_quats(quats, times, delay_s):
    if abs(delay_s) < 1e-6:
        return [list(q) for q in quats]
    n = len(times)
    out = []
    j = 0
    for t in times:
        ts = clamp(t - delay_s, times[0], times[-1])
        while j < n - 2 and times[j + 1] < ts:
            j += 1
        while j > 0 and times[j] > ts:
            j -= 1
        span = times[j + 1] - times[j]
        u = clamp01((ts - times[j]) / span) if span > 1e-9 else 0.0
        out.append(qslerp(quats[j], quats[j + 1], u))
    return ensure_continuity(out)


def limit_angular_speed(quats, dt, max_deg_per_s, passes=4):
    seq = ensure_continuity(quats)
    n = len(seq)
    max_step = max_deg_per_s * dt
    for _ in range(passes):
        fwd = [list(seq[0])]
        for i in range(1, n):
            ang = qangle_deg(fwd[-1], seq[i])
            fwd.append(qslerp(fwd[-1], seq[i], max_step / ang) if ang > max_step and ang > 1e-6 else list(seq[i]))
        bwd = [None] * n
        bwd[-1] = list(seq[-1])
        for i in range(n - 2, -1, -1):
            ang = qangle_deg(bwd[i + 1], seq[i])
            bwd[i] = qslerp(bwd[i + 1], seq[i], max_step / ang) if ang > max_step and ang > 1e-6 else list(seq[i])
        seq = ensure_continuity([qslerp(fwd[i], bwd[i], 0.5) for i in range(n)])
    return seq


def curve(t, keys):
    if t <= keys[0][0]:
        return list(keys[0][1:])
    for i in range(1, len(keys)):
        if t <= keys[i][0]:
            t0, t1 = keys[i - 1][0], keys[i][0]
            u = smoothstep((t - t0) / max(1e-9, t1 - t0))
            return [lerp(a, b, u) for a, b in zip(keys[i - 1][1:], keys[i][1:])]
    return list(keys[-1][1:])


def saccade_curve(t, stops):
    """Crisp eye saccade curve: each stop is (arrive_t, hold_until_t, h, v)."""
    if t <= stops[0][1]:
        return [stops[0][2], stops[0][3]]
    for i in range(1, len(stops)):
        prev, curr = stops[i - 1], stops[i]
        if t < curr[0]:
            u = smootherstep((t - prev[1]) / max(0.04, curr[0] - prev[1]))
            return [lerp(prev[2], curr[2], u), lerp(prev[3], curr[3], u)]
        if t <= curr[1]:
            return [curr[2], curr[3]]
    return [stops[-1][2], stops[-1][3]]


def pulse(t, center, half_width, peak=1.0, asymmetry=1.0):
    d = t - center
    w = half_width * (asymmetry if d < 0 else (2.0 - asymmetry))
    if abs(d) >= max(1e-6, w):
        return 0.0
    return peak * 0.5 * (1.0 + math.cos(math.pi * d / w))


def blink_curve(t, center, duration_scale=1.0):
    """Fast lid closure (63ms), brief hold (24ms), smooth elastic opening (153ms)."""
    dt = (t - center) / duration_scale
    if dt < -0.075 or dt > 0.165:
        return 0.0
    if dt < -0.012:
        return smootherstep((dt + 0.075) / 0.063)
    if dt <= 0.012:
        return 1.0
    return 1.0 - smoothstep((dt - 0.012) / 0.153)


def audio_rms_envelope(wav_path, times):
    with wave.open(str(wav_path), "rb") as w:
        rate = w.getframerate()
        raw = w.readframes(w.getnframes())
    samples = struct.unpack("<" + "h" * (len(raw) // 2), raw)
    n_s = len(samples)
    win = int(0.055 * rate)
    env = []
    for t in times:
        c = int(t * rate)
        i0, i1 = max(0, c - win // 2), min(n_s, c + win // 2)
        if i1 <= i0:
            env.append(0.0)
        else:
            s2 = sum(samples[k] * samples[k] for k in range(i0, i1))
            env.append(math.sqrt(s2 / (i1 - i0)) / 32768.0)
    peak = max(env) or 1.0
    return gaussian_smooth_1d([clamp01(v / (peak * 0.85)) for v in env], 2.2)


# ---------- Authored Cartoon Acting Curves (absolute timeline seconds, 0..9.228s) ----------
# Subtitles:
#   0.88 - 2.19: Alright dudes,
#   2.56 - 3.57: time to slurp back
#   3.57 - 4.39: a hot cup of
#   4.39 - 6.13: mama June's hot boilene
#   6.28 - 7.22: and shred these
#   7.22 - 8.24: rusty rails

BLINKS = [
    (0.56, 1.05),   # friendly opening blink before inhale
    (2.34, 0.95),   # breath & turn after "Alright dudes,"
    (4.26, 0.90),   # quick lively blink after "a hot cup of"
    (6.14, 0.90),   # crisp gear-shift blink right between "boilene" and "and shred"
    (8.48, 1.10),   # warm relaxed closing blink into the ending grin
]

# World-facing head orientation (pitch, yaw, roll in degrees).
# Pitch stays within [-9.5°, +9.5°] so chin-up accents stay lively without exposing
# the underside neck seal or forcing the eyes into an extreme downward roll.
HEAD_KEYS = [
    (0.00,  -2.6,  +4.0,  -3.0),
    (0.45,  -2.2,  +4.6,  -3.4),
    (0.70,  +3.2,  +2.4,  -1.6),  # anticipatory dip / inhale before "Alright!"
    (0.96,  -5.5,  +1.0,  -4.4),  # upbeat lift on "AL-"
    (1.38,  -9.2,  -1.2,  -6.2),  # stoked surfer toss on "-RIGHT!"
    (1.68,  -3.5,  -4.2,  -2.0),  # rhythmic bounce-settle into "dudes"
    (1.96,  -6.2,  -5.8,  -7.2),  # cheeky surfer tilt on "DUUUDES,"
    (2.36,  -1.0,  -2.2,  -3.2),  # breath pause & pivot
    (2.68,  +2.4,  +3.0,  -7.8),  # lively head-cock on "time to"
    (3.12,  +5.2, -10.2,  +5.6),  # comic lean-in on "SLURP"
    (3.45,  -4.8, -11.5,  +6.8),  # upbeat rebound on "BACK!"
    (3.88,  -7.0,  -1.2,  -5.4),  # delighted lift on "a HOT"
    (4.18,  +3.8,  +5.2,  -6.5),  # appreciative nod-down on "CUP of"
    (4.62,  -3.2,  -7.2,  +6.2),  # warm affectionate sway on "MA-MA"
    (4.98,  -5.2, -10.5,  +7.8),  # cozy tilt on "JUNE'S"
    (5.32,  +2.2,  -1.8,  -2.8),  # gather dip on "HOT"
    (5.64,  -9.0,  +2.5,  -7.4),  # peak joyful pop on "BOIL-ENE!"
    (6.02,  -5.2,  -4.5,  -2.5),  # proud grin-hold
    (6.24,  +4.8,  -3.0,  +2.0),  # crisp anticipation tuck before "SHRED!"
    (6.60,  +8.5,  +3.6,  -3.6),  # intense leaned-in skate grit on "and SHRED"
    (7.02,  -2.5, +11.8,  -5.6),  # sharp slash-glance toward the rails on "these"
    (7.46,  +5.0,  +6.4,  +3.8),  # gritty punch nod on "RUS-TY"
    (7.80,  -6.5,  +8.6,  -6.4),  # triumphant radical toss on "RAAAILS!"
    (8.18,  -1.0,  +5.2,  -1.8),  # elastic settle pass
    (8.56,  -2.6,  +4.4,  -3.2),  # arrival into warm closing grin
    (8.92,  -2.0,  +3.9,  -2.6),  # living breath micro-sway
    (9.23,  -2.2,  +4.1,  -2.8),
]

# Crisp eye saccade stops: (arrive_t, hold_until_t, h (+ = viewer-right/rails), v (+ = up)).
# Eyes snap quickly (~100ms) ~100ms BEFORE each head turn and hold clear focus.
GAZE_STOPS = [
    (0.00, 0.48, +0.11, +0.02),
    (0.60, 0.80, +0.06, +0.10),
    (0.92, 1.56, +0.04, -0.08),  # bright camera contact on "ALRIGHT!"
    (1.68, 2.18, +0.16, -0.02),  # cheeky surfer eye-lock on "DUUUDES,"
    (2.30, 2.52, -0.08, -0.04),  # dart during breath blink leading turn
    (2.62, 2.86, +0.20, +0.08),  # lively dart on "time to"
    (2.98, 3.26, -0.32, -0.20),  # mischievous slurp glance
    (3.36, 3.74, -0.10, +0.04),  # snap back to viewer on "BACK!"
    (3.86, 4.18, +0.24, -0.22),  # playful glance down at imaginary hot cup
    (4.30, 4.78, -0.12, +0.04),  # warm eye lock on "MA-MA"
    (4.90, 5.14, -0.22, -0.04),  # cozy tilt glance on "JUNE'S"
    (5.26, 5.96, +0.08, -0.04),  # delighted eye contact through "HOT BOILENE!"
    (6.10, 6.26, +0.04, +0.08),  # focused snap on pre-shred breath
    (6.38, 6.72, +0.18, +0.18),  # intense fierce gaze up under furrowed brows on "SHRED!"
    (6.84, 7.16, +0.44, -0.02),  # sharp flick toward the rails on "these"
    (7.28, 7.60, +0.16, +0.10),  # back to viewer on "RUS-TY"
    (7.72, 8.06, +0.30, +0.04),  # stoked hyped look on "RAAAILS!"
    (8.22, 9.23, +0.12, +0.03),  # warm confident camera lock
]

# Calibrated super-expressive cartoon facial arcs.
# BrowDown is balanced against Face_Angry / Face_Compressed's built-in brow drop
# so eyebrows stay bold and expressive without clipping into the eyes.
# Columns: (t, smile, smirk, angry, annoyed, comp, csL, csR, puff, bIn, bOutL, bOutR, bDnL, bDnR, lid)
FACE_KEYS = [
    # t     smil  smrk  angr  anny  comp  csL   csR   puff  bIn   bOutL bOutR bDnL  bDnR  lid
    (0.00,  0.74, 0.24, 0.00, 0.00, 0.00, 0.38, 0.32, 0.00, 0.08, 0.34, 0.14, 0.04, 0.14, 0.10),
    (0.48,  0.78, 0.28, 0.00, 0.00, 0.00, 0.42, 0.36, 0.00, 0.10, 0.40, 0.16, 0.04, 0.16, 0.11),
    (0.72,  0.36, 0.18, 0.00, 0.00, 0.24, 0.30, 0.28, 0.14, 0.24, 0.56, 0.42, 0.08, 0.08, 0.04),  # inhale squash
    (0.95,  0.62, 0.22, 0.00, 0.00, 0.00, 0.58, 0.54, 0.00, 0.48, 0.88, 0.70, 0.00, 0.00, 0.00),  # "AL-" pop open
    (1.42,  0.72, 0.26, 0.00, 0.00, 0.00, 0.68, 0.62, 0.00, 0.54, 0.94, 0.76, 0.00, 0.00, 0.02),  # "-RIGHT!" joyful peak
    (1.94,  0.40, 0.60, 0.00, 0.16, 0.00, 0.58, 0.62, 0.26, 0.08, 0.88, 0.18, 0.00, 0.28, 0.16),  # "DUUUDES," surfer cocked brow
    (2.36,  0.54, 0.36, 0.00, 0.00, 0.26, 0.48, 0.44, 0.10, 0.16, 0.46, 0.26, 0.08, 0.14, 0.06),  # breath squash
    (2.68,  0.48, 0.48, 0.00, 0.00, 0.00, 0.50, 0.46, 0.00, 0.36, 0.80, 0.54, 0.00, 0.10, 0.00),  # "time to" bright pop
    (3.12,  0.20, 0.40, 0.00, 0.12, 0.36, 0.72, 0.68, 0.68, 0.04, 0.12, 0.62, 0.24, 0.04, 0.20),  # "SLURP" comic puff + squash
    (3.44,  0.66, 0.30, 0.00, 0.00, 0.00, 0.62, 0.58, 0.00, 0.48, 0.86, 0.74, 0.00, 0.00, 0.00),  # "BACK!" pop open
    (3.86,  0.66, 0.24, 0.00, 0.00, 0.00, 0.66, 0.62, 0.00, 0.56, 0.90, 0.80, 0.00, 0.00, 0.00),  # "a HOT" delighted
    (4.20,  0.46, 0.46, 0.00, 0.10, 0.16, 0.56, 0.58, 0.28, 0.16, 0.68, 0.24, 0.04, 0.22, 0.14),  # "cup of" savory smirk
    (4.65,  0.68, 0.34, 0.00, 0.00, 0.00, 0.74, 0.72, 0.00, 0.42, 0.66, 0.56, 0.00, 0.04, 0.16),  # "MA-MA" affectionate squint
    (5.00,  0.56, 0.44, 0.00, 0.08, 0.00, 0.66, 0.68, 0.20, 0.28, 0.78, 0.42, 0.00, 0.14, 0.15),  # "JUNE'S" cozy charm
    (5.36,  0.38, 0.22, 0.00, 0.00, 0.28, 0.54, 0.52, 0.38, 0.18, 0.40, 0.32, 0.12, 0.12, 0.06),  # "HOT B-" gather squash
    (5.66,  0.76, 0.28, 0.00, 0.00, 0.00, 0.78, 0.74, 0.00, 0.56, 0.96, 0.84, 0.00, 0.00, 0.00),  # "BOIL-ENE!" peak cartoon joy
    (6.02,  0.66, 0.40, 0.00, 0.00, 0.00, 0.68, 0.64, 0.00, 0.34, 0.76, 0.52, 0.00, 0.08, 0.06),  # grin hold
    (6.22,  0.16, 0.30, 0.18, 0.08, 0.34, 0.56, 0.58, 0.14, 0.02, 0.08, 0.08, 0.26, 0.30, 0.12),  # gear-shift squash
    (6.60,  0.14, 0.54, 0.44, 0.08, 0.08, 0.74, 0.76, 0.00, 0.00, 0.04, 0.02, 0.36, 0.44, 0.18),  # "and SHRED!" fierce skate grit
    (7.02,  0.26, 0.64, 0.30, 0.08, 0.00, 0.68, 0.72, 0.00, 0.04, 0.64, 0.06, 0.12, 0.48, 0.14),  # "these" cocky asymmetric shred
    (7.44,  0.34, 0.66, 0.26, 0.06, 0.08, 0.70, 0.72, 0.10, 0.06, 0.74, 0.10, 0.08, 0.44, 0.12),  # "RUS-TY" radical smirk
    (7.80,  0.74, 0.38, 0.06, 0.00, 0.00, 0.76, 0.72, 0.00, 0.44, 0.90, 0.72, 0.00, 0.08, 0.02),  # "RAAAILS!" triumphant grin
    (8.24,  0.66, 0.36, 0.00, 0.00, 0.08, 0.60, 0.56, 0.00, 0.22, 0.58, 0.34, 0.04, 0.16, 0.08),  # rebound settle
    (8.58,  0.76, 0.30, 0.00, 0.00, 0.00, 0.46, 0.40, 0.00, 0.10, 0.40, 0.18, 0.04, 0.16, 0.10),  # warm closing grin (>0.6)
    (8.92,  0.80, 0.32, 0.00, 0.00, 0.00, 0.48, 0.42, 0.00, 0.12, 0.44, 0.18, 0.04, 0.16, 0.11),  # living breath swell
    (9.23,  0.76, 0.28, 0.00, 0.00, 0.00, 0.44, 0.38, 0.00, 0.10, 0.38, 0.16, 0.04, 0.15, 0.10),
]


def polish_track(source_path, output_path, dialogue_path=ASSETS / "dialogue.json", wav_path=ASSETS / "dialogue.wav"):
    orig = json.loads(Path(source_path).read_text())
    dialogue = json.loads(Path(dialogue_path).read_text())
    times = orig["times"]
    n = len(times)
    dt = times[1] - times[0]
    rms = audio_rms_envelope(wav_path, times)

    # ---------- 1. Smooth body joints + hierarchical arm follow-through ----------
    body = {name: ensure_continuity(seq) for name, seq in orig["bodyRotations"].items()}

    # Moderate excessive forward torso lunge right around "SHRED" (6.5s) slightly
    # so Storm's hair keeps comfortable headroom in the close-up frame.
    for i, t in enumerate(times):
        lunge_trim = pulse(t, 6.52, 0.38, 1.0)
        if lunge_trim > 0.001:
            body["spine"][i] = qnorm(qmul(body["spine"][i], euler_yxz_to_quat(-2.2 * lunge_trim, 0.0, 0.0)))
            body["chest"][i] = qnorm(qmul(body["chest"][i], euler_yxz_to_quat(-2.4 * lunge_trim, 0.0, 0.0)))

    # Clear the left glove outward away from Storm's left eye during "a hot cup of" (3.55..4.35s)
    # so the raised presenting hand frames the shot cleanly instead of covering his face.
    for i, t in enumerate(times):
        clear_face = pulse(t, 3.92, 0.48, 1.0)
        if clear_face > 0.001:
            body["shoulderLeft"][i] = qnorm(qmul(body["shoulderLeft"][i], euler_yxz_to_quat(8.0 * clear_face, -6.0 * clear_face, 16.0 * clear_face)))
            body["elbowLeft"][i] = qnorm(qmul(body["elbowLeft"][i], euler_yxz_to_quat(12.0 * clear_face, 0.0, 0.0)))

    # Remove harsh mocap spikes, smooth geodesically, and layer natural follow-through lag
    # down the kinematic chain (spine -> chest -> clavicle -> shoulder -> elbow -> palm -> fingers).
    joint_cfg = {
        "spine":    (0.055,  42.0, 0.000),
        "chest":    (0.055,  48.0, 0.014),
        "clavicle": (0.065,  38.0, 0.018),
        "shoulder": (0.075, 195.0, 0.022),
        "elbow":    (0.080, 175.0, 0.036),
        "palm":     (0.095, 155.0, 0.052),
        "finger":   (0.065, 180.0, 0.065),
        "thumb":    (0.065, 180.0, 0.065),
    }
    for name in list(body.keys()):
        sigma_s, vmax, delay_s = next(v for prefix, v in joint_cfg.items() if name.startswith(prefix))
        seq = limit_angular_speed(body[name], dt, vmax, passes=4)
        seq = gaussian_smooth_quats(seq, sigma_s / dt)
        body[name] = shift_quats(seq, times, delay_s)

    # Layer living bookend breath, anticipatory inhale, and an energetic finishing
    # surfer/skater flourish through "rusty rails" (7.30..8.18s) before settling low by 8.65s.
    for i, t in enumerate(times):
        breath = math.sin(2.0 * math.pi * (t * 0.42 + 0.1))
        bookend_life = clamp01(1.0 - smoothstep((t - 0.55) / 0.45) + smoothstep((t - 7.80) / 0.55))
        inhale_open = pulse(t, 0.72, 0.28, 1.0, 0.85)
        rusty_beat = pulse(t, 7.48, 0.34, 1.0, 0.85)
        rails_beat = pulse(t, 7.84, 0.44, 1.0, 0.80)
        settle_end = smoothstep((t - 8.20) / 0.46)

        sp_delta = euler_yxz_to_quat(
            1.4 * breath * bookend_life - 2.2 * inhale_open + 2.4 * rusty_beat - 2.8 * rails_beat,
            1.2 * math.sin(t * 1.1) * bookend_life + 2.0 * rusty_beat + 3.2 * rails_beat,
            0.8 * math.cos(t * 0.9) * bookend_life - 1.6 * rails_beat,
        )
        ch_delta = euler_yxz_to_quat(
            1.6 * breath * bookend_life - 2.6 * inhale_open + 2.8 * rusty_beat - 3.4 * rails_beat,
            1.0 * math.sin(t * 1.1 - 0.3) * bookend_life + 2.2 * rusty_beat + 3.6 * rails_beat,
            0.9 * math.cos(t * 0.9 - 0.3) * bookend_life - 2.0 * rails_beat,
        )
        body["spine"][i] = qnorm(qmul(body["spine"][i], sp_delta))
        body["chest"][i] = qnorm(qmul(body["chest"][i], ch_delta))

        for side, sign in (("Left", 1.0), ("Right", -1.0)):
            clav_z = sign * (1.8 * breath * bookend_life + 3.2 * inhale_open + 3.5 * rails_beat)
            body["clavicle" + side][i] = qnorm(qmul(body["clavicle" + side][i], euler_yxz_to_quat(0.0, 0.0, clav_z)))

            # Keep a lively finishing flourish on "rusty rails" (especially left arm sweeping
            # out visibly into frame on "RAAAILS!") while settling both hands cleanly below the
            # rib cage well before t = 8.80s for the closing smile.
            flourish = (1.35 if side == "Left" else 0.95) * (1.0 - settle_end)
            elbow_extra = (
                -5.5 * bookend_life * (0.6 + 0.4 * breath)
                - 10.0 * inhale_open
                - (16.0 * rusty_beat + 34.0 * rails_beat) * flourish
            )
            body["elbow" + side][i] = qnorm(qmul(body["elbow" + side][i], euler_yxz_to_quat(elbow_extra, 0.0, 0.0)))

            sh_extra = euler_yxz_to_quat(
                (-12.0 * rusty_beat - 24.0 * rails_beat) * flourish - 4.0 * inhale_open,
                0.0,
                sign * ((18.0 * rails_beat + 8.0 * rusty_beat) * flourish + 3.5 * inhale_open),
            )
            body["shoulder" + side][i] = qnorm(qmul(body["shoulder" + side][i], sh_extra))

            # Expressive finger dynamics: splay wide on joyful peaks & "rails!", tighter grip on "SHRED"
            shred_grip = pulse(t, 6.72, 0.52, 1.0) + 0.55 * pulse(t, 7.42, 0.30, 1.0)
            joy_open = pulse(t, 1.65, 0.55, 1.0) + 0.85 * pulse(t, 5.70, 0.45, 1.0) + 0.70 * rails_beat
            curl_bias = 14.0 * shred_grip - 9.0 * joy_open
            for jname in body:
                if jname.endswith(side) and (jname.startswith("finger") or jname.startswith("thumb")):
                    if "Proximal" in jname or "Middle" in jname:
                        body[jname][i] = qnorm(qmul(body[jname][i], euler_yxz_to_quat(curl_bias * 0.55, 0.0, 0.0)))

    for name in list(body.keys()):
        body[name] = gaussian_smooth_quats(body[name], 0.036 / dt)

    # ---------- 2. Smooth, camera-aware cartoon head acting ----------
    head_world = []
    for i, t in enumerate(times):
        p, y, r = curve(t, HEAD_KEYS)
        speech_gate = smoothstep((t - 0.85) / 0.15) * (1.0 - smoothstep((t - 8.15) / 0.25))
        syllable_nod = -1.8 * (rms[i] - 0.35) * speech_gate
        breath_p = 0.65 * math.sin(2.0 * math.pi * (t * 0.42 - 0.08))
        head_world.append(euler_yxz_to_quat(clamp(p + syllable_nod + breath_p, -10.0, 10.5), y, r))

    head_world = gaussian_smooth_quats(head_world, 0.048 / dt)
    head_local = []
    for i in range(n):
        torso_q = qnorm(qmul(body["spine"][i], body["chest"][i]))
        counter = qconj(q_scale(torso_q, 0.80))
        head_local.append(qnorm(qmul(counter, head_world[i])))
    head_local = limit_angular_speed(head_local, dt, 82.0, passes=3)
    head_local = gaussian_smooth_quats(head_local, 0.032 / dt)

    # ---------- 3. Cartoon segment elasticity accents (finite settle, legs fixed) ----------
    orig_acc = orig["bodyAccents"]
    acc_torso, acc_left, acc_right = [], [], []
    for i, t in enumerate(times):
        edge_fade = smoothstep(t / 0.25) * (1.0 - smoothstep((t - (times[-1] - 0.25)) / 0.25))
        breath_t = 0.14 * math.sin(2.0 * math.pi * (t * 0.42)) * edge_fade
        a_t = (
            breath_t
            + pulse(t, 0.74, 0.20, +0.36, 0.8)   # anticipatory inhale stretch
            + pulse(t, 1.38, 0.32, +0.54, 0.7)   # "ALRIGHT!" buoyant stretch
            + pulse(t, 1.88, 0.28, -0.22, 0.9)   # bounce-settle into "dudes"
            + pulse(t, 2.35, 0.18, -0.28, 0.9)   # breath compression
            + pulse(t, 3.12, 0.26, -0.48, 0.85)  # "SLURP" comic tuck/squash
            + pulse(t, 3.45, 0.24, +0.42, 0.75)  # "BACK!" elastic rebound
            + pulse(t, 3.88, 0.26, +0.38, 0.8)   # "HOT" lift
            + pulse(t, 4.70, 0.28, +0.26, 0.9)   # "mama June's" warm lift
            + pulse(t, 5.34, 0.18, -0.36, 0.85)  # pre-boilene gather squash
            + pulse(t, 5.66, 0.30, +0.58, 0.7)   # "BOIL-ENE!" peak stretch
            + pulse(t, 6.24, 0.20, -0.50, 0.8)   # pre-shred gather
            + orig_acc["torso"][i] * 0.82        # deep forward crunch on "shred"
            + pulse(t, 7.05, 0.24, +0.36, 0.75)  # rebound out of shred
            + pulse(t, 7.46, 0.20, -0.26, 0.85)  # "RUS-TY" punch squash
            + pulse(t, 7.82, 0.28, +0.48, 0.7)   # "RAAAILS!" triumphant stretch
            + pulse(t, 8.24, 0.22, -0.14, 0.9)   # finite rebound settle
        )
        acc_torso.append(clamp(a_t, -1.0, 1.0))

        al = orig_acc["left"][i] + 0.18 * pulse(t, 6.85, 0.28, 1.0) + 0.28 * pulse(t, 7.82, 0.30, 1.0)
        ar = orig_acc["right"][i] + 0.20 * pulse(t, 7.82, 0.30, 1.0)
        acc_left.append(clamp(al, -0.5, 1.0))
        acc_right.append(clamp(ar, -0.5, 1.0))

    acc_torso = [round(v, 4) for v in gaussian_smooth_1d(acc_torso, 0.045 / dt)]
    acc_left = [round(v, 4) for v in gaussian_smooth_1d(acc_left, 0.050 / dt)]
    acc_right = [round(v, 4) for v in gaussian_smooth_1d(acc_right, 0.050 / dt)]

    # ---------- 4. Super-expressive cartoon facial curves ----------
    channels = [
        "Face_Angry", "Face_Annoyed", "Face_Compressed", "Face_Smile", "Face_Smirk",
        "browDownLeft", "browDownRight", "browInnerUp", "browOuterUpLeft", "browOuterUpRight",
        "cheekPuff", "cheekSquintLeft", "cheekSquintRight",
        "eyeBlinkLeft", "eyeBlinkRight",
        "eyeLookDownLeft", "eyeLookDownRight", "eyeLookInLeft", "eyeLookInRight",
        "eyeLookOutLeft", "eyeLookOutRight", "eyeLookUpLeft", "eyeLookUpRight",
        "jawOpen", "mouthFrownLeft", "mouthFrownRight", "mouthFunnel",
        "mouthLowerDownLeft", "mouthLowerDownRight", "mouthPucker",
        "mouthSmileLeft", "mouthSmileRight", "mouthStretchLeft", "mouthStretchRight",
        "mouthUpperUpLeft", "mouthUpperUpRight",
    ]

    cues = dialogue["mouthCues"]
    def plosive_puff(t):
        val = 0.0
        for c in cues:
            if c["value"] == "A":
                mid = 0.5 * (c["start"] + c["end"])
                val = max(val, pulse(t, mid, 0.09, 0.22, 0.7))
        return val

    rms_vel = [0.0] + [max(0.0, rms[i] - rms[i - 1]) / dt for i in range(1, n)]
    rms_accent = gaussian_smooth_1d([clamp01(v * 0.22) for v in rms_vel], 0.055 / dt)

    raw_weights = {c: [0.0] * n for c in channels}
    for i, t in enumerate(times):
        (smile, smirk, angry, annoyed, comp,
         cs_l, cs_r, puff, b_in, b_out_l, b_out_r, b_dn_l, b_dn_r, lid_relax) = curve(t, FACE_KEYS)
        gx, gy = saccade_curve(t, GAZE_STOPS)

        speech_gate = smoothstep((t - 0.84) / 0.14) * (1.0 - smoothstep((t - 8.18) / 0.22))
        emph = rms[i] * speech_gate
        pop = rms_accent[i] * speech_gate

        grit_mode = clamp01(angry * 2.4 + max(b_dn_l, b_dn_r) * 1.1 - 0.25)
        brow_up_boost = (0.14 * pop + 0.08 * emph) * (1.0 - grit_mode)
        brow_dn_boost = (0.12 * pop + 0.06 * emph) * grit_mode

        b_in_v = clamp01(b_in + brow_up_boost * 0.7)
        b_out_l_v = clamp01(b_out_l + brow_up_boost)
        b_out_r_v = clamp01(b_out_r + brow_up_boost * 0.85)
        b_dn_l_v = clamp01(b_dn_l + brow_dn_boost)
        b_dn_r_v = clamp01(b_dn_r + brow_dn_boost)

        bl_l = max(blink_curve(t, c, s) for c, s in BLINKS)
        bl_r = max(blink_curve(t, c + 0.011, s) for c, s in BLINKS)
        bl_max = max(bl_l, bl_r)
        # Relax Face_Compressed during peak blink closure so Storm's dedicated
        # eyeBlink corrective owns the lid arc without double-closing the lids.
        comp_v = comp * (1.0 - 0.65 * bl_max)

        puff_v = clamp01(puff + plosive_puff(t) * 0.85)
        cs_l_v = clamp01(cs_l * (1.0 - 0.25 * bl_l) + 0.10 * emph)
        cs_r_v = clamp01(cs_r * (1.0 - 0.25 * bl_r) + 0.10 * emph)

        # Measure eyelid closure already contributed by stacked library/brow morphs
        # (measured in head.glb.gz: Face_Compressed ~66% blink, Face_Smirk ~37%)
        # so total lid drop never overshoots past flush closure into sclera bleed.
        expr_lid_l = 0.66 * comp_v + 0.37 * smirk + 0.14 * angry + 0.18 * annoyed + 0.12 * b_dn_l_v + 0.14 * cs_l_v
        expr_lid_r = 0.66 * comp_v + 0.37 * smirk + 0.14 * angry + 0.18 * annoyed + 0.12 * b_dn_r_v + 0.14 * cs_r_v
        cap_bl_l = clamp(0.95 - expr_lid_l, 0.0, 0.95)
        cap_bl_r = clamp(0.95 - expr_lid_r, 0.0, 0.95)

        lid_gaze = clamp(-gy * 0.20, -0.05, 0.12)
        base_lid_l = clamp(lid_relax + lid_gaze + 0.05 * smile, 0.0, cap_bl_l)
        base_lid_r = clamp(lid_relax * 0.92 + lid_gaze + 0.04 * smile, 0.0, cap_bl_r)
        eye_bl_l = clamp(bl_l * cap_bl_l + (1.0 - bl_l) * base_lid_l, 0.0, cap_bl_l)
        eye_bl_r = clamp(bl_r * cap_bl_r + (1.0 - bl_r) * base_lid_r, 0.0, cap_bl_r)

        ms_l = clamp01(0.14 + 0.34 * smile + 0.30 * smirk)
        ms_r = clamp01(0.10 + 0.30 * smile + 0.06 * smirk)
        m_stretch_l = clamp01(0.36 * angry + 0.18 * smirk + 0.12 * emph)
        m_stretch_r = clamp01(0.36 * angry + 0.10 * smirk + 0.12 * emph)
        m_upper_l = clamp01(0.30 * angry + 0.14 * smile * emph + 0.10 * smirk)
        m_upper_r = clamp01(0.26 * angry + 0.12 * smile * emph + 0.06 * smirk)
        m_lower_l = clamp01(0.22 * angry + 0.12 * emph)
        m_lower_r = clamp01(0.20 * angry + 0.12 * emph)
        m_pucker = clamp01(0.62 * pulse(t, 3.10, 0.26, 1.0) + 0.38 * pulse(t, 1.96, 0.22, 1.0) + 0.32 * pulse(t, 4.96, 0.20, 1.0))
        m_funnel = clamp01(0.36 * pulse(t, 6.58, 0.28, 1.0) + 0.26 * pulse(t, 3.12, 0.22, 1.0))
        jaw_emph = clamp01(0.24 * max(0.0, emph - 0.35) * (1.0 - comp_v))

        micro_gx = 0.014 * math.sin(t * 2.3 + 0.4) * (1.0 - 0.5 * speech_gate)
        micro_gy = 0.011 * math.cos(t * 1.7) * (1.0 - 0.5 * speech_gate)
        h = clamp(gx + micro_gx, -0.55, 0.55)
        v = clamp(gy + micro_gy, -0.45, 0.45)

        raw_weights["Face_Angry"][i] = angry
        raw_weights["Face_Annoyed"][i] = annoyed
        raw_weights["Face_Compressed"][i] = comp_v
        raw_weights["Face_Smile"][i] = smile
        raw_weights["Face_Smirk"][i] = smirk
        raw_weights["browDownLeft"][i] = b_dn_l_v
        raw_weights["browDownRight"][i] = b_dn_r_v
        raw_weights["browInnerUp"][i] = b_in_v
        raw_weights["browOuterUpLeft"][i] = b_out_l_v
        raw_weights["browOuterUpRight"][i] = b_out_r_v
        raw_weights["cheekPuff"][i] = puff_v
        raw_weights["cheekSquintLeft"][i] = cs_l_v
        raw_weights["cheekSquintRight"][i] = cs_r_v
        raw_weights["eyeBlinkLeft"][i] = eye_bl_l
        raw_weights["eyeBlinkRight"][i] = eye_bl_r
        raw_weights["eyeLookOutLeft"][i] = max(0.0, h)
        raw_weights["eyeLookInRight"][i] = max(0.0, h)
        raw_weights["eyeLookInLeft"][i] = max(0.0, -h)
        raw_weights["eyeLookOutRight"][i] = max(0.0, -h)
        raw_weights["eyeLookUpLeft"][i] = max(0.0, v)
        raw_weights["eyeLookUpRight"][i] = max(0.0, v)
        raw_weights["eyeLookDownLeft"][i] = max(0.0, -v)
        raw_weights["eyeLookDownRight"][i] = max(0.0, -v)
        raw_weights["jawOpen"][i] = jaw_emph
        raw_weights["mouthFrownLeft"][i] = clamp01(0.16 * comp)
        raw_weights["mouthFrownRight"][i] = clamp01(0.14 * comp)
        raw_weights["mouthFunnel"][i] = m_funnel
        raw_weights["mouthLowerDownLeft"][i] = m_lower_l
        raw_weights["mouthLowerDownRight"][i] = m_lower_r
        raw_weights["mouthPucker"][i] = m_pucker
        raw_weights["mouthSmileLeft"][i] = ms_l
        raw_weights["mouthSmileRight"][i] = ms_r
        raw_weights["mouthStretchLeft"][i] = m_stretch_l
        raw_weights["mouthStretchRight"][i] = m_stretch_r
        raw_weights["mouthUpperUpLeft"][i] = m_upper_l
        raw_weights["mouthUpperUpRight"][i] = m_upper_r

    for c in channels:
        if not c.startswith("eyeBlink"):
            sigma = 0.012 if c.startswith("eyeLook") else 0.030
            raw_weights[c] = gaussian_smooth_1d(raw_weights[c], sigma / dt)

    out = {
        "version": 1,
        "source": "avatar",
        "times": times,
        "channels": channels,
        "weights": [[round(clamp01(raw_weights[c][i]), 4) for c in channels] for i in range(n)],
        "rotations": [[round(v, 5) for v in q] for q in head_local],
        "bodyRotations": {name: [[round(v, 5) for v in q] for q in seq] for name, seq in body.items()},
        "bodyAccents": {"torso": acc_torso, "left": acc_left, "right": acc_right},
    }
    Path(output_path).write_text(json.dumps(out, separators=(",", ":"), allow_nan=False) + "\n")
    print(f"Polished {output_path}: {n} samples, {len(channels)} face channels, {len(body)} body joints")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Input baked avatar performance JSON")
    parser.add_argument("output", type=Path, nargs="?", default=ASSETS / "performance-avatar.json")
    args = parser.parse_args()
    polish_track(args.source, args.output)


if __name__ == "__main__":
    main()
