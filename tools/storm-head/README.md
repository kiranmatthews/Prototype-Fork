# Storm on Bone Man

Enter Beachside Run from the campaign map or open `storm-dialogue.html` to start at its cutscene. To play it in a different playable stage, open Character Lab in that stage and choose **Play dialogue**. Both Skip and the end of the recording restart the same stage at its authored start. Choosing **Storm** under Character appearance also makes the head available during ordinary play.

## Character

The exporter was run with Blender 5.2 and the supplied Storm v1.1 file, SHA-256 `4e8982c789d7608ba46b05a01bb8fef38193c760cd42d33f74457e0ff89b4872`. It evaluates the existing facial rig and its correctives on the animation mesh. The eight speech poses, 33 tracking poses and seven authored expressions share the same vertices. The exporter seals the underside and fits the complete neutral silhouette, including the hair, to the height, width and depth of Bone Man’s skull. It reads the original skull bounds from its provenance file and accounts for each head’s Character Lab proportions. The exporter preserves the left and right ear bases from the neutral Blender rig as glTF sockets. During a cutscene their midpoint stays fixed relative to Bone Man’s neck while the head turns and the jaw articulates independently.

```sh
blender --background --disable-autoexec storm_v1.1.blend --python-exit-code 1 \
  --python tools/storm-head/export_head.py -- public/characters/storm-head/head.glb.gz
```

## Rusty Rails

The 9.228-second take uses the supplied ElevenLabs recording and two 0.80-second silent pads. The six captions follow the words in the recording. The opening and closing smiles, anticipations, blinks, glances toward the cup and rails, head turns and chest accents are keyed in original-audio seconds in the authoring script. It decodes the MP3 at its native sample rate, aligns the transcript locally, and prepares all three runtime files. The browser samples the acting, mouth and captions from the same audio playhead.

Use Python with PyAV, NumPy and SciPy, plus Rhubarb Lip Sync 1.14.0. The source MP3 has SHA-256 `194bb13bfffdf7ef25170b0badfe5204409a8a493f39aa51f09741d931a851df`.

```sh
python tools/storm-head/author_rusty_rails.py /path/to/recording.mp3 /path/to/rhubarb
```

For a future video performance, the optional capture tool accepts one speaker and timestamps each frame from its presentation time. Align the video and recording to the same start, including any silent beats. Use PyAV, SciPy and MediaPipe 0.10.21 with the [Face Landmarker task](https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task).

```sh
python tools/storm-head/capture.py reference.mp4 face_landmarker.task public/characters/storm-head/performance.json
```

[Asset credits](../../public/characters/storm-head/NOTICE.txt)
