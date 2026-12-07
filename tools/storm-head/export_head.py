"""Bake Storm v1.1's evaluated face controls to a head-only glTF for Bone Man.

blender -b storm_v1.1.blend -P tools/storm-head/export_head.py -- output.glb.gz
"""
import gzip
import hashlib
import json
import math
import struct
import sys
import tempfile
from pathlib import Path

import bpy
from mathutils import Matrix, Vector
import numpy as np

PARTS = (
    "head", "hair_base", "hair_clumps", "eyebrows", "eye_anim.L", "eye_anim.R",
    "eye_dots.L", "eye_dots.R", "teeth_top", "teeth_bottom", "gums_top",
    "gums_bottom", "tongue",
)
rig = bpy.data.objects["RIG-storm"]
parts = {name: bpy.data.objects["GEO-storm-" + name] for name in PARTS}
graph = bpy.context.evaluated_depsgraph_get()


def loc(bone, x=0, y=0, z=0):
    return (bone, "location", (x, y, z))


def jaw(degrees):
    return ("DEF-Jaw", "rotation_euler", (math.radians(-degrees), 0, 0))


def corners(width=0, lift=0, forward=0):
    return [loc("CTL-Lips_corn." + side, sign * width, lift, forward)
            for side, sign in (("L", 1), ("R", -1))]


def channel_poses():
    # Units are metres in each Storm control's own axes. Bake combinations
    # together for the speech poses so jaw-dependent lip correctives take effect.
    poses = {
        "viseme_A": [loc("CTL-Lips_main_upp", y=-.0013), loc("CTL-Lips_main_low", y=.0020)],
        "viseme_B": [jaw(4), *corners(.006, .001), loc("CTL-Lips_main_upp", y=.002)],
        "viseme_C": [jaw(13), *corners(.011, .002), loc("CTL-Lips_main_upp", y=.003)],
        "viseme_D": [jaw(24), *corners(-.002), loc("CTL-Lips_main_upp", y=.003)],
        "viseme_E": [jaw(14), *corners(-.012, 0, .003), loc("CTL-Lips_main_upp", z=.004)],
        "viseme_F": [jaw(5), *corners(-.018, 0, .004), loc("CTL-Lips_main_upp", z=.007),
                     loc("CTL-Lips_main_low", z=.007)],
        "viseme_G": [jaw(5), loc("CTL-Lips_main_low", y=.004, z=-.005),
                     loc("CTL-Lips_main_upp", y=.004)],
        "viseme_H": [jaw(10), loc("P-Tongue5", y=.010, z=-.013)],
        "jawOpen": [jaw(24)],
        "mouthPucker": [*corners(-.016, 0, .004), loc("CTL-Lips_main_upp", z=.006),
                        loc("CTL-Lips_main_low", z=.006)],
        "mouthFunnel": [*corners(-.013), loc("CTL-Lips_main_upp", y=.003, z=.004),
                        loc("CTL-Lips_main_low", y=-.003, z=.004)],
        "mouthRollLower": [loc("CTL-Lips_main_low", y=.002, z=-.005)],
        "mouthRollUpper": [loc("CTL-Lips_main_upp", y=-.002, z=-.005)],
        "browInnerUp": [loc("CTL-Brow_in." + side, y=.019) for side in ("L", "R")],
        "cheekPuff": [loc("CTL-Cheek_puff." + side, y=.012) for side in ("L", "R")],
    }
    for side, label, sign in (("L", "Left", 1), ("R", "Right", -1)):
        def side_pose(name, bone, **kw):
            poses[name + label] = [loc(bone + "." + side, **kw)]
        side_pose("eyeBlink", "PRP-Eye_blink", y=-.060)
        side_pose("browDown", "CTL-Brow_all", y=-.016)
        side_pose("browOuterUp", "CTL-Brow_out", y=.022)
        side_pose("cheekSquint", "CTL-Cheek_all", y=.012)
        side_pose("mouthSmile", "CTL-Lips_corn", x=.014 * sign, y=.014)
        side_pose("mouthFrown", "CTL-Lips_corn", x=-.004 * sign, y=-.014)
        side_pose("mouthStretch", "CTL-Lips_corn", x=.018 * sign)
        side_pose("mouthUpperUp", "CTL-Lips_local1_upp", y=.009)
        side_pose("mouthLowerDown", "CTL-Lips_local1_low", y=-.009)
        side_pose("eyeLookIn", "TGT-Eye", x=-.075 * sign)
        side_pose("eyeLookOut", "TGT-Eye", x=.075 * sign)
        side_pose("eyeLookUp", "TGT-Eye", y=.065)
        side_pose("eyeLookDown", "TGT-Eye", y=-.065)
    return poses


def head_coordinates(world):
    world = np.array(world, copy=True)
    world[..., 2] -= .982
    return (world * 1.058).astype(np.float32)


def coordinates(mesh, matrix):
    co = np.empty(len(mesh.vertices) * 3, dtype=np.float32)
    mesh.vertices.foreach_get("co", co)
    world = co.reshape(-1, 3) @ np.array(matrix.to_3x3()).T + np.array(matrix.translation)
    return head_coordinates(world)


def hidden_dental_vertices(mesh, world):
    # Retain complete front teeth, including roots. The paired rear molars
    # and the gum surfaces behind them are inside the cheeks in this shot.
    adjacent = [[] for _ in mesh.vertices]
    for edge in mesh.edges:
        a, b = edge.vertices
        adjacent[a].append(b)
        adjacent[b].append(a)
    visited = set()
    hidden = set()
    for start in range(len(adjacent)):
        if start in visited:
            continue
        island = {start}
        stack = [start]
        while stack:
            for vertex in adjacent[stack.pop()]:
                if vertex not in island:
                    island.add(vertex)
                    stack.append(vertex)
        visited.update(island)
        if world[list(island), 1].mean() > -.091:
            hidden.update(island)
    return hidden


# Original v1.1 edge loop between the jaw underside and the throat, ordered
# with its normal towards the collar. Its vertices still follow the jaw rig.
JAW_RIM = (135, 2521, 3829, 2495, 2494, 2493, 2465, 2492, 2491, 2513, 2471,
           3596, 2483, 3900, 2474, 2516, 2945, 145, 543, 61, 19, 1542, 28,
           1223, 16, 58, 36, 37, 9, 38, 39, 40, 1470, 66)


def neck_vertices(mesh, co):
    adjacent = [set() for _ in mesh.vertices]
    for edge in mesh.edges:
        a, b = edge.vertices
        adjacent[a].add(b)
        adjacent[b].add(a)
    rim = set(JAW_RIM)
    if any(b not in adjacent[a] for a, b in zip(JAW_RIM, JAW_RIM[1:] + JAW_RIM[:1])):
        raise ValueError("Could not locate the Storm v1.1 jaw loop")
    removed = set()
    stack = [int(co[:, 2].argmin())]
    while stack:
        i = stack.pop()
        if i not in removed and i not in rim:
            removed.add(i)
            stack.extend(adjacent[i] - removed - rim)
    if not 100 < len(removed) < len(co) // 4:
        raise ValueError("Unexpected neck topology")
    return removed


def material(name):
    mat = bpy.data.materials.get("Game-" + name)
    if mat:
        return mat
    mat = bpy.data.materials.new("Game-" + name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    paint = mat.node_tree.nodes.new("ShaderNodeVertexColor")
    paint.layer_name = "Color"
    mat.node_tree.links.new(paint.outputs["Color"], shader.inputs["Base Color"])
    shader.inputs["Roughness"].default_value = {"Eye": .32, "Teeth": .4, "Hair": .84}.get(name, .68)
    return mat


def neutral_part(name, evaluated):
    mesh = evaluated.to_mesh(preserve_all_data_layers=True, depsgraph=graph)
    co = coordinates(mesh, evaluated.matrix_world)
    world = co / 1.058
    hidden = hidden_dental_vertices(mesh, world) if name.startswith("teeth") else set()
    if name == "head":
        hidden = neck_vertices(mesh, co)
    faces = [p for p in mesh.polygons if not (hidden and any(i in hidden for i in p.vertices))
             and not (name.startswith("gums") and world[list(p.vertices), 1].mean() > -.085)]
    data = bpy.data.meshes.new("Storm-" + name)
    polygons = [list(p.vertices) for p in faces]
    if name == "head":
        polygons.append(JAW_RIM)
    data.from_pydata(co, [], polygons)
    data.update()
    group = ("Hair" if name.startswith("hair") or name == "eyebrows" else
             "Eye" if name.startswith("eye") else "Teeth" if name.startswith("teeth") else "Skin")
    data.materials.append(material(group))
    colors = data.color_attributes.new(name="Color", type="BYTE_COLOR", domain="CORNER")
    source = mesh.color_attributes.get("Color") or mesh.color_attributes.get("Attribute")
    for poly, original in zip(data.polygons, faces):
        poly.use_smooth = original.use_smooth
        mat = mesh.materials[original.material_index].name
        for out, old, vertex in zip(poly.loop_indices, original.loop_indices, original.vertices):
            if mat == "storm-skin-mouthbag":
                color = (.16, .032, .024, 1)
            elif mat == "storm-eyes-pupil":
                color = (.006, .004, .003, 1)
            elif source:
                color = source.data[vertex if source.domain == "POINT" else old].color
            else:
                color = (1, 1, 1, 1)
            colors.data[out].color = color
    if name == "head":
        # Seal the underside using the same animated rim and its skin paint.
        rim_colors = {l.vertex_index: colors.data[l.index].color[:] for l in data.loops
                      if l.index < data.polygons[-1].loop_start and l.vertex_index in JAW_RIM}
        for loop in data.polygons[-1].loop_indices:
            colors.data[loop].color = rim_colors[data.loops[loop].vertex_index]
    obj = bpy.data.objects.new("Storm-" + name, data)
    bpy.context.scene.collection.objects.link(obj)
    obj.shape_key_add(name="Basis")
    evaluated.to_mesh_clear()
    return obj, co


def sample(pose_name):
    bpy.context.view_layer.update()
    moved = 0
    for name, source in parts.items():
        evaluated = source.evaluated_get(graph)
        mesh = evaluated.to_mesh()
        obj, neutral = baked[name]
        co = coordinates(mesh, evaluated.matrix_world)
        evaluated.to_mesh_clear()
        if co.shape != neutral.shape:
            raise ValueError(f"{pose_name} changes {name} topology")
        changed = np.max(np.abs(co - neutral), axis=1) > .000025
        if changed.any():
            key = obj.shape_key_add(name=pose_name, from_mix=False)
            key.data.foreach_set("co", np.where(changed[:, None], co, neutral).ravel())
            moved += int(changed.sum())
    if not moved:
        raise ValueError(f"{pose_name} did not move any vertices")
    print(pose_name, moved, flush=True)


# Use the authored animation cage consistently at every viewing distance.
for part in parts.values():
    for mod in part.modifiers:
        if mod.type == "SUBSURF":
            mod.show_viewport = False
bpy.context.view_layer.update()
# Preserve the cranial pivot from the neutral Blender rig before evaluating
# any expression. These landmarks have no jaw or lip weights.
ear_bases = {side: head_coordinates(rig.matrix_world @ rig.pose.bones["DEF-Ear_base." + side].head)
             for side in ("L", "R")}
baked = {name: neutral_part(name, obj.evaluated_get(graph)) for name, obj in parts.items()}

for name, controls in channel_poses().items():
    previous = []
    for bone, prop, offset in controls:
        control = getattr(rig.pose.bones[bone], prop)
        previous.append((control, tuple(control)))
        for axis in range(3):
            control[axis] += offset[axis]
    sample(name)
    for control, values in previous:
        control[:] = values

# Each library pose is evaluated from the same unchanged starting file. Apply
# its keyed transforms and custom channels through Blender's native pose API.
basis = {b.name: b.matrix_basis.copy() for b in rig.pose.bones}
for action in sorted((a for a in bpy.data.actions if a.name.startswith("Face_") and a.name != "Face_Default"), key=lambda a: a.name):
    for b in rig.pose.bones:
        b.matrix_basis = basis[b.name]
    rig.pose.apply_pose_from_action(bpy.data.actions["Face_Default"], evaluation_time=1)
    rig.pose.apply_pose_from_action(action, evaluation_time=1)
    sample(action.name)

def fit_to_bone_man(objects):
    # Match the visible rest vertices. The intentionally unused neck and dental
    # vertices still have source indices for sampling morphs, but never render.
    visible = []
    for obj, positions in objects.values():
        indices = np.fromiter((loop.vertex_index for loop in obj.data.loops), dtype=int)
        visible.append(positions[np.unique(indices)])
    surface = np.concatenate(visible)
    low, high = surface.min(axis=0), surface.max(axis=0)

    reference = Path(__file__).resolve().parents[2] / "public/characters/meshy-head/provenance.json"
    mapping = json.loads(reference.read_text())["runtimeMapping"]
    bounds = mapping["runtimeBounds"]
    skull_min = np.array(bounds["min"]) * mapping["restScale"]
    skull_max = np.array(bounds["max"]) * mapping["restScale"]
    # Convert Three.js X/Y/Z to Blender X/-Z/Y and undo the two heads'
    # independent Character Lab width/depth controls in the shared mount.
    ratio = np.array([1.18 / 1.04, 1.30 / 1.06, 1.0])
    target_size = (skull_max - skull_min)[[0, 2, 1]] * ratio
    target_low = np.array([skull_min[0], -skull_max[2], skull_min[1]]) * ratio
    target_low[1] += (.105 - .045) / (1.64 * 1.06)  # match the skull's fore-aft centre
    target_low[2] += .008  # narrow neutral gap above the top vertebra
    scale = target_size / (high - low)
    transform = np.eye(4)
    transform[:3, :3] = np.diag(scale)
    transform[:3, 3] = target_low - low * scale
    matrix = Matrix(transform.tolist())
    for obj, _ in objects.values():
        obj.data.transform(matrix, shape_keys=True)
        obj.data.update()
    return matrix


fit = fit_to_bone_man(baked)
bpy.ops.object.select_all(action="DESELECT")
for side, point in ear_bases.items():
    socket = bpy.data.objects.new("Storm-ear-" + side, None)
    socket.location = fit @ Vector(point)
    bpy.context.scene.collection.objects.link(socket)
    socket.select_set(True)
for obj, _ in baked.values():
    obj.select_set(True)
out = Path(sys.argv[sys.argv.index("--") + 1])
with tempfile.TemporaryDirectory() as temporary:
    raw = Path(temporary) / "storm.glb"
    bpy.ops.export_scene.gltf(filepath=str(raw), use_selection=True, export_animations=False,
                              export_morph_normal=True, export_try_sparse_sk=True,
                              export_try_omit_sparse_sk=True, export_extras=False)
    blob = raw.read_bytes()
    size = struct.unpack_from("<I", blob, 12)[0]
    gltf = json.loads(blob[20:20 + size])
    triangles = sum(gltf["accessors"][p["indices"]]["count"] // 3
                    for m in gltf["meshes"] for p in m["primitives"])
    if triangles > 30000:
        raise ValueError(f"Head exceeds the game budget: {triangles} triangles")
    out.write_bytes(gzip.compress(blob, compresslevel=9, mtime=0))
    print("Head export", triangles, "triangles,", out.stat().st_size, "bytes, source SHA256",
          hashlib.sha256(Path(bpy.data.filepath).read_bytes()).hexdigest())
