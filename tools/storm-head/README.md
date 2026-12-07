# Storm on Bone Man

Enter Beachside Run from the campaign map or open `storm-dialogue.html` to start at its cutscene. To play it in a different playable stage, open Character Lab in that stage and choose **Play dialogue**. Both Skip and the end of the recording restart the same stage at its authored start. Choosing **Storm** under Character appearance also makes the head available during ordinary play.

## Character

The exporter was run with Blender 5.2 and the supplied Storm v1.1 file, SHA-256 `4e8982c789d7608ba46b05a01bb8fef38193c760cd42d33f74457e0ff89b4872`. It evaluates the existing facial rig and its correctives on the animation mesh. The eight speech poses, 33 tracking poses and seven authored expressions share the same vertices. The exporter seals the underside and fits the complete neutral silhouette, including the hair, to the height, width and depth of Bone Man’s skull. It reads the original skull bounds from its provenance file and accounts for each head’s Character Lab proportions. During speech the jaw follows the facial rig and the head rises only enough to clear the top vertebra.

```sh
blender --background --disable-autoexec storm_v1.1.blend --python-exit-code 1 \
  --python tools/storm-head/export_head.py -- public/characters/storm-head/head.glb.gz
```

## Replacing the performance

Use a single shot of one visible speaker and a dialogue WAV with the same time origin. Keep the video’s audio delay when trimming the two together. The browser plays the WAV and samples expression, gaze, head rotation, mouth cues and captions at its current playback time. Only the derived performance and recording are needed at runtime.

1. Save the aligned mono recording as `public/characters/storm-head/dialogue.wav`.
2. Extract the shot’s facial performance. The proof used Python 3.9, PyAV 12.3.0, NumPy, SciPy and MediaPipe 0.10.21. Download the [official Face Landmarker task](https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task). The optional `--start` and `--end` are source-video seconds. An already trimmed reference starts at zero.
3. Use the dialogue transcript with [Rhubarb Lip Sync](https://github.com/DanielSWolf/rhubarb-lip-sync). Add a top-level `subtitles` array to the generated JSON. Each line has a numeric `start` and `end` in audio seconds and plain `text`. Review the timing and closures against the recording.

```sh
python tools/storm-head/capture.py reference.mp4 face_landmarker.task public/characters/storm-head/performance.json
rhubarb -f json --dialogFile transcript.txt -o public/characters/storm-head/dialogue.json public/characters/storm-head/dialogue.wav
```

The shipped take uses 90 tracked samples across 3.75 seconds of *Tears of Steel*. [Asset credits and source segment](../../public/characters/storm-head/NOTICE.txt)
