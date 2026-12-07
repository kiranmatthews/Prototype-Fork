"""Extract time-stamped face weights and relative head rotation from one speaker."""
import argparse
import json
from pathlib import Path

import av
import mediapipe as mp
import numpy as np
from scipy.spatial.transform import Rotation


def capture(args):
    # Keyframes and variable frame-rate video use presentation timestamps, not frame index.
    with av.open(str(args.video)) as movie:
        video = movie.streams.video[0]
        origin = (video.start_time or 0) * float(video.time_base)
        start = origin + args.start
        movie.seek(int(start / float(video.time_base)), stream=video)
        options = mp.tasks.vision.FaceLandmarkerOptions(
            base_options=mp.tasks.BaseOptions(model_asset_path=str(args.model)),
            running_mode=mp.tasks.vision.RunningMode.VIDEO, num_faces=1,
            output_face_blendshapes=True, output_facial_transformation_matrixes=True,
        )
        first_rotation = None
        last_quat = np.array([0., 0., 0., 1.])
        frames, missed = [], 0
        with mp.tasks.vision.FaceLandmarker.create_from_options(options) as tracker:
            for frame in movie.decode(video):
                if frame.pts is None or frame.time < start - .00001:
                    continue
                if args.end is not None and frame.time >= origin + args.end - .00001:
                    break
                t = round(frame.time - start, 5)
                ms = round(t * 1000)
                if frames and ms <= round(frames[-1][0] * 1000):
                    continue
                width = min(768, frame.width)
                rgb = frame.reformat(width, round(frame.height * width / frame.width), format="rgb24").to_ndarray()
                result = tracker.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb), ms)
                if not result.face_blendshapes:
                    missed += 1
                    frames.append((t, {}, last_quat.copy(), False))
                    continue
                raw = {c.category_name: c.score for c in result.face_blendshapes[0] if c.category_name != "_neutral"}
                rotation = Rotation.from_matrix(result.facial_transformation_matrixes[0][:3, :3])
                if first_rotation is None:
                    first_rotation = rotation
                quat = (first_rotation.inv() * rotation).as_quat()
                if quat @ last_quat < 0:
                    quat = -quat
                last_quat = quat
                frames.append((t, raw, quat, True))
    if first_rotation is None:
        raise ValueError("No face tracked in this take")
    channels = sorted({name for _, weights, _, _ in frames for name in weights})
    track = dict(version=1, channels=channels, times=[max(0, t) for t, *_ in frames],
                 weights=[[round(w.get(name, 0), 4) for name in channels] for _, w, _, _ in frames],
                 rotations=[q.round(5).tolist() for _, _, q, _ in frames],
                 tracked=[tracked for _, _, _, tracked in frames])
    args.output.write_text(json.dumps(track, separators=(",", ":"), allow_nan=False) + "\n")
    print(f"Tracked {len(frames)-missed}/{len(frames)} frames, {len(channels)} channels")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("video", type=Path)
    parser.add_argument("model", type=Path, help="MediaPipe face_landmarker.task")
    parser.add_argument("output", type=Path)
    parser.add_argument("--start", type=float, default=0)
    parser.add_argument("--end", type=float)
    capture(parser.parse_args())
