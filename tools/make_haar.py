"""Builds the temple haar and choker as .glb files (numpy only).

    python tools/make_haar.py

Each piece is written twice: in full for close viewing, and as a much lighter
"-lite" file for the counter.

Both are modelled at real size in metres, lying in the x-y plane with the neck
opening towards +y and the face towards +z. Shapes are worked in millimetres.
"""
import json
import struct
from pathlib import Path

import numpy as np

OUT = Path(__file__).resolve().parent.parent / 'public' / 'models' / 'necklaces'

MATERIALS = {
    'Antique gold': ([1.0, 0.60, 0.17, 1], 0.96, 0.27),
    'Oxidised gold': ([0.30, 0.11, 0.015, 1], 0.95, 0.42),    # the shadowed ground of the relief
    'Ruby': ([0.45, 0.01, 0.06, 1], 0.55, 0.10),
    'Emerald': ([0.01, 0.30, 0.12, 1], 0.55, 0.10),
    'White enamel': ([0.90, 0.88, 0.80, 1], 0.10, 0.20),
}


def unit(v):
    n = np.linalg.norm(v, axis=-1, keepdims=True)
    return v / np.where(n < 1e-12, 1, n)


LITE = False      # set while the light copies are built


class Model:
    def __init__(self):
        self.parts = {name: [] for name in MATERIALS}

    def add(self, mat, points, faces):
        self.parts[mat].append((np.asarray(points, float), np.asarray(faces, int)))

    # -- primitives ---------------------------------------------------------
    def grid(self, mat, pts, wrap=False):
        """A surface from a (rows, cols, 3) array of points."""
        if LITE and pts.shape[0] > 40:
            pts = np.concatenate([pts[:-1:3], pts[-1:]])
        rows, cols, _ = pts.shape
        faces = []
        for i in range(rows - 1):
            for j in range(cols if wrap else cols - 1):
                a, b = i * cols + j, i * cols + (j + 1) % cols
                c, d = a + cols, b + cols
                faces += [(a, b, d), (a, d, c)]
        self.add(mat, pts.reshape(-1, 3), faces)

    def ellipsoid(self, mat, centre, radii, angle=0.0, n=10, m=7):
        if LITE:
            n, m = max(4, n // 2), max(3, m // 2)
        lat = np.linspace(-np.pi / 2, np.pi / 2, m)
        lon = np.linspace(0, 2 * np.pi, n, endpoint=False)
        la, lo = np.meshgrid(lat, lon, indexing='ij')
        p = np.stack([np.cos(la) * np.cos(lo), np.cos(la) * np.sin(lo), np.sin(la)], -1) * radii
        c, s = np.cos(angle), np.sin(angle)
        x, y = p[..., 0].copy(), p[..., 1].copy()
        p[..., 0], p[..., 1] = c * x - s * y, s * x + c * y
        self.grid(mat, p + centre, wrap=True)

    def bead(self, centre, r, mat='Antique gold', fine=False):
        if LITE and fine:
            if r < 0.5:
                return
            # an octahedron is enough for a grain this small
            p = np.asarray(centre) + np.array([(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]) * r
            self.add(mat, p, [(0, 2, 4), (2, 1, 4), (1, 3, 4), (3, 0, 4)])
            return
        n, m = (5, 4) if fine else (10, 7)
        self.ellipsoid(mat, centre, (r, r, r), n=n, m=m)

    def tube(self, mat, path, r, sides=7, closed=False):
        path = np.asarray(path, float)
        if LITE:
            if r < 0.4:                       # hair-fine wire cannot be seen from the counter
                return
            sides = 3
            if len(path) > 6:
                path = path[::3] if closed else np.vstack([path[:-1:3], path[-1:]])
        if closed:
            path = np.vstack([path, path[:1]])
        tangent = unit(np.gradient(path, axis=0))
        side = unit(np.cross(tangent, (0.0, 0.0, 1.0)))
        up = np.cross(side, tangent)
        a = np.linspace(0, 2 * np.pi, sides, endpoint=False)
        ring = (np.cos(a)[None, :, None] * side[:, None, :] + np.sin(a)[None, :, None] * up[:, None, :])
        self.grid(mat, path[:, None, :] + ring * r, wrap=True)

    def circle(self, centre, rx, ry, z=0.0, a0=0.0, a1=2 * np.pi, n=40):
        a = np.linspace(a0, a1, n, endpoint=(a1 - a0) < 2 * np.pi - 1e-6)
        return np.stack([centre[0] + rx * np.cos(a), centre[1] + ry * np.sin(a), np.full(n, centre[2] + z)], -1)

    def ring_of_beads(self, centre, rx, ry, count, r, mat='Antique gold', a0=0.0, a1=2 * np.pi, fine=True):
        for p in self.circle(centre, rx, ry, a0=a0, a1=a1, n=count):
            self.bead(p, r, mat, fine)

    def dome(self, mat, centre, rx, ry, h, n=28, m=7):
        """A low dome facing +z, with a flat back."""
        t = np.linspace(0, 1, m)
        a = np.linspace(0, 2 * np.pi, n, endpoint=False)
        tt, aa = np.meshgrid(t, a, indexing='ij')
        pts = np.stack([rx * np.sin(tt * np.pi / 2) * np.cos(aa), ry * np.sin(tt * np.pi / 2) * np.sin(aa),
                        h * np.cos(tt * np.pi / 2)], -1)
        back = np.stack([rx * np.cos(a), ry * np.sin(a), np.full(n, -0.6)], -1)
        core = np.zeros((1, n, 3))
        core[..., 2] = -0.6
        self.grid(mat, np.concatenate([pts, back[None], core]) + centre, wrap=True)

    def stone(self, centre, rx, ry, mat, bezel=0.45):
        self.dome(mat, centre, rx, ry, min(rx, ry) * 0.6, n=20, m=5)
        self.tube('Antique gold', self.circle(centre, rx + bezel * 0.5, ry + bezel * 0.5, z=0.1), bezel, closed=True)

    # -- output ---------------------------------------------------------------
    def save(self, path):
        every = np.vstack([p for parts in self.parts.values() for p, _ in parts])
        shift = (every.max(0) + every.min(0)) / 2
        shift[2] = 0
        blob, views, accessors, prims, materials = bytearray(), [], [], [], []

        def store(data, kind, ctype, target, bounds=False):
            while len(blob) % 4:
                blob.append(0)
            views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': data.nbytes, 'target': target})
            blob.extend(data.tobytes())
            entry = {'bufferView': len(views) - 1, 'componentType': ctype, 'count': len(data), 'type': kind}
            if bounds:
                entry['min'], entry['max'] = data.min(0).tolist(), data.max(0).tolist()
            accessors.append(entry)
            return len(accessors) - 1

        total = 0
        for name, parts in self.parts.items():
            if not parts:
                continue
            offset, pts, faces = 0, [], []
            for p, f in parts:
                pts.append(p)
                faces.append(f + offset)
                offset += len(p)
            pts = ((np.vstack(pts) - shift) * 0.001).astype(np.float32)
            faces = np.vstack(faces)
            normal = np.zeros((len(pts), 3))
            corner = pts[faces].astype(float)
            face_normal = np.cross(corner[:, 1] - corner[:, 0], corner[:, 2] - corner[:, 0])
            for k in range(3):
                np.add.at(normal, faces[:, k], face_normal)
            normal = unit(normal).astype(np.float32)
            normal[np.linalg.norm(normal, axis=1) < 0.5] = (0, 0, 1)
            total += len(faces)
            colour, metal, rough = MATERIALS[name]
            materials.append({'name': name, 'doubleSided': True, 'pbrMetallicRoughness': {
                'baseColorFactor': colour, 'metallicFactor': metal, 'roughnessFactor': rough}})
            prims.append({'attributes': {'POSITION': store(pts, 'VEC3', 5126, 34962, True),
                                         'NORMAL': store(normal, 'VEC3', 5126, 34962)},
                          'indices': store(faces.astype(np.uint32).reshape(-1), 'SCALAR', 5125, 34963),
                          'material': len(materials) - 1})

        doc = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}],
               'nodes': [{'mesh': 0, 'name': path.stem}], 'meshes': [{'primitives': prims}],
               'materials': materials, 'accessors': accessors, 'bufferViews': views,
               'buffers': [{'byteLength': len(blob)}]}
        head = json.dumps(doc, separators=(',', ':')).encode()
        head += b' ' * (-len(head) % 4)
        blob.extend(b'\0' * (-len(blob) % 4))
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(struct.pack('<III', 0x46546C67, 2, 28 + len(head) + len(blob))
                         + struct.pack('<II', len(head), 0x4E4F534A) + head
                         + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
        span = (every.max(0) - every.min(0))
        print(f'{path.name}: {total} triangles, {path.stat().st_size / 1e6:.1f} MB, '
              f'{span[0]:.0f} x {span[1]:.0f} x {span[2]:.0f} mm')


# -- shared motifs ------------------------------------------------------------
def v(x, y, z=0.0):
    return np.array([x, y, z], float)


def turned(x, y, angle):
    """(x, y) in a frame whose +y axis points along `angle`."""
    a = angle - np.pi / 2
    return np.array([x * np.cos(a) - y * np.sin(a), x * np.sin(a) + y * np.cos(a)])


def place(origin, angle, x, y, z):
    p = turned(x, y, angle)
    return v(origin[0] + p[0], origin[1] + p[1], origin[2] + z)


def flower(m, c, r, petal, core, petals=12):
    """Round brooch: enamel heart with a stone, a collar of coloured petals, gold beading."""
    m.dome('Antique gold', c, r * 0.92, r * 0.92, 1.0)
    for i in range(petals):
        a = i / petals * 2 * np.pi
        p = c + v(np.cos(a) * r * 0.68, np.sin(a) * r * 0.68, 0.9)
        m.ellipsoid(petal, p, (r * 0.22, r * 0.135, r * 0.12), angle=a)
        m.tube('Antique gold', [p + v(*turned(np.cos(t) * r * 0.15, np.sin(t) * r * 0.245, a), 0.1)
                                for t in np.linspace(0, 2 * np.pi, 16, endpoint=False)], 0.28, 5, True)
    m.ring_of_beads(c + v(0, 0, 0.8), r * 0.97, r * 0.97, petals * 2, r * 0.085)
    m.stone(c + v(0, 0, 1.4), r * 0.38, r * 0.38, 'White enamel', bezel=r * 0.07)
    m.stone(c + v(0, 0, 2.6), r * 0.17, r * 0.17, core, bezel=r * 0.045)


def leaf(m, base, angle, length, width):
    """A granulated mango-leaf drop, round at the strap and pointed outwards."""
    t = np.linspace(0, 1, 16)
    half = np.where(t < 0.38, np.sqrt(np.clip(1 - ((t - 0.38) / 0.40) ** 2, 0, 1)),
                    np.clip(1 - (np.clip(t - 0.38, 0, None) / 0.62) ** 1.7, 0, 1)) * width / 2
    s = np.linspace(-1, 1, 13)
    height = 2.4 * np.sin(np.clip(t * 0.86 + 0.07, 0, 1) * np.pi) ** 0.6

    def point(i, sv, lift=0.0):
        return place(base, angle, half[i] * sv, t[i] * length, height[i] * np.sqrt(max(0.0, 1 - sv * sv)) + lift)

    m.grid('Antique gold', np.array([[point(i, sv) for sv in s] for i in range(16)]))
    outline = [point(i, 1, 0.3) for i in range(16)] + [point(i, -1, 0.3) for i in range(14, 0, -1)]
    m.tube('Antique gold', outline, 0.42, 6, True)
    def surface(tv, sv, lift):
        w = np.interp(tv, t, half)
        return place(base, angle, w * sv, tv * length, np.interp(tv, t, height) * np.sqrt(max(0.0, 1 - sv * sv)) + lift)

    for row, tv in enumerate(np.linspace(0.14, 0.86, 13)):
        across = int(np.interp(tv, t, half) * 2 / 1.25)
        for i in range(across):
            sv = -0.82 + 1.64 * (i + 0.5) / across
            if abs(sv) > 0.12:
                m.bead(surface(tv, sv, 0.05), 0.36, fine=True)
        m.bead(surface(tv, 0, 0.2), 0.52, fine=True)
    m.tube('Antique gold', [surface(0.2, sv, 0.4) for sv in np.linspace(-0.9, 0.9, 11)], 0.36, 5)
    for sv in (-0.55, 0.0, 0.55):
        m.bead(surface(0.13, sv, 0.6), 0.6, fine=True)
    m.bead(place(base, angle, 0, length + 0.7, 0.4), 0.95)
    m.bead(place(base, angle, 0, -0.4, 0.8), 1.15)


def plaque(m, c, angle, size):
    """A square filigree tile carrying a four-petalled flower."""
    h = size / 2
    square = [place(c, angle, x, y, 0.3) for x, y in ((-h, -h), (h, -h), (h, h), (-h, h))]
    m.add('Antique gold', square, [(0, 1, 2), (0, 2, 3)])
    edge = [a + (b - a) * u for a, b in zip(square, square[1:] + square[:1]) for u in np.linspace(0, 1, 7)[:-1]]
    for p in edge:
        m.bead(p + v(0, 0, 0.3), 0.55, fine=True)
    for k in range(4):
        a = angle + k * np.pi / 2
        m.ellipsoid('Antique gold', c + v(np.cos(a) * h * 0.46, np.sin(a) * h * 0.46, 0.8),
                    (h * 0.36, h * 0.22, 0.9), angle=a)
        d = a + np.pi / 4
        m.bead(c + v(np.cos(d) * h * 0.72, np.sin(d) * h * 0.72, 0.8), 0.6, fine=True)
    for k in range(4):
        a = angle + k * np.pi / 2
        for t in (-0.45, 0.0, 0.45):
            m.bead(c + v(np.cos(a) * h * 0.82 - np.sin(a) * h * t, np.sin(a) * h * 0.82 + np.cos(a) * h * t, 0.7), 0.34, fine=True)
        m.tube('Antique gold', [c + v(np.cos(a + u) * h * r, np.sin(a + u) * h * r, 1.25)
                                for u, r in ((-0.3, 0.3), (0, 0.72), (0.3, 0.3))], 0.22, 4)
    m.ring_of_beads(c + v(0, 0, 1.3), h * 0.3, h * 0.3, 10, 0.36)
    m.bead(c + v(0, 0, 1.5), h * 0.2)


def petals(m, c, inner, outer, count, z=0.0, a0=0.0, a1=2 * np.pi, mat='Antique gold'):
    """A collar of pointed petals, each outlined and ribbed with wire."""
    half = (a1 - a0) / count / 2
    for k in range(count):
        a = a0 + (2 * k + 1) * half
        w = (inner + outer) / 2 * half * 0.82

        def pt(t, side):
            rad = inner + (outer - inner) * t
            off = side * w * np.sin(np.pi * min(1.0, 0.12 + t * 0.88)) ** 0.8
            return c + v(np.cos(a) * rad - np.sin(a) * off, np.sin(a) * rad + np.cos(a) * off, z)

        outline = [pt(t, 1) for t in np.linspace(0, 1, 8)] + [pt(t, -1) for t in np.linspace(1, 0, 8)[1:]]
        m.tube(mat, outline, 0.27, 5, True)
        m.tube(mat, [pt(t, 0) + v(0, 0, 0.35) for t in (0.15, 0.5, 0.82)], 0.24, 4)


def scatter(m, c, r_from, r_to, step, z, size):
    """Fine granulation on rings, filling the ground between raised work."""
    for k, r in enumerate(np.arange(r_from, r_to, step)):
        count = int(2 * np.pi * r / step)
        for i in range(count):
            a = (i + 0.5 * (k % 2)) / count * 2 * np.pi
            m.bead(c + v(np.cos(a) * r, np.sin(a) * r, z), size, fine=True)


def ghungroo(m, at, out, r):
    """A gold ball hung from a little collar."""
    m.tube('Antique gold', [at, at + v(out[0], out[1]) * r * 1.3], r * 0.22, 6)
    m.bead(at + v(out[0], out[1]) * r * 0.75, r * 0.45, fine=True)
    m.ellipsoid('Antique gold', at + v(out[0], out[1]) * r * 1.9, (r, r, r), n=16, m=10)


# -- the long haar ------------------------------------------------------------
# Centre line of the strap, traced on the photo (enlarged to 1125 px).
TRACE = [(20, 650), (150, 715), (270, 772), (340, 812), (430, 850), (525, 880), (625, 890), (720, 872),
         (800, 835), (850, 790), (873, 718), (878, 640), (864, 560), (828, 490), (765, 428), (692, 372),
         (625, 335), (560, 322), (450, 250), (320, 168)]
SCALE = 0.245       # mm per traced pixel


def from_photo(px, py):
    """Turn the photo so that the haar hangs with its pendant at the bottom."""
    a = np.radians(61)
    x, y = px - 530, py - 620
    return np.array([x * np.cos(a) - y * np.sin(a), -(x * np.sin(a) + y * np.cos(a))]) * SCALE


def spline(points, per=40):
    p = np.vstack([2 * points[0] - points[1], points, 2 * points[-1] - points[-2]])
    out = []
    for i in range(1, len(p) - 2):
        for t in np.linspace(0, 1, per, endpoint=False):
            out.append(0.5 * (2 * p[i] + (p[i + 1] - p[i - 1]) * t
                              + (2 * p[i - 1] - 5 * p[i] + 4 * p[i + 1] - p[i + 2]) * t ** 2
                              + (3 * p[i] - p[i - 1] - 3 * p[i + 1] + p[i + 2]) * t ** 3))
    out.append(p[-2])
    return np.array(out)


def haar():
    m = Model()
    half = np.array([from_photo(*p) for p in TRACE])
    # make the two sides mirror each other
    mirrored = half[::-1] * (-1, 1)
    line = spline((half + mirrored) / 2)
    length = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))])
    total = length[-1]

    def at(s):
        p = np.array([np.interp(s, length, line[:, 0]), np.interp(s, length, line[:, 1])])
        q = np.array([np.interp(s + 0.5, length, line[:, 0]), np.interp(s + 0.5, length, line[:, 1])])
        o = np.array([np.interp(s - 0.5, length, line[:, 0]), np.interp(s - 0.5, length, line[:, 1])])
        d = unit(q - o)
        out = np.array([d[1], -d[0]])                  # to the right of travel
        if out @ (p - np.array([0, p[1] * 0.3 + 25])) < 0:
            out = -out
        return v(*p), d, out

    ys = line[:, 1]
    bottom = length[np.argmin(ys + np.abs(line[:, 0]) * 0.5)]
    brooch = np.hypot(*(from_photo(560, 322) - from_photo(320, 168)))    # length of the upper strap
    start, end = brooch, total - brooch

    # the ridged straps at the two ends
    for s0, s1 in ((3.0, brooch - 8), (total - brooch + 8, total - 3.0)):
        count = int((s1 - s0) / 4.3)
        for i in range(count):
            p, d, out = at(s0 + (i + 0.5) * (s1 - s0) / count)
            a = np.arctan2(out[1], out[0])
            near = (i + 0.5) / count if s0 < total / 2 else 1 - (i + 0.5) / count
            w = 3.6 + 2.3 * near
            m.ellipsoid('Antique gold', p + v(0, 0, 0.8), (w, 1.75, 2.0), angle=a, n=14, m=8)
            for u in (-0.42, 0.42):
                m.tube('Antique gold', [p + v(out[0] * w * u + d[0] * t, out[1] * w * u + d[1] * t,
                                               0.8 + 2.0 * np.sqrt(1 - u * u) * np.sqrt(max(0, 1 - (t / 1.75) ** 2)))
                                        for t in np.linspace(-1.7, 1.7, 7)], 0.3, 5)
            for side in (-1, 1):
                m.bead(p + v(out[0] * side * (w + 1.0), out[1] * side * (w + 1.0), 0.6), 1.35)
    for s in (0.6, total - 0.6):
        p, d, out = at(s)
        m.tube('Antique gold', m.circle(p, 3.4, 3.4), 0.8, closed=True)

    # inner row of square tiles, outer row of leaves
    count = int((end - start - 14) / 10.4)
    for i in range(count):
        s = start + 7 + (i + 0.5) * (end - start - 14) / count
        if abs(s - bottom) < 7:
            continue
        p, d, out = at(s)
        plaque(m, p, np.arctan2(out[1], out[0]), 9.6)
    count = int((end - start - 18) / 11.7)
    for i in range(count):
        s = start + 9 + (i + 0.5) * (end - start - 18) / count
        p, d, out = at(s)
        if abs(s - bottom) < 9:
            continue
        leaf(m, p + v(out[0] * 5.6, out[1] * 5.6, 0), np.arctan2(out[1], out[0]), 18.0, 12.4)
        for side in (-1, 1):                          # rubies tucked between the leaves
            m.bead(p + v(out[0] * 6.2 + d[0] * side * 6.1, out[1] * 6.2 + d[1] * side * 6.1, 0.2), 0.9, 'Ruby')
    for s0, s1 in ((start - 4, end + 4),):
        for off in (-5.6, 5.3):
            pts = [at(s)[0] + v(*(at(s)[2] * off), 0.2) for s in np.linspace(s0, s1, 260)]
            m.tube('Antique gold', pts, 0.75)
            for p in pts[::2]:
                m.bead(p + v(0, 0, 0.55), 0.48, fine=True)

    for s in (start, end):
        p, d, out = at(s)
        flower(m, p + v(0, 0, 1.6), 9.2, 'Ruby', 'Emerald')
    p, d, out = at(bottom)
    joint = p + v(0, -1.0, 2.4)
    flower(m, joint, 11.8, 'Emerald', 'Ruby', 14)

    pendant(m, joint + v(0, -44, -1.5))
    m.tube('Antique gold', m.circle(joint + v(0, -12.6, -0.6), 2.6, 2.6), 0.8, closed=True)
    m.save(OUT / ('temple-haar-lite.glb' if LITE else 'temple-haar.glb'))


def pendant(m, c):
    """The temple pendant: a seated goddess in relief, rubies and a fringe of ghungroo."""
    r = 30.0
    m.dome('Oxidised gold', c, r, r, 2.2, n=64, m=10)
    for rr, thick in ((r, 1.3), (r - 3.0, 0.8), (r - 4.8, 0.45)):
        m.tube('Antique gold', m.circle(c, rr, rr, z=1.3, n=90), thick, closed=True)
    m.ring_of_beads(c + v(0, 0, 2.0), r - 1.6, r - 1.6, 70, 0.75)

    z = 2.6
    gold = 'Antique gold'
    petals(m, c, r - 9.2, r - 5.2, 40, z=1.9)
    scatter(m, c, 2.5, r - 9.6, 2.1, 1.9, 0.42)

    def lump(x, y, rx, ry, rz, angle=0.0):
        m.ellipsoid(gold, c + v(x, y, z), (rx, ry, rz), angle=angle, n=16, m=9)

    def line(points, thick=0.6):
        m.tube(gold, [c + v(x, y, z + 0.6) for x, y in points], thick, 6)

    lump(0, 4.6, 3.0, 3.4, 2.4)                                    # face
    lump(0, 9.0, 3.6, 1.5, 1.8)                                    # crown
    lump(0, 10.8, 2.5, 1.3, 1.6)
    lump(0, 12.4, 1.3, 1.2, 1.3)
    lump(0, -2.0, 3.6, 4.6, 2.3)                                   # body
    lump(0, -8.4, 9.6, 2.9, 2.2)                                   # folded legs
    for s in (-1, 1):
        lump(s * 3.6, 3.8, 1.0, 1.5, 1.2)                          # earrings
        lump(s * 5.0, -1.6, 3.6, 1.3, 1.5, s * -1.05)              # upper arms
        lump(s * 6.0, -5.0, 2.8, 1.1, 1.3, s * 0.35)               # forearms
        lump(s * 8.6, 1.4, 2.0, 2.6, 1.0, s * -0.5)                # lotus in each hand
        for k in range(3):                                         # scrollwork
            cx, cy = s * (13.5 - k * 2.0), -4 + k * 7.0
            spiral = [(cx + s * np.cos(t) * (4.2 - t * 0.52), cy + np.sin(t) * (4.2 - t * 0.52))
                      for t in np.linspace(0, 5.6, 40)]
            line(spiral, 0.75)
            m.bead(c + v(cx, cy, z + 0.6), 1.1)
    for x in (-1.5, 1.5):                                          # eyebrows and mouth
        line([(x - 0.8, 5.9), (x, 6.3), (x + 0.8, 5.9)], 0.22)
    line([(-0.9, 2.8), (0, 2.4), (0.9, 2.8)], 0.25)
    m.bead(c + v(0, 4.1, z + 2.5), 0.55, fine=True)                # nose
    m.bead(c + v(0, 7.3, z + 2.3), 0.5, 'Ruby', fine=True)         # tilak
    for x in np.linspace(-2.8, 2.8, 7):                            # crown beading
        m.bead(c + v(x, 9.2, z + 1.9), 0.5, fine=True)
    for k in range(9):                                             # waist belt and pleats
        m.bead(c + v((k - 4) * 0.85, -5.6, z + 2.4), 0.5, fine=True)
    for k in range(7):
        line([((k - 3) * 0.9, -6.6), ((k - 3) * 2.1, -10.4)], 0.3)
    for k in range(5):                                             # lotus seat
        a = np.radians(-90 + (k - 2) * 27)
        lump(np.cos(a) * 15.0, np.sin(a) * 15.0 + 1.0, 3.3, 1.7, 1.2, a)
    m.ring_of_beads(c + v(0, 4.6, z), 7.2, 8.6, 22, 0.8, a0=np.radians(-15), a1=np.radians(195))
    line([(-2.6, 1.0), (0, -0.6), (2.6, 1.0)], 0.45)               # necklaces
    line([(-3.2, 0.2), (0, -3.4), (3.2, 0.2)], 0.4)
    for x in (-1.2, 1.2):
        m.bead(c + v(x, 5.2, z + 2.2), 0.45, fine=True)
    for a in np.linspace(np.radians(20), np.radians(160), 13):
        m.stone(c + v(np.cos(a) * (r - 6.4), np.sin(a) * (r - 6.4), 2.4), 1.25, 1.25, 'Ruby', bezel=0.35)
    m.stone(c + v(0, r - 6.0, 3.0), 3.6, 3.6, 'White enamel', bezel=0.7)
    m.stone(c + v(0, r - 6.0, 4.4), 1.7, 1.7, 'Emerald', bezel=0.35)

    # ruby band and fringe round the lower half
    a0, a1 = np.radians(188), np.radians(352)
    crossings = np.linspace(a0, a1, 36)
    for i in range(len(crossings) - 1):                           # gold lattice over the ruby rows
        for inner, outer in ((r + 0.6, r + 7.2), (r + 7.2, r + 0.6)):
            m.tube(gold, [c + v(np.cos(a) * rad, np.sin(a) * rad, 0.9)
                          for a, rad in ((crossings[i], inner), (crossings[i + 1], outer))], 0.28, 4)
    m.ring_of_beads(c + v(0, 0, 0.4), r + 1.9, r + 1.9, 30, 1.35, 'Ruby', a0, a1, fine=False)
    m.ring_of_beads(c + v(0, 0, 0.6), r + 4.2, r + 4.2, 52, 0.85, a0=a0, a1=a1)
    m.ring_of_beads(c + v(0, 0, 0.3), r + 6.1, r + 6.1, 34, 1.15, 'Ruby', a0, a1, fine=False)
    m.tube(gold, m.circle(c, r + 7.6, r + 7.6, a0=a0, a1=a1, n=60), 0.6)
    for a in np.linspace(a0, a1, 16):
        ghungroo(m, c + v(np.cos(a) * (r + 7.6), np.sin(a) * (r + 7.6)), (np.cos(a), np.sin(a)), 2.5)


# -- the choker ---------------------------------------------------------------
NECK, SPAN = 50.0, np.radians(112)


def width(phi):
    return 45.0 - 31.0 * (abs(phi) / SPAN) ** 1.5


def band(phi, u, lift=0.0):
    """A point on the crescent: phi from the bottom, u from the neck (0) to the outer edge (1)."""
    r = NECK + u * width(phi)
    z = 2.0 * np.sin(np.clip(u, 0, 1) * np.pi) + lift
    return v(r * np.sin(phi), -r * np.cos(phi), z)


def choker():
    m = Model()
    gold = 'Antique gold'
    phis = np.linspace(-SPAN, SPAN, 150)
    for u0, u1, ground in ((0, 0.13, gold), (0.13, 0.79, 'Oxidised gold'), (0.79, 1.0, gold)):
        m.grid(ground, np.array([[band(p, u) for u in np.linspace(u0, u1, 9)] for p in phis]))
    for u, thick in ((0.0, 1.3), (0.13, 0.6), (0.79, 0.6), (1.0, 1.2)):
        m.tube(gold, [band(p, u, 0.3) for p in phis], thick)

    # the field of fine granules, in offset rows
    for slope in (-1, 1):
        for start in np.linspace(-SPAN * 1.25, SPAN * 1.25, 62):
            run = [band(start + slope * (u - 0.45) * 0.34, u, 0.25)
                   for u in np.linspace(0.14, 0.78, 8) if abs(start + slope * (u - 0.45) * 0.34) <= SPAN * 0.98]
            if len(run) > 1:
                m.tube(gold, run, 0.2, 4)
    for row, u in enumerate(np.linspace(0.19, 0.74, 15)):
        arc = (NECK + u * 36) * 2 * SPAN
        count = int(arc / 2.45)
        for i in range(count):
            p = -SPAN + (i + 0.5 + 0.25 * (-1) ** row) * 2 * SPAN / count
            if abs(p) > SPAN * 0.97 or width(p) * (0.53 / 10) < 0.9 and row % 2:
                continue
            m.bead(band(p, u, 0.5), min(0.82, width(p) * 0.025), fine=True)

    def rosette(c, r):
        m.tube(gold, m.circle(c, r, r, z=0.5, n=18), r * 0.2, 5, True)
        m.ring_of_beads(c + v(0, 0, 0.7), r * 0.52, r * 0.52, 7, r * 0.19)
        m.bead(c + v(0, 0, 1.0), r * 0.3)

    for u, step, share in ((0.075, 5.6, 0.062), (0.895, 7.6, 0.098)):
        p = -SPAN * 0.97
        while p < SPAN * 0.97:
            r = max(1.3, width(p) * share)
            rosette(band(p, u, 0.3), r)
            p += (2 * r + 0.7) / (NECK + u * width(p))

    for p in np.linspace(-SPAN * 0.82, SPAN * 0.82, 17):
        if abs(p) > 0.3:
            m.stone(band(p, 0.79, 1.2), 1.35, 1.35, 'Ruby', bezel=0.45)

    # fringe of gold balls along the outer edge
    p = -SPAN * 0.9
    while p <= SPAN * 0.9:
        r = max(1.4, width(p) * 0.056)
        if abs(p) < 0.4:                              # the medallion has its own fringe here
            p += (2 * r + 0.8) / (NECK + width(p))
            continue
        ghungroo(m, band(p, 1.0, 0.1), (np.sin(p), -np.cos(p)), r)
        m.bead(band(p + (r + 0.3) / (NECK + width(p)), 1.04, 0.2), 0.75, 'Ruby', fine=True)
        p += (2 * r + 0.8) / (NECK + width(p))
    for p in (-SPAN, SPAN):
        m.tube(gold, m.circle(band(p + np.sign(p) * 0.06, 0.5), 3.0, 3.0), 0.85, closed=True)

    # flower sprays along the middle of the band, largest beside the medallion
    for k, offset in enumerate((0.47, 0.66, 0.84, 1.02, 1.2)):
        for side in (-1, 1):
            p = side * offset
            size = min(4.6 - k * 0.55, width(p) * 0.16)
            f = band(p, 0.46, 1.0)
            petals(m, f, size * 0.35, size, 8, z=0.3)
            m.stone(f + v(0, 0, 0.6), size * 0.27, size * 0.27, 'Ruby' if k % 2 == 0 else 'Emerald', bezel=0.4)
            m.ring_of_beads(f + v(0, 0, 0.4), size * 1.14, size * 1.14, 18, 0.45)

    # central medallion
    c = v(0, -(NECK + 30), 2.4)
    r = 22.0
    m.dome('Oxidised gold', c, r, r, 3.0, n=60, m=9)
    for rr, thick in ((r, 1.2), (r - 2.6, 0.6), (11.5, 0.7)):
        m.tube(gold, m.circle(c, rr, rr, z=2.0 if rr < r else 1.2, n=72), thick, closed=True)
    m.ring_of_beads(c + v(0, 0, 2.2), r - 1.4, r - 1.4, 58, 0.72)
    petals(m, c, r - 7.2, r - 3.2, 32, z=2.6)
    scatter(m, c, 8.0, r - 7.4, 1.7, 2.9, 0.4)
    for s in (-1, 1):
        for k, (x, y, size) in enumerate(((13.0, 2.0, 4.8), (9.0, -10.5, 4.2), (10.5, 12.0, 3.6))):
            spiral = [c + v(s * (x + np.cos(t) * (size - t * size / 7.5)), y + np.sin(t) * (size - t * size / 7.5), 3.0)
                      for t in np.linspace(k, k + 5.8, 42)]
            m.tube(gold, spiral, 0.8, 6)
            m.bead(c + v(s * x, y, 3.1), 1.0)
    for i in range(10):
        a = i / 10 * 2 * np.pi
        m.ellipsoid(gold, c + v(np.cos(a) * 8.2, np.sin(a) * 8.2, 3.3), (3.0, 1.7, 1.1), angle=a)
        m.bead(c + v(np.cos(a + 0.31) * 9.4, np.sin(a + 0.31) * 9.4, 3.2), 0.8, fine=True)
    for a in np.linspace(0, 2 * np.pi, 16, endpoint=False):
        m.stone(c + v(np.cos(a) * 7.0, np.sin(a) * 7.0, 3.6), 1.15, 1.15, 'Ruby', bezel=0.3)
    m.stone(c + v(0, 0, 4.0), 5.0, 5.4, 'White enamel', bezel=0.9)
    m.stone(c + v(0, 0, 6.2), 2.4, 2.7, 'Emerald', bezel=0.4)
    upper = v(0, -(NECK + 6.5), 4.2)
    m.stone(upper, 3.4, 3.4, 'White enamel', bezel=0.7)
    m.stone(upper + v(0, 0, 1.6), 1.6, 1.6, 'Emerald', bezel=0.3)
    a0, a1 = np.radians(150), np.radians(390)
    m.ring_of_beads(c + v(0, 0, 0.6), r + 1.9, r + 1.9, 27, 1.3, 'Ruby', a0, a1, fine=False)
    m.ring_of_beads(c + v(0, 0, 0.6), r + 3.9, r + 3.9, 44, 0.75, a0=a0, a1=a1)
    m.tube(gold, m.circle(c, r + 5.0, r + 5.0, a0=a0, a1=a1, n=50), 0.55)
    for a in np.linspace(np.radians(195), np.radians(345), 13):
        ghungroo(m, c + v(np.cos(a) * (r + 5.0), np.sin(a) * (r + 5.0)), (np.cos(a), np.sin(a)), 2.3)
    m.save(OUT / ('temple-choker-lite.glb' if LITE else 'temple-choker.glb'))


if __name__ == '__main__':
    for LITE in (False, True):
        haar()
        choker()
