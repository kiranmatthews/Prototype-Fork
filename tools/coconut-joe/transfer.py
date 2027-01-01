"""Exchange animation between the Coconut Joe Blender master and the Face Lab.

Run Blender with the master open, -b --python-exit-code 1 -P this-file -- --help.
The first and last frames are both sampled. The second one is the end pose.
"""
import argparse
import base64
import json
import math
import sys
import tempfile
import wave
from pathlib import Path

import bpy


FLEX = {"compression", "recoil", "sway", "bend"}
FPS = 60
HZ = 48000


def read_pose(path, keys):
    if path.stat().st_size > 65536:
        raise ValueError(f"Pose is too large in {path}")
    data = json.loads(path.read_text(encoding="utf-8"))
    weights = data.get("weights")
    if (data.get("character") != "Coconut Joe" or data.get("version") != 1
            or not isinstance(weights, dict) or not weights.keys() <= keys
            or any(type(w) not in (int, float) or not 0 <= w <= 1 for w in weights.values())):
        raise ValueError(f"Invalid Coconut Joe pose in {path}")
    return weights


def import_poses(controls, points, output):
    """Insert complete facial poses into a copy without writing over the source."""
    bones = controls.pose.bones
    keys = {b.name for b in bones if b.name not in FLEX and not b.name.startswith("Pose_")}
    edits = [(int(frame), read_pose(Path(file), keys)) for frame, file in points]
    scene = bpy.context.scene
    if len(dict(edits)) != len(edits) or any(not scene.frame_start <= f <= scene.frame_end for f, _ in edits):
        raise ValueError("Choose distinct frame numbers inside the scene range")
    if output.suffix.lower() != ".blend" or output.exists():
        raise ValueError("Choose a new .blend filename for the edited rig")
    scene.use_preview_range = False
    controls.animation_data.action_extrapolation = "NOTHING"
    for frame, weights in sorted(edits):
        scene.frame_set(frame)
        for b in bones:
            if b.name in FLEX:
                continue
            b.location.x = b.constraints[0].max_x * weights.get(b.name, 0)
            b.keyframe_insert("location", index=0, frame=frame, group=b.name)
    scene.frame_set(min(dict(edits)))
    bpy.ops.wm.save_as_mainfile(filepath=str(output), compress=True, relative_remap=False)


def mix(scene, first, last):
    # The mix is strictly opt-in. Nothing reads an external URL. Accurate
    # length also keeps the audio clock running during a final silent hold.
    scene.use_preview_range = False
    scene.frame_end = last - 1
    scene.frame_start = first
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder, "sound.wav")
        bpy.ops.sound.mixdown(filepath=str(path), check_existing=False, container="WAV",
                               channels="MONO", mixrate=HZ,
                               codec="PCM", format="S16", accuracy=HZ // FPS)
        with wave.open(str(path), "rb") as voice:
            if (voice.getframerate(), voice.getnchannels(), voice.getsampwidth()) != (HZ, 1, 2):
                raise ValueError("Expected a 48 kHz mono mix")
            samples = (last - first) * HZ // FPS
            raw = voice.readframes(samples).ljust(samples * 2, b"\0")
    return base64.b64encode(raw).decode("ascii")


def export_take(controls, args):
    scene = bpy.context.scene
    obj = bpy.data.objects["Coconut Joe"]
    first, last = args.frames
    if scene.render.fps / scene.render.fps_base != FPS:
        raise ValueError("Keep the scene at 60 fps")
    if first < scene.frame_start or last > scene.frame_end or not 1 <= last - first <= 60 * FPS:
        raise ValueError("Choose up to 60 seconds inside the scene range")
    label = (args.name or args.output.stem).strip()
    if not 1 <= len(label) <= 64 or not label.isprintable():
        raise ValueError("Choose a short title for the take")
    channels = {}

    def put(key, value):
        if not math.isfinite(value):
            raise ValueError(f"Non-finite value on {key}")
        channels.setdefault(key, []).append(round(value, 7))

    # This background job only needs the upstream rig. Do not cook the
    # entire face for each sample. No settings are written to the source.
    if bpy.app.background:
        obj.modifiers["Coconut Joe  |  Face"].show_viewport = False
    for frame in range(first, last + 1):
        scene.frame_set(frame)
        # Capture the same local channels that drive the Geometry Nodes modifier.
        for b in controls.pose.bones:
            v = b.location.x / b.constraints[0].max_x
            put(b.name, min(1., max(-1. if b.name in FLEX else 0., v)))
        loc, rot, scale = obj.matrix_basis.decompose()
        if any(abs(s - 1) > 1e-4 for s in scale) or any(abs(v) > 8 for v in loc):
            raise ValueError("Use Place Joe for scene placement and scale")
        # Blender Z-up to the local, Y-up performance pivot.
        for key, value in zip(("x", "y", "z", "qx", "qy", "qz", "qw"),
                              (loc.x, loc.z, -loc.y, rot.x, rot.z, -rot.y, rot.w)):
            put(key, value)
    track = {
        "character": "Coconut Joe", "version": 1, "format": "take",
        "label": label, "fps": FPS, "frames": last - first + 1,
        "channels": {k: v for k, v in channels.items() if any(v) or k == "qw"},
    }
    if args.sound:
        track["pcm16"] = mix(scene, first, last)
    payload = json.dumps(track, separators=(",", ":"), allow_nan=False)
    with args.output.open("x", encoding="utf-8") as out:
        out.write(payload)
    print(f"Saved {track['frames']} frames of {label} to {args.output}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--frames", nargs=2, type=int, metavar=("FIRST", "LAST"),
                       help="Export an inclusive frame range to Face Lab JSON")
    group.add_argument("--put", nargs=2, action="append", metavar=("FRAME", "POSE"),
                       help="Key a Face Lab pose in a new .blend copy. Repeat for more poses")
    parser.add_argument("--sound", action="store_true", help="Include Blender's audible mix")
    parser.add_argument("--name", help="Short take title")
    parser.add_argument("--output", type=Path, required=True, help="New .json or .blend path")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:])
    args.output = args.output.resolve()
    controls = bpy.data.objects["Animate Joe"]
    if args.put:
        import_poses(controls, args.put, args.output)
    elif args.output.suffix.lower() == ".json":
        export_take(controls, args)
    else:
        parser.error("Export to a .json filename")


if __name__ == "__main__":
    main()
