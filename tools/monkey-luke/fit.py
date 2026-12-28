"""Re-fit the owner's Meshy meshes to the Titan bind pose and paint the island regalia.

Run from the project root with Python 3, NumPy, SciPy and the game's Node dependencies.
Every exported skin uses the unchanged encounter skeleton. All coordinates are in rig units.
"""
import base64
import json
import re
import struct
import subprocess
from functools import lru_cache
from pathlib import Path

import numpy as np
from scipy.interpolate import CubicSpline, PchipInterpolator
from scipy.sparse import coo_matrix, diags
from scipy.sparse.csgraph import connected_components
from scipy.spatial.transform import Rotation

FUR, LEATHER, GOLD, TEAL, IVORY, THROAT, TONGUE, NOSE, ENAMEL, NAIL = range(10)
ART = Path('public/enemies/monkey-luke')
TAU = 2 * np.pi


def bind(source=None):
    global bones, names, frames
    bones = json.loads(Path(source).read_bytes() if source else subprocess.check_output(
        ['node', 'tools/monkey-luke/bind.mjs']))
    names = [j['id'] for j in bones]
    frames = {j['id']: np.array(j['frame']).reshape((4, 4)).T for j in bones}


def units(p):
    return p / np.maximum(1e-12, np.linalg.norm(p, axis=-1, keepdims=True))


def stack(*args):
    return np.stack(np.broadcast_arrays(*args), axis=-1)


def smooth(a, b, x):
    k = np.clip((x-a)/(b-a), 0, 1)
    return k*k*(3-2*k)


def mix(a, b, t):
    return np.array(a) + (np.array(b)-a)*np.asarray(t)[..., None]


def rgb(s):
    return np.frombuffer(bytes.fromhex(s.lstrip('#')), 'u1').astype(float) / 255 if isinstance(s, str) else np.asarray(s)


def gradient(a, b, t):
    return mix(rgb(a), rgb(b), t)


def colors(base, strength):
    return rgb(base) * np.asarray(strength)[..., None]


def length(bone):
    j = bones[names.index(bone)]
    return np.linalg.norm(np.subtract(j['tail'], j['head']))


def frame(p, parent, relative_to='root'):
    if parent == relative_to:
        return np.asarray(p)
    m = np.linalg.solve(frames[relative_to], frames[parent])
    return np.asarray(p) @ m[:3, :3].T + m[:3, 3]


def spin(p, rot):
    return np.asarray(p) @ Rotation.from_euler('xyz', rot).as_matrix().T


def weld(p, f):
    _, originals, mapping = np.unique(p.round(5), axis=0, return_index=True, return_inverse=True)
    return p[originals], mapping.ravel()[f]


def adjacency(p, tris):
    r = tris.ravel()
    c = np.roll(tris, 1, axis=1).ravel()
    a = coo_matrix((np.ones(len(r)), (r, c)), shape=(len(p), len(p))).tocsr()
    a = a+a.T
    return diags(1 / np.asarray(a.sum(1)).ravel()) @ a


@lru_cache(None)
def meshy(name):
    """The shipped, axis-converted meshes. Weld UV seams before fairing."""
    raw = Path(f'src/character/meshy{name}.generated.ts').read_text()
    def arrays(key, kind):
        for src in re.findall(r'"'+key+r'Base64":\s*"([^"]+)"', raw):
            yield np.frombuffer(base64.b64decode(src), kind).reshape((-1, 3))
    parts = []
    for p, f in zip(arrays('positions', '<f'), arrays('indices', '<u2')):
        p, f = weld(p.astype(float), f.astype(int))
        if name in ('Head', 'Torso', 'Shorts'):
            # Use the external shell of the crowned skull / tank.
            _, ids = connected_components(adjacency(p, f), directed=False)
            f = f[ids[f[:, 0]] == ids[np.argmin(p[:, 0])]]
            p = p[np.unique(f)]
            f = np.searchsorted(np.unique(f), f)
        parts.append((p, f))
    return parts


def fair(p, f, count, amount=.46):
    a = adjacency(p, f)
    for _ in range(count):
        p = p*(1-amount) + (a @ p)*amount
    return p


@lru_cache(None)
def rattle():
    """Join Meshy's three Ivory Rattle pieces on their two matching cut rings."""
    parts = meshy('LimbBone')[3:6]
    ps, fs, y, base = [], [], 0, 0
    for p, f in parts:
        ps.append(p + [0, y, 0])
        fs.append(f+base)
        y += p[:, 1].min()
        base += len(p)
    p, f = weld(np.vstack(ps), np.vstack(fs))
    # Rotate its long axis from -Y to +Y, preserving the silhouette in front view.
    p = fair((p-[0, y/2, 0])*[-1, -1, 1], f, 4)
    y = (p[:, 1]-p[:, 1].min())/np.ptp(p[:, 1])
    radii = np.linalg.norm(p[:, [0, 2]], axis=1)
    return p, f, y, radii


def grid(n, m, closed=True, wrap=False):
    """n samples around a contour, m profiles along it. Duplicate the UV seam for painting."""
    i, j = np.meshgrid(np.arange(n+1), np.arange(m+1))
    a = i[:-1, :-1]+j[:-1, :-1]*(n+1)
    b, c, d = a+1, a+n+1, a+n+2
    tris = np.r_[stack(a, b, c).reshape(-1, 3), stack(c, b, d).reshape(-1, 3)]
    labels = (i % n if closed else i) + (j % m if wrap else j)*(n+1)
    return i.ravel()/n, j.ravel()/m, tris, labels.ravel()


def normals(p, f, labels=None):
    a, b, c = p[f].transpose(1, 0, 2)
    face = np.cross(b-a, c-a)
    if labels is None:
        labels = np.arange(len(p))
    normal = np.zeros_like(p)
    for idx in range(3):
        np.add.at(normal, labels[f[:, idx]], face)
    return units(normal[labels])


def orient(p, f):
    a, b, c = p[f].transpose(1, 0, 2)
    return f if np.sum(np.cross(b-a, c-a)*(a-p.mean(axis=0))) > 0 else f[:, ::-1]


def paint(paint, n):
    return np.broadcast_to(rgb(paint), (n, 3))


class Skin:
    def __init__(self, name, budget=30000):
        self.name, self.budget, self.parts = name, budget, []
        self.parent = 'head'
        self.fins = []
        self.loose = []

    def add(self, p, f, material, color, bone=None, uv=None, labels=None, auto=True, soft=0, detail=0):
        p = np.asarray(p).reshape(-1, 3)
        p = frame(p, self.parent)
        if auto:
            f = orient(p, f)
        normal = normals(p, f, labels)
        if soft:
            normal = units(fair(normal, f, soft))
        n = len(p)
        if uv is None:
            uv = p[:, :2]
        weights = np.zeros((n, len(names)))
        if bone is None:
            bone = self.parent
        for key, amt in ({bone: 1} if isinstance(bone, str) else bone).items():
            weights[:, names.index(key)] = amt
        ids = np.argpartition(-weights, 4, axis=1)[:, :4]
        w = np.maximum(0, np.take_along_axis(weights, ids, axis=1))
        w[w < 1.e-8] = 0
        ids[w == 0] = 0  # glTF requires unused slots to reference joint zero.
        w /= w.sum(axis=1)[:, None]
        # TEXCOORD_1.y: signed hand heat (1 palm to 1.25 back), 1.5 for the beard, 2 for the pelt,
        # 3 for short chest hair, -3 for the mouth, -4 for the brow flinch.
        if self.name in ('torso', 'coat', 'wrap') and detail == 0:
            detail = 2
        style = np.broadcast_to(stack(material, detail), (n, 2))
        self.parts.append((p, f, normal, np.asarray(uv), paint(color, n), style, ids, w))

    def ball(self, center, size, material, color, bone=None, rot=(0, 0, 0), n=16, m=10, power=1., warp=None, **kw):
        u, v, f, labels = grid(n, m)
        t, r = u*TAU, v*np.pi
        q = stack(np.cos(t)*np.sin(r), -np.cos(r), np.sin(t)*np.sin(r))
        if power != 1:
            q = np.sign(q)*np.abs(q)**power
        if warp:
            q = warp(*q.T)
        p = spin(q * np.asarray(size), rot) + center
        labels[v == 0] = 0
        labels[v == 1] = labels[-1]
        c = color(*q.T) if callable(color) else color
        self.add(p, f, material, c, bone, stack(u, v), labels, **kw)

    def stroke(self, path, widths, material, color, bone=None, n=8, m=8, aspect=.78,
               normal=(0, 0, 1), shift=0, twist=0, flute=0, fibres=0, lay=None, **kw):
        """Sweep an elliptical brush along a 3D spline with optional fluted ridges."""
        u, v, f, labels = grid(n, m)
        line = CubicSpline(np.linspace(0, 1, len(path)), path, bc_type='natural')
        # Parallel transport the section around the bend. A fresh cross product on
        # each ring would flip the fibres if a lock curled through the reference axis.
        tangent = units(line(np.linspace(0, 1, m+1), 1))
        across = np.cross(tangent, normal)
        centre = np.argmax(np.linalg.norm(across, axis=1))
        across[centre] = units(across[centre])
        for direction in (1,-1):
            for i in range(centre+direction, m+1 if direction>0 else -1, direction):
                previous = i-direction
                axis = np.cross(tangent[previous],tangent[i])
                k = np.cross(axis,across[previous])
                across[i] = across[previous]+k+np.cross(axis,k)/(1+np.dot(tangent[previous],tangent[i]))
        brush = CubicSpline(np.linspace(0,1,m+1),across,bc_type='natural')
        def basis(t):
            a = units(brush(t))
            return a, units(np.cross(a,line(t,1)))
        a,b = basis(v)
        angle = TAU*u+twist*v
        if np.isscalar(widths):
            radii = np.full_like(v, widths)
        else:
            width_at = PchipInterpolator(np.linspace(0, 1, len(widths)), widths)
            radii = width_at(v)
        if flute:
            radii *= 1+flute*np.cos(5*angle+2*v)
        p = line(v) + (a*np.cos(angle)[:, None] + b*(np.sin(angle)*aspect)[:, None])*radii[:, None]
        tint = color(u, v) if callable(color) else color
        self.add(p, f, material, tint, bone, stack(u+shift, v), labels, **kw)
        if lay is not None:
            # Scatter at the roots follows the broad form of the underlying
            # muscle. The tips are free to turn into the rim light.
            direction = units(frame(lay,self.parent)-frame([0,0,0],self.parent))
            normal_field = self.parts[-1][2]
            amount = .66-.528*smooth(.56,.981,v)
            normal_field[:] = units(mix(normal_field,direction,amount))
        if not fibres:
            return
        # Curved, tapered fins along the outer comb. A painted fibre brush softens
        # just the outline. The underlying volume is fully skinned and opaque.
        reach = np.max(widths)
        u,v,f,_ = grid(1,14 if m>=16 else 6 if n>8 else 5,closed=False)
        tint = color(.19+.11*u,.316+.684*v)
        for i in range(fibres):
            seed = (shift + i*.617) % 1.
            a = (np.pi*(i%2) + .35*(seed-.5) if i<2 else TAU*(i-1.5)/max(2,fibres-1))
            t = .163+.886*v
            x,y = basis(t)
            angle = a+twist*t
            normal = np.cos(angle)[:,None]*x + np.sin(angle)[:,None]*y
            radius = np.cos(angle)[:,None]*x + aspect*np.sin(angle)[:,None]*y
            trace = width_at(np.minimum(t,1.))
            spread = ((.284+seed*.077)*u-.201) * (.432+.568*trace/reach)
            edge = trace+reach*(spread+.021*v)
            p = line(t) + radius*edge[:,None]
            self.add(p,f,FUR,tint,bone,stack(u if seed>.5 else 1-u,v),detail=kw.get('detail',0))
            fin = self.parts.pop()
            fin[2][:] = units(frame(normal,self.parent)-frame([0,0,0],self.parent))
            if lay is not None:
                fin[2][:] = units(mix(fin[2],direction,.49))
            self.fins.append(fin)

    def finish(self):
        self.solid = sum(len(part[1]) for part in self.parts)
        # Detachable teeth occupy consecutive ranges from the end of the
        # face index. A run can reveal or hide them without editing a buffer.
        for _,_,part in sorted(self.loose,key=lambda row: -row[0]):
            self.parts.append(part)
        self.parts.extend(self.fins)
        offset = 0
        tris = []
        for p, f, *_ in self.parts:
            tris.append(f + offset)
            offset += len(p)
        self.tris = np.vstack(tris)
        self.data = [np.vstack(a) for i, a in enumerate(zip(*self.parts)) if i != 1]
        self.exposure = np.ones(offset)
        print(f'{self.name:16s}  {len(self.tris):5d} / {self.budget} triangles   {offset:5d} verts')
        assert len(self.tris) <= self.budget <= 30000 and offset < 65536
        for a in self.data:
            assert np.isfinite(a).all()

    def save(self):
        """Write a standard GLB so each piece can also be inspected off the rig."""
        p, normals_, uv, c, style, ids, w = self.data
        arrays, views, buf = [], [], bytearray()

        def put(a, kind, typ, component, normalized=False):
            start = len(buf)
            buf.extend(np.asarray(a, kind).tobytes())
            views.append(dict(buffer=0, byteLength=len(buf)-start, byteOffset=start))
            if typ != 'MAT4':
                views[-1]['target'] = 34963 if typ == 'SCALAR' else 34962
            buf.extend(bytes(-len(buf) % 4))
            acc = dict(bufferView=len(views)-1, componentType=component, count=len(a), type=typ)
            if not arrays:
                acc.update(min=a.min(axis=0).astype('f').tolist(), max=a.max(axis=0).astype('f').tolist())
            if normalized:
                acc.update(normalized=True)
            arrays.append(acc)
            return len(arrays)-1

        # Store colors in linear light with art-directed contact shadows baked in.
        c = np.clip(c, 0, 1)
        c = np.where(c < .04045, c/12.92, ((c+.055)/1.055)**2.4)
        attributes = dict(
            POSITION=put(p, '<f', 'VEC3', 5126),
            NORMAL=put(normals_, '<f', 'VEC3', 5126),
            TEXCOORD_0=put(uv, '<f', 'VEC2', 5126),
            TEXCOORD_1=put(style, '<f', 'VEC2', 5126),
            COLOR_0=put(np.round(np.c_[c, self.exposure]*65535), '<u2', 'VEC4', 5123, True),
            JOINTS_0=put(ids, 'u1', 'VEC4', 5121),
            WEIGHTS_0=put(w, '<f', 'VEC4', 5126))
        # VEC3 ushort needs a 4-byte stride. The fourth lane carries sky exposure.
        primitive = dict(attributes=attributes, indices=put(self.tris.ravel(), '<u2', 'SCALAR', 5123))
        nodes, inverse = [], []
        for j in bones:
            m = frames[j['id']]
            inv = np.linalg.inv(m)
            if j['parent']:
                m = np.linalg.solve(frames[j['parent']], m)
            node = dict(name=j['id'])
            if not np.array_equal(m, np.eye(4)):
                node['matrix'] = m.T.ravel().tolist()
            kids = [idx for idx, child in enumerate(bones) if child['parent'] == j['id']]
            if kids:
                node['children'] = kids
            nodes.append(node)
            inverse.append(inv.T.ravel())
        nodes.append(dict(name=self.name, mesh=0, skin=0))
        if self.fins:
            nodes[-1]['extras'] = dict(fringeStart=3*self.solid)
        if self.loose:
            nodes[-1]['extras'] = dict(teeth=[
                dict(loss=loss, side=sign, count=len(part[1])*3)
                for loss,sign,part in reversed(sorted(self.loose,key=lambda row: -row[0]))])
        skin = dict(inverseBindMatrices=put(inverse, '<f', 'MAT4', 5126), joints=list(range(len(bones))), skeleton=0)
        document = dict(asset=dict(version='2.0', generator='BONE MAN · Monkey Luke'), scene=0,
                        scenes=[dict(nodes=[0, len(bones)])], nodes=nodes, skins=[skin],
                        meshes=[dict(name=self.name, primitives=[primitive])], accessors=arrays,
                        bufferViews=views, buffers=[dict(byteLength=len(buf))])
        header = json.dumps(document, separators=(',', ':')).encode()
        header += b' '*(-len(header) % 4)
        glb = struct.pack('<4sIII4s', b'glTF', 2, 28+len(header)+len(buf), len(header), b'JSON')
        path = ART / f'{self.name}.glb'
        path.write_bytes(glb + header + struct.pack('<I4s', len(buf), b'BIN\0') + buf)


def contact(pieces, size, samples=48):
    ps, ns, fs, start = [], [], [], 0
    for piece in pieces:
        ps.append(piece.data[0])
        ns.append(piece.data[1])
        fs.append(piece.tris[:piece.solid]+start)
        start += len(ps[-1])
    data = struct.pack('<II f I', start, len(np.vstack(fs)), size, samples) + \
        np.vstack(ps+ns).astype('<f').tobytes() + np.vstack(fs).astype('<u4').tobytes()
    result = subprocess.check_output(['node', 'tools/monkey-luke/occlusion.mjs'], input=data)
    fraction = np.frombuffer(result, '<f')
    cursor = 0
    for piece, p in zip(pieces, ps):
        occ = fraction[cursor:cursor+len(p)]
        occ = .65*occ+.35*(adjacency(p, piece.tris) @ occ)
        amt = np.clip(occ, 0, .79) ** .86
        piece.exposure = 1-amt
        piece.data[3] *= 1 - amt[:, None] * np.asarray([.758,.83,.87])
        cursor += len(p)


def contour(field, lo, hi, cell):
    """Surface nets. One vertex per boundary cell and a quad per crossed edge."""
    x,y,z = [np.arange(a,b,cell) for a,b in zip(lo,hi)]
    samples = np.stack(np.meshgrid(x,y,z,indexing='ij'),axis=-1)
    value = field(samples.reshape(-1,3)).reshape(samples.shape[:-1])
    assert all((np.take(value,[0,-1],axis=k)>0).all() for k in range(3))
    offsets = np.indices((2,2,2)).reshape(3,-1).T
    masks = [(value[i:i+len(x)-1,j:j+len(y)-1,k:k+len(z)-1]<0) for i,j,k in offsets]
    mixed = np.logical_or.reduce(masks) & ~np.logical_and.reduce(masks)
    cells = np.argwhere(mixed)
    index = np.full(mixed.shape, -1, dtype=int)
    index[mixed] = np.arange(len(cells))
    points = np.zeros_like(cells, dtype=float)
    count = np.zeros(len(cells))
    faces = []
    for k in range(3):
        step = np.eye(3,dtype=int)[k]
        for d in offsets[offsets[:,k]==0]:
            a = value[tuple((cells+d).T)]
            b = value[tuple((cells+d+step).T)]
            cross = (a<0)!=(b<0)
            points[cross] += d + (a[cross]/(a[cross]-b[cross]))[:,None]*step
            count[cross] += 1
            if not d.any():
                q = cells[cross]
                u,w = np.roll(step,1),np.roll(step,2)
                faces0 = np.column_stack([index[tuple((q-delta).T)] for delta in [0,u,u+w,w]])
                assert (faces0>=0).all()
                flip = a[cross] > 0
                faces0[flip] = faces0[flip,::-1]
                faces.extend([faces0[:,[0,1,2]],faces0[:,[2,3,0]]])
    p = lo+(cells+points/count[:,None])*cell
    return p, np.vstack(faces)
