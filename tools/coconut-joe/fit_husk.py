"""Resculpt the game's Tripo Smart Mesh into Joe's neutral, animation-ready husk.

Run from the repo root with Python 3, NumPy and SciPy. No remote/provider calls.
Projection puts loops around three holes instead of stretching the plant's
triangles (or its disconnected spines) across moving facial features.
"""

import hashlib
import json
import struct
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

SOURCE = Path("public/desert-canyon/plants/barrel-cactus.glb")
TARGET = Path("public/characters/coconut-joe/husk.bin")
NX, NY = 96, 49


def source_mesh():
    data = SOURCE.read_bytes()
    info = json.loads((SOURCE.parent / "manifest.json").read_text())
    asset = next(a for a in info["assets"] if a["file"] == SOURCE.name)
    assert hashlib.sha256(data).hexdigest() == asset["sha256"]
    end = struct.unpack_from("<I", data, 12)[0] + 20
    model = json.loads(data[20:end])
    prim = model["meshes"][0]["primitives"][0]

    def read(index, dtype, size):
        a = model["accessors"][index]
        view = model["bufferViews"][a["bufferView"]]
        start = end + 8 + view.get("byteOffset", 0) + a.get("byteOffset", 0)
        return np.frombuffer(data, dtype, count=a["count"]*size, offset=start)

    raw = read(prim["attributes"]["POSITION"], "<f4", 3).reshape(-1, 3)
    points, weld = np.unique(raw, axis=0, return_inverse=True)
    triangles = weld.ravel()[read(prim["indices"], "<u4", 1)].reshape(-1, 3)
    assert len(triangles) == asset["triangles"] <= 30_000
    edges = np.vstack((triangles[:, [0, 1]], triangles[:, [1, 2]]))
    graph = coo_matrix((np.ones(len(edges)), edges.T), shape=(len(points),)*2)
    _, ids = connected_components(graph, directed=False)
    body = triangles[ids[triangles[:, 0]] == np.argmax(np.bincount(ids))]
    print(f"Tripo {asset['taskId']}: {len(triangles)} triangles, {len(body)} in main shell.")
    return points[body]


def project(triangles):
    # Stand the dominant pod upright and bring its long axis back to round.
    a = 0.53
    c, s = np.cos(a), np.sin(a)
    vertices = (triangles - [0.121, 0.344, -0.017]) @ [[c, s, 0], [-s, c, 0], [0, 0, 1]]
    vertices /= [0.319, 0.413, 0.319]
    lon, lat = np.meshgrid(np.arange(NX)*2*np.pi/NX, np.linspace(-np.pi/2, np.pi/2, NY))
    rays = np.array([np.sin(lon)*np.cos(lat), np.sin(lat), np.cos(lon)*np.cos(lat)])
    directions = rays.reshape(3, -1).T
    # First intersection looking out from the pith. Binocular symmetry and
    # the missing underside are sculpted during the spherical fit below.
    radii = np.full(len(directions), np.inf)
    for face in vertices:
        if abs(np.linalg.det(face)) < 1.e-9:
            continue
        weights = directions @ np.linalg.inv(face)
        inside = (weights >= -1.e-7).all(axis=1)
        radii[inside] = np.minimum(radii[inside], 1 / weights[inside].sum(axis=1))
    r = radii.reshape(NY, NX)
    # The two small attached buds and cut base are outside the working
    # ellipsoid. Bring them back to the surrounding surface before smoothing.
    r = np.where((r < 1.22) & (r > .76), r, 1.)
    r = gaussian_filter(r, (1.76, 2.13), mode=("reflect", "wrap"))
    # Ease off at the deepest cuts. A hard clamp in the middle of a
    # ridge leaves a visible kink as the silhouette rotates past it.
    r = 1 + np.cos(lat) * .175 * np.tanh((r - 1) / .18)
    # Align a ridge with the centre of the face. Store radial samples at
    # 1/640 shell radius, independent of the topology of the rig.
    field = np.rint(np.roll(r - 1, 6, axis=1)*640).clip(-127, 127).astype("i1")
    TARGET.write_bytes(field.tobytes())
    print(f"{TARGET}: {field.size} samples {field.min()}..{field.max()}")


if __name__ == "__main__":
    project(source_mesh())
