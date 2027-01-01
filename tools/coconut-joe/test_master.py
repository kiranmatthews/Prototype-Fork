"""Blender half of test-master.mjs. Only writes inside the test's temporary copy."""
import json
import runpy
import sys
from pathlib import Path
from types import SimpleNamespace

import bpy
import numpy as np


folder = Path(sys.argv[sys.argv.index("--") + 1])
plan = json.loads((folder / "plan.json").read_text())
bridge = runpy.run_path(str(Path(__file__).with_name("transfer.py")))
scene = bpy.context.scene
obj = bpy.data.objects["Coconut Joe"]
controls = bpy.data.objects["Animate Joe"]
assert set(plan["controls"]) <= set(controls.pose.bones.keys())
for image in bpy.data.images:
    if image.type == "IMAGE":
        assert image.packed_file and min(image.size) > 0, image.name
assert all(sound.packed_file for sound in bpy.data.sounds)
assert not bpy.context.preferences.filepaths.use_scripts_auto_execute
assert not scene.render.use_sequencer

points = np.empty((len(obj.data.vertices), 3), dtype="f")
for row in plan["frames"]:
    frame = row["frame"]
    scene.frame_set(frame)
    mesh = obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    assert len(mesh.loop_triangles) == plan["triangles"]
    mesh.vertices.foreach_get("co", points.ravel())
    np.column_stack((points[:, 0], points[:, 2], -points[:, 1])).tofile(folder / f"{frame}.bin")
assert all(f.driver.is_valid for f in obj.animation_data.drivers)

# Key a pair of imported facial poses in the scratch space after the
# performances, save and reopen. Export the original takes and the new keys.
first = plan["takes"][-1]["end"] + 12
last = first + 30
copy = folder / "edit.blend"
bridge["import_poses"](controls, [(first, folder/"pose0.json"), (last, folder/"pose1.json")], copy)
bpy.ops.wm.open_mainfile(filepath=str(copy))
controls = bpy.data.objects["Animate Joe"]
plan["takes"].append(dict(clip="keys", start=first, end=last, label="Imported poses"))
# The mixer narrows the render range. Restore it for the next strip.
end_frame = bpy.context.scene.frame_end
for take in plan["takes"]:
    bpy.context.scene.frame_start = 1
    bpy.context.scene.frame_end = end_frame
    name = take["clip"]
    args = SimpleNamespace(frames=(take["start"], take["end"]), name=take["label"],
                           sound=name in ("dialogue", "challenge"), output=folder / f"{name}.json")
    bridge["export_take"](controls, args)
