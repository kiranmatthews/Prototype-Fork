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

### Compare performances

Open `storm-dialogue.html?compare` or choose **Compare takes** in Character Lab. Left and right switch the performance at the current word. Replay restarts the voice. Direct links also accept `?take=audio`, `?take=kling` and `?take=avatar`. All three use the original Beachside Run close-up. Beachside Run opens with the smoothed ElevenLabs / HeyGen performance. On the start pad, **Replay cutscene** repeats the last selected take. The north face button or E activates the hint, which fades on leaving the pad.

The owner supplied both synchronized reference videos. Eight speech windows from each video correlated above 0.99 with the original audio at the same timestamps. Video time zero maps to the end of the game's 0.80-second leading pad. The face tracker found Storm in all 247 Kling frames and the grown avatar in all 188 ElevenLabs / HeyGen frames. The grown avatar's torso and arms were tracked through all 188 frames. Detailed hand landmarks were available for 53 left-hand and 27 right-hand frames. Where the portrait cuts off a hand, the retargeter uses the visible arm motion, the pose tracker’s palm estimate and a relaxed wrist as it drops out of view. The three takes share the recording, lip contacts, caption times, ear pivot and smiling bookends.

The grown-avatar take eases between finger tracking and the arm estimate as each hand enters or leaves the portrait. The baker smooths the head, gaze, torso and arms around their recorded timestamps, then samples the joint rotations at 60 Hz. A second pure-Python cartoon acting pass (`tools/storm-head/polish_avatar_take.py`) caps joint velocity spikes, adds hierarchical spine-to-finger follow-through, clears the hot-cup glove away from the face, keeps a finishing flourish through "rusty rails", bounds head pitch to keep the underside seal hidden, and layers Storm's cartoon facial morphs (asymmetric brows, Duchenne cheek squints, comic squash/compression, slurp cheek puff, stoked skate grit, crisp eye saccades and five natural blinks) plus torso/arm elasticity. Runtime playback smoothly phase-locks to the audio clock, eases visemes with smoothstep anticipation, and preserves cheek warmth across bilabial lip seals.

Run the face capture on each source with PyAV, SciPy and MediaPipe 0.10.21. The body capture uses the full holistic model bundled with MediaPipe. [Face Landmarker model](https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task)

```sh
python tools/storm-head/capture.py kling.mp4 face_landmarker.task /tmp/storm-kling-face.json
python tools/storm-head/reference_take.py kling /tmp/storm-kling-face.json
python tools/storm-head/capture.py avatar.mp4 face_landmarker.task /tmp/storm-avatar-face.json
python tools/storm-head/capture_body.py avatar.mp4 /tmp/storm-avatar-body.json
python tools/storm-head/reference_take.py avatar /tmp/storm-avatar-face.json --body /tmp/storm-avatar-body.json
python3 tools/storm-head/polish_avatar_take.py public/characters/storm-head/performance-avatar.json
node tools/storm-head/test-performance.mjs
```

### Multi-character, multi-camera sequencer (Unreal-forward-compatible)

Cutscenes run through the reusable data-driven sequencer (`src/cutscene/`), modeled after Unreal Engine 5 Sequencer (`ULevelSequence`): stage-local multi-character bindings (`primary-player` possessable + detached `spawnable` cast), named `CineCamera` rigs (36×20.25 mm filmback focal lengths, look-at target tracking, Dutch roll, focus distance and aperture metadata), a master `cameraCuts` track, a 3-point animated lighting rig, audio/subtitle tracks and director beat markers.

- **Beachside Run Rusty Rails** (`storm-dialogue.html` → `public/characters/storm-head/sequence-rusty-rails.json`): 3-character cast (Storm + Bone Buddy + Reef Rider), 6 CineCameras across 7 cuts and 3-point beach lighting, preserving identical opening/closing hero bookend framing for take comparisons.
- **Multi-Storm Test Scene** (`storm-multicam.html` or Character Lab → **Multi-Storm test** → `public/characters/storm-head/sequence-storm-trio.json`): spawns **three independent instances of Storm** sharing the cached glTF mesh while driving completely separate 48-morph facial acting, independent blinks, gaze, body reactions and 7 CineCameras (including dedicated reaction close-ups on each supporting Storm).
- In `?compare` review mode, press `↑` (D-pad Up) or `C` (or pass `?cam=<cameraId>`) to cycle between **Multi-cam** auto cuts and any individual CineCamera.

Export any sequence to an Unreal Engine 5 Z-up centimetre manifest + ready-to-run UE5 Editor Python Sequencer importer:

```sh
node tools/cutscene/test-sequencer.mjs
node tools/cutscene/export-unreal.mjs public/characters/storm-head/sequence-rusty-rails.json /tmp/unreal-export
node tools/cutscene/export-unreal.mjs public/characters/storm-head/sequence-storm-trio.json /tmp/unreal-export
```

[Asset credits](../../public/characters/storm-head/NOTICE.txt)

### Compare character designs

Open `/?playtest&level=beachfront&cutscene=storm-face-study` or choose **Compare face sculpts** in Character Lab. Original, Middle and Extreme perform the current Rusty Rails take together. Play or pause, drag the time slider, replay the line or switch between front, three-quarter and profile views. Exit returns to the level.

Each head has the original 28,266 triangles, 48 named facial shapes and both ear sockets. The edited designs share a continuous sculpt through the jaw, eyelids, lips, teeth, gums and tongue. Each shape is evaluated on its posed geometry so eyelids and lips can still meet. The oval pupils follow the existing gaze shapes. The game derives both new heads from the cached Storm download. A spawnable Storm actor can select `appearance.stormSculpt` and use `sharePrimaryPerformance` to play the same take on its own body and face rig.

Run `node tools/storm-head/test-face-sculpts.mjs` to check the published source mesh and both designs.

### A second study of the designs

Open `storm-heads.html`, `/?playtest&level=beachfront&cutscene=storm-heads`, or choose **Compare head designs** in Character Lab. Original, In the middle and Extreme stand in a row and perform the take together, with the same play, pause, slider, replay and viewing-angle controls. This sequence is shot from eight cameras, so the controls gain a camera button on wider screens. It steps from the edited multi-camera cut through each single camera: the row, a close-up and a three-quarter view of each head, and the full figures. On a narrow or portrait screen every camera pulls back until its subject fits the width, so the row still shows all three heads. `?take=` and `?cam=<cameraId>` choose the take and the camera to open on.

These designs are `appearance.stormSculpt` `middle-b` and `extreme-b`, built by `src/character/stormHeadSculpt.ts`. One amount runs the whole design, from the supplied head at 0 to the extreme at 1, and the in-between is the same sculpt followed half way. Soft handles scale and shift the eyes, the mouth and everything in it, the lower face, the jaw and the chin. The surface follows them in small steps, so it cannot fold. Each facial shape is carried by the handles its vertices passed through. The lower teeth and their gum move as one hard piece, and everything the jaw carries opens by the jaw's own scale, so the gums and tongue stay inside the longer chin. The eyes keep their own geometry and gaze shapes: the iris is repainted as a plain black pupil, the catch-light is removed, and each eye rests turned part of the way out so that the pupils do not read cross-eyed. The restyled eyes have their own matte material, because a highlight across a black pupil reads as grey. No take needed editing.

The hero can wear a design too. A `primary-player` actor with `appearance.stormSculpt` wears it for the length of the sequence and gets its own head back afterwards.

Run `node tools/storm-head/test-head-designs.mjs` to check the sculpt on the published mesh, the mounted designs and the sequence. After changing a handle, also play the take and look under the chin and the nose, where a tooth or gum would show first.
