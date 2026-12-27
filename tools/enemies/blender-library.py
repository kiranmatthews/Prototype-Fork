"""Build and check a skinning library from the motion inspector's GLBs.

Run through sample-motion.mjs using Blender 4.3. Keep this optional,
offline authoring step out of the game, the build and the Pages workflow.
"""

import csv
import json
import math
import re
import sys
from pathlib import Path
from zipfile import ZipFile

import bpy
from mathutils import Quaternion, Vector
from mathutils.kdtree import KDTree

SITE = "https://kiranmatthews.github.io/Prototype-Fork/"


def check(record, closed=False):
    ctx = bpy.context
    k = record["kind"]
    assert len(ctx.scene.objects) == 3, (k, [(o.name, o.type) for o in ctx.scene.objects])
    arm = bpy.data.objects["Bearing"]
    mesh = bpy.data.objects["Proxy"]
    assert mesh.parent == arm and arm.parent.name == k and mesh.modifiers[0].type == "ARMATURE"
    assert arm.type == "ARMATURE" and mesh.type == "MESH"
    assert (
        set(mesh.vertex_groups.keys()) == set(arm.data.bones.keys()) == {b["name"] for b in record["joints"]}
    )
    assert len(mesh.data.polygons) == record["triangles"]
    assert "Color" in mesh.data.color_attributes
    for j in record["joints"]:
        bone = arm.data.bones[j["name"]]
        assert (bone.parent.name if bone.parent else arm.name) == j["parent"], (
            k,
            bone.name,
            "parent mismatch",
        )
        assert all(math.isfinite(f) for line in bone.matrix_local for f in line)
    for v in mesh.data.vertices:
        assert abs(sum(g.weight for g in v.groups) - 1) < 1e-6
        assert all(math.isfinite(f) for f in v.co)
    rest = [v.co.copy() for v in mesh.data.vertices]

    def sample():
        ctx.view_layer.update()
        obj = mesh.evaluated_get(ctx.evaluated_depsgraph_get())
        return [v.co.copy() for v in obj.data.vertices]

    def diff(a, b):
        assert len(a) == len(b) > 0
        return max((p - q).length for p, q in zip(a, b))

    error = diff(sample(), rest)
    assert error < 1e-5, (k, "rest", error)
    for i, b in enumerate(arm.pose.bones):
        if b.name != "Root":
            b.rotation_mode = "QUATERNION"
            b.rotation_quaternion = Quaternion(Vector((0.3, 0.35, 0.5)), 0.065 if i % 2 == 0 else -0.10)
    pose = sample()
    spread = diff(pose, rest)
    assert spread > 0.001 and all(math.isfinite(f) for v in pose for f in v), (k, "pose", spread)
    for b in arm.pose.bones:
        b.rotation_quaternion = (1, 0, 0, 0)
    error = max(error, diff(sample(), rest))
    assert error < 1e-5, (k, "reset", error)
    print(
        "PASS",
        ("reopen" if closed else "import"),
        k,
        "bones",
        len(arm.data.bones),
        "triangles",
        len(mesh.data.polygons),
        "shift",
        round(spread, 5),
        "rest",
        error,
        flush=True,
    )
    return arm, mesh


def setup(r, arm, mesh, output):
    ctx = bpy.context
    scene = ctx.scene
    scene.name = r["name"]
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1
    scene.render.fps = 60
    arm.data.name = r["kind"] + " armature"
    mesh.data.name = r["kind"] + " proxy"
    arm.show_in_front = True
    arm.data.display_type = "STICK"
    arm.data.show_names = False
    arm.data.show_axes = False
    arm.data.show_bone_custom_shapes = False
    mesh.data.color_attributes.active_color_index = 0
    scene.display.shading.color_type = "VERTEX"
    scene.display.shading.light = "STUDIO"
    if "Material_0" in bpy.data.materials:
        bpy.data.materials["Material_0"].name = "Training colours"
    ctx.view_layer.update()
    corners = [mesh.matrix_world @ Vector(c) for c in mesh.bound_box]
    centre = sum(corners, Vector()) / 8
    size = max((p - centre).length for p in corners)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type != "VIEW_3D":
                continue
            view = area.spaces.active
            view.shading.type = "SOLID"
            view.shading.light = "STUDIO"
            view.shading.color_type = "VERTEX"
            view.shading.show_cavity = True
            view.shading.cavity_type = "WORLD"
            view.shading.show_specular_highlight = False
            view.overlay.show_relationship_lines = False
            view.overlay.show_cursor = False
            view.overlay.show_outline_selected = False
            view.overlay.show_axis_x = True
            view.overlay.show_axis_y = True
            region = view.region_3d
            region.view_location = centre
            region.view_distance = max(1, size * 2.7)
            region.view_perspective = "ORTHO"
            region.view_rotation = Vector((-0.40, 1, -0.25)).to_track_quat("-Z", "Y")
    bpy.ops.object.select_all(action="DESELECT")
    arm.select_set(True)
    ctx.view_layer.objects.active = arm
    for bone in arm.data.bones:
        bone.select = False
    ctx.view_layer.update()
    bpy.ops.wm.save_as_mainfile(filepath=str(output), compress=True, check_existing=False)


def quat(v):
    return Quaternion((v[6], v[3], v[4], v[5])).normalized()


def coords(v):
    return Vector((v[0], -v[2], v[1]))


def flat(v, q, s):
    return [*v, *q, *s]


def make_channels(action, prefix, group, rows):
    props = (("location", 3), ("rotation_quaternion", 4), ("scale", 3))
    offset = 0
    for prop, count in props:
        for i in range(count):
            values = [r[offset + i] for r in rows]
            # Constant rest channels need no keys. Keys on every simulation frame
            # preserve one-frame pad changes and fast-moving wrists and shells.
            default = 1 if (prop == "rotation_quaternion" and i == 0 or prop == "scale") else 0
            if max(abs(v - default) for v in values) < 0.0000001:
                continue
            curve = action.fcurves.new(data_path=prefix + prop, index=i, action_group=group)
            points = curve.keyframe_points
            if max(values[1:]) - min(values[1:]) < 1e-8:
                values = values[:2]
            points.add(len(values))
            points.foreach_set("co", [comp for j, v in enumerate(values) for comp in (j, v)])
            for point in points:
                point.interpolation = "LINEAR"
            curve.update()
        offset += count


def action_for(obj, name):
    action = bpy.data.actions.new(name)
    obj.animation_data_create()
    obj.animation_data.action = action
    return action


def build(r, d, output):
    ctx = bpy.context
    scene = ctx.scene
    k = r["kind"]
    root = bpy.data.objects[k]
    arm = bpy.data.objects["Bearing"]
    mesh = bpy.data.objects["Proxy"]
    root.rotation_mode = arm.rotation_mode = "QUATERNION"
    move = action_for(root, r["name"] + " · Travel")
    pose = action_for(arm, r["name"] + " · Joints")
    rest = d["bind"]
    # The glTF importer maps world +Y to Blender +Z. Its Blender setting
    # keeps each bone's joint-local axes. Apply the change of basis only
    # to the outer objects and remove the bind transforms on the joints.
    C = Quaternion((1, 0, 0), math.pi * 0.5)
    ci = C.inverted()

    assert set(d["names"][2:]) == set(arm.pose.bones.keys()), k
    for j, name in enumerate(d["names"]):
        action = move if j == 0 else pose
        prefix = "" if j < 2 else 'pose.bones["' + name + '"].'
        if j > 1:
            arm.pose.bones[name].rotation_mode = "QUATERNION"
        inv = quat(rest[j]).inverted()
        start = Vector(rest[j][0:3])
        prev = Quaternion()
        rows = [[0, 0, 0, 1, 0, 0, 0, 1, 1, 1]]
        for f in d["frames"]:
            tr = f[j]
            if j < 2:
                v = coords(tr)
                q = C @ quat(tr) @ ci
                scales = [tr[7], tr[9], tr[8]]
            else:
                v = inv @ (Vector(tr[0:3]) - start)
                q = inv @ quat(tr)
                scales = tr[7:10]
            if prev.dot(q) < 0:
                q.negate()
            prev = q
            rows.append(flat(v, q, scales))
        make_channels(action, prefix, "Position" if j < 2 else name, rows)
    if not move.fcurves:
        root.animation_data_clear()
        bpy.data.actions.remove(move)
    scene.frame_start = 0
    scene.frame_end = len(d["frames"])
    scene.render.fps = 60
    scene.render.fps_base = 1
    scene.timeline_markers.new("Bind", frame=0)
    for i, state in d["state"]:
        scene.timeline_markers.new(state.replace("_", " ").capitalize(), frame=i)
    scene.frame_set(0)
    arm.show_in_front = True
    # Save a readable orthographic view of the entire demonstration.
    low = Vector((1e5,) * 3)
    high = -low
    for _, data in d["probes"]:
        for row in data:
            p = coords(row[1:])
            for axis in range(3):
                low[axis] = min(low[axis], p[axis])
                high[axis] = max(high[axis], p[axis])
    for v in mesh.data.vertices:
        for axis in range(3):
            low[axis] = min(low[axis], v.co[axis])
            high[axis] = max(high[axis], v.co[axis])
    centre = (low + high) * 0.5
    spread = high - low
    size = max(1, spread.x, spread.y, spread.z)
    arm.data.show_names = False
    ctx.view_layer.update()
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type != "VIEW_3D":
                continue
            view = area.spaces.active
            region = view.region_3d
            region.view_location = centre
            region.view_distance = max(2, 1.25 * size)
            if spread.y > spread.x * 1.55:
                region.view_rotation = Vector((-0.94, 0.36, -0.31)).to_track_quat("-Z", "Y")
            view.overlay.show_relationship_lines = False
            view.overlay.show_cursor = False
            view.overlay.show_outline_selected = False
    scene.name = r["name"]
    scene["encounter"] = r["name"]
    scene["how_to_play"] = r["counter"]
    scene["inspector"] = SITE + "tools/enemies/motion-review.html?kind=" + k
    scene["wharf"] = SITE + "?playtest&level=enemy-lab&foe=" + k
    title = bpy.data.texts.new("Rig notes")
    title.write(
        "\n".join(
            [
                r["name"] + "    /    " + k,
                "",
                "Frame 0 holds the clean bind pose. Play from frame 1 at 60 fps.",
                "The timeline labels follow the game state for this run. Motion is sampled from the running simulation.",
                "The proxy gives scale and joint placement. Replace the proxy surface when the new skin is weighted.",
                "Keep the existing Bearing armature, root object and joint names. The outer object owns travel.",
                "Inspection includes the animated rig. The live game supplies any separate weapons, cargo or effects.",
                "The moving spring leaves a different object on the floor after a hit.",
                "Toggle Overlays for a clear view of the surface.",
                "",
                r["counter"],
                "",
                scene["inspector"],
                scene["wharf"],
                "",
                "The simulation chooses when to turn or strike. Use these actions to check a skin in Blender.",
                "Keep the actions separate from the runtime logic. The original GLBs contain only the bind poses.",
                "",
            ]
        )
    )
    scene.frame_set(0)
    bpy.ops.wm.save_as_mainfile(filepath=str(output), compress=True, check_existing=False)


def verify(r, d):
    k = r["kind"]
    ctx = bpy.context
    scene = ctx.scene
    mesh = bpy.data.objects["Proxy"]
    n = len(mesh.data.vertices)
    assert scene.frame_start == 0 and scene.frame_end == len(d["frames"]), k
    assert len(scene.timeline_markers) == len(d["state"]) + 1

    peak = 0
    total = 0
    worst = (None, None)
    for i, data in [[0, None]] + d["probes"]:
        scene.frame_set(i)
        ctx.view_layer.update()
        em = mesh.evaluated_get(ctx.evaluated_depsgraph_get())
        vertices = em.data.vertices
        assert len(vertices) == n
        tree = KDTree(n)
        coords_world = [em.matrix_world @ v.co for v in vertices]
        if not i:
            rest = max((v.co - coords_world[idx]).length for idx, v in enumerate(mesh.data.vertices))
            assert rest < 1e-5, (k, "bind", rest)
            continue
        for j, co in enumerate(coords_world):
            tree.insert(co, j)
        tree.balance()
        for j, x, y, z in data:
            p = coords((x, y, z))
            # The importer can reorder or merge coincident mesh vertices.
            nearest, _, err = tree.find(p)
            assert math.isfinite(err)
            if err > peak:
                peak = err
                worst = (i, j, tuple(p), tuple(nearest))
            total += 1
    assert peak < 0.00008, (k, peak, worst)
    print("PASS", k, scene.frame_end, total, peak, flush=True)
    ctx.scene.frame_set(0)
    return total, peak


def export_library(archive, folder, out):
    """Read only the expected filenames. Never overwrite a working skin."""
    with ZipFile(archive) as library:
        raw = library.read("rigs.json")
        roles = json.loads(raw)["rigs"]
        keys = {p.stem for p in folder.glob("*.json")}
        assert keys == {r["kind"] for r in roles} and len(keys) == len(roles)
        out.mkdir(parents=True, exist_ok=False)
        bind = out / "Bind"
        motion = out / "Motion"
        bind.mkdir()
        motion.mkdir()
        (out / "rigs.json").write_bytes(raw)
        with (out / "index.csv").open("w", encoding="utf-8-sig", newline="") as index:
            rows = csv.writer(index)
            rows.writerow(
                [
                    "Encounter",
                    "Code",
                    "Form",
                    "Movement",
                    "Joints",
                    "Triangles",
                    "Last frame",
                    "Timeline markers",
                    "Play",
                    "Inspect",
                    "Counter",
                ]
            )
            for r in roles:
                k = r["kind"]
                assert re.fullmatch(r"[A-Za-z0-9]+", k)
                glb = folder / (k + "-bind.glb")
                glb.write_bytes(library.read(glb.name))
                d = json.loads((folder / (k + ".json")).read_text(encoding="utf-8"))
                assert d["kind"] == k and d["names"][2:] == [j["name"] for j in r["joints"]]
                bpy.ops.wm.read_factory_settings(use_empty=True)
                bpy.context.preferences.filepaths.save_version = 0
                bpy.ops.import_scene.gltf(
                    filepath=str(glb), bone_heuristic="BLENDER", disable_bone_shape=True
                )
                arm, mesh = check(r)
                setup(r, arm, mesh, bind / (k + ".blend"))
                bpy.ops.wm.open_mainfile(filepath=str(bind / (k + ".blend")), load_ui=True)
                check(r, True)
                build(r, d, motion / (k + ".blend"))
                bpy.ops.wm.open_mainfile(filepath=str(motion / (k + ".blend")), load_ui=False)
                verify(r, d)
                rows.writerow(
                    [
                        r["name"],
                        k,
                        r["rig"],
                        r["movement"],
                        len(r["joints"]),
                        r["triangles"],
                        len(d["frames"]),
                        "   ".join(str(i) + " " + state for i, state in d["state"]),
                        SITE + "?playtest&level=enemy-lab&foe=" + k,
                        SITE + "tools/enemies/motion-review.html?kind=" + k,
                        r["counter"],
                    ]
                )
    print("Verified", len(roles), "binds and motion takes", flush=True)


if __name__ == "__main__":
    export_library(*(Path(arg) for arg in sys.argv[sys.argv.index("--") + 1 :]))
