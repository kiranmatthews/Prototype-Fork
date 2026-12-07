"""Read upper-body and hand landmarks from the grown avatar reference."""
import argparse
import json
from pathlib import Path

import av
import mediapipe as mp


def points(landmarks):
    if landmarks is None:
        return None
    return [[round(v.x, 6), round(v.y, 6), round(v.z, 6), round(v.visibility, 4)]
            for v in landmarks.landmark]


def capture(video_path):
    samples = []
    with av.open(str(video_path)) as movie, mp.solutions.holistic.Holistic(
        model_complexity=1, smooth_landmarks=False, min_detection_confidence=.45,
        min_tracking_confidence=.45,
    ) as tracker:
        stream = movie.streams.video[0]
        aspect = stream.width / stream.height
        origin = (stream.start_time or 0) * float(stream.time_base)
        for frame in movie.decode(stream):
            if frame.pts is None:
                continue
            width = min(frame.width, 604)
            image = frame.reformat(width, round(frame.height * width / frame.width), format='rgb24').to_ndarray()
            result = tracker.process(image)
            samples.append(dict(time=round(frame.time - origin, 6), world=points(result.pose_world_landmarks),
                                image=points(result.pose_landmarks), left=points(result.left_hand_landmarks),
                                right=points(result.right_hand_landmarks)))
    if not any(frame['world'] for frame in samples):
        raise ValueError('No body found in reference')
    return dict(aspect=aspect, frames=samples)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('video', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    track = capture(args.video)
    args.output.write_text(json.dumps(track, separators=(',', ':'), allow_nan=False))
    print({k: sum(bool(f[k]) for f in track['frames']) for k in ('world', 'left', 'right')})
