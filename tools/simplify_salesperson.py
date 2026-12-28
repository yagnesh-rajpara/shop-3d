"""Reduce the salesperson mesh before rigging:  python tools/simplify_salesperson.py original.glb out.glb

Quadric error edge collapse (needs numpy). A vertex is only ever merged into a neighbour
(half-edge collapse), so positions, UVs and normals of the survivors stay exactly as they
were. Vertices on UV seams are never removed, which keeps the texture intact. The face and
hands are weighted to keep far more detail than the clothes.
"""
import heapq
import json
import struct
import sys

import numpy as np

TARGET_TRIANGLES = 170_000


def read(path):
    raw = open(path, 'rb').read()
    n = struct.unpack_from('<I', raw, 12)[0]
    gltf = json.loads(raw[20:20 + n])
    data = raw[28 + n:]

    def accessor(i):
        a = gltf['accessors'][i]
        v = gltf['bufferViews'][a['bufferView']]
        kind = {5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']]
        size = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
        return np.frombuffer(data, kind, a['count'] * size,
                             v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(a['count'], size)

    return gltf, data, accessor


def simplify(P, I, target):
    # weld by position so the surface is one connected mesh
    _, first, weld = np.unique(P, axis=0, return_index=True, return_inverse=True)
    pos = P[first].astype(float)
    n = len(pos)
    tris = weld[I]
    wedges = np.bincount(weld, minlength=n)

    # plane quadrics, area weighted
    a, b, c = pos[tris[:, 0]], pos[tris[:, 1]], pos[tris[:, 2]]
    normal = np.cross(b - a, c - a)
    area = np.linalg.norm(normal, axis=1)
    unit = normal / np.maximum(area, 1e-20)[:, None]
    plane = np.c_[unit, -(unit * a).sum(1)]
    pairs = [(0, 0), (0, 1), (0, 2), (0, 3), (1, 1), (1, 2), (1, 3), (2, 2), (2, 3), (3, 3)]
    Kt = np.stack([plane[:, i] * plane[:, j] for i, j in pairs], 1) * area[:, None]
    Q = np.zeros((n, 10))
    for k in range(3):
        np.add.at(Q, tris[:, k], Kt)

    # borders and seams are locked; faces and hands cost more to lose
    edge = np.sort(np.concatenate([tris[:, [0, 1]], tris[:, [1, 2]], tris[:, [2, 0]]]), axis=1)
    uniq, count = np.unique(edge, axis=0, return_counts=True)
    locked = wedges > 1
    locked[uniq[count != 2].ravel()] = True
    x, y, z = pos[:, 0], pos[:, 1], pos[:, 2]
    weight = np.ones(n)
    weight[(np.abs(x) > 0.52) & (y < 0.12)] = 5        # hands
    weight[y > 0.68] = 4                               # head
    weight[(y > 0.69) & (y < 0.87) & (z > 0.03)] = 14  # face

    Q = Q.tolist()
    P3 = pos.tolist()
    weight = weight.tolist()
    locked = locked.tolist()
    faces = tris.tolist()
    corner = I.tolist()
    around = [set() for _ in range(n)]
    for f, t in enumerate(faces):
        for v in t:
            around[v].add(f)

    def cost(u, v):
        x, y, z = P3[v]
        q0, q1, q2, q3, q4, q5, q6, q7, q8, q9 = [i + j for i, j in zip(Q[u], Q[v])]
        e = (q0 * x * x + 2 * q1 * x * y + 2 * q2 * x * z + 2 * q3 * x + q4 * y * y
             + 2 * q5 * y * z + 2 * q6 * y + q7 * z * z + 2 * q8 * z + q9)
        ux, uy, uz = P3[u]
        length = (ux - x) ** 2 + (uy - y) ** 2 + (uz - z) ** 2
        return (max(e, 0.0) + length * length * 0.02) * weight[u]

    def neighbours(u):
        out = set()
        for f in around[u]:
            out.update(faces[f])
        out.discard(u)
        return out

    version = [0] * n
    heap = []

    def push(u):
        if locked[u] or not around[u]:
            return
        best = min(((cost(u, v), v) for v in neighbours(u)), default=None)
        if best:
            heapq.heappush(heap, (best[0], u, best[1], version[u]))

    for u in range(n):
        push(u)

    alive = len(faces)
    dead = bytearray(len(faces))
    while heap and alive > target:
        _, u, v, stamp = heapq.heappop(heap)
        if stamp != version[u] or not around[u] or not around[v]:
            continue
        shared = [f for f in around[u] if v in faces[f]]
        if len(shared) != 2:
            continue
        third = {w for f in shared for w in faces[f] if w != u and w != v}
        if neighbours(u) & neighbours(v) != third:
            continue
        # the corner of v that the removed triangles used (u has only one chart)
        wedge = {corner[f][faces[f].index(v)] for f in shared}
        if len(wedge) != 1:
            continue
        wedge = wedge.pop()
        flipped = False
        vx, vy, vz = P3[v]
        for f in around[u]:
            if f in shared:
                continue
            t = faces[f]
            k = t.index(u)
            bx, by, bz = P3[t[(k + 1) % 3]]
            cx, cy, cz = P3[t[(k + 2) % 3]]
            ux, uy, uz = P3[u]
            e1 = (bx - ux, by - uy, bz - uz)
            e2 = (cx - ux, cy - uy, cz - uz)
            f1 = (bx - vx, by - vy, bz - vz)
            f2 = (cx - vx, cy - vy, cz - vz)
            o = (e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0])
            m = (f1[1] * f2[2] - f1[2] * f2[1], f1[2] * f2[0] - f1[0] * f2[2], f1[0] * f2[1] - f1[1] * f2[0])
            dot = o[0] * m[0] + o[1] * m[1] + o[2] * m[2]
            if dot <= 0.2 * ((o[0] ** 2 + o[1] ** 2 + o[2] ** 2) * (m[0] ** 2 + m[1] ** 2 + m[2] ** 2)) ** 0.5:
                flipped = True
                break
        if flipped:
            continue

        touched = neighbours(u) | neighbours(v)
        for f in shared:
            dead[f] = 1
            alive -= 1
            for w in faces[f]:
                around[w].discard(f)
        for f in around[u]:
            k = faces[f].index(u)
            faces[f][k] = v
            corner[f][k] = wedge
            around[v].add(f)
        around[u] = set()
        Q[v] = [i + j for i, j in zip(Q[u], Q[v])]
        touched.discard(u)
        for w in touched:
            version[w] += 1
            push(w)

    keep = np.array([not d for d in dead])
    return np.array(corner, dtype=np.int64)[keep]


def write(path, gltf, data, P, UV, N, I):
    used = np.unique(I)
    remap = np.full(len(P), -1)
    remap[used] = np.arange(len(used))
    image_view = gltf['bufferViews'][gltf['images'][0]['bufferView']]
    image = data[image_view.get('byteOffset', 0):][:image_view['byteLength']]
    buf, views, accessors = bytearray(), [], []

    def view(blob, target=None):
        buf.extend(b'\0' * (-len(buf) % 4))
        v = {'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(blob)}
        if target:
            v['target'] = target
        buf.extend(blob)
        views.append(v)
        return len(views) - 1

    def accessor(array, ctype, kind, target, **extra):
        accessors.append({'bufferView': view(array.tobytes(), target), 'componentType': ctype,
                          'count': len(array), 'type': kind, **extra})
        return len(accessors) - 1

    pos = P[used].astype('<f4')
    prim = gltf['meshes'][0]['primitives'][0]
    prim['attributes'] = {
        'POSITION': accessor(pos, 5126, 'VEC3', 34962, min=pos.min(0).tolist(), max=pos.max(0).tolist()),
        'TEXCOORD_0': accessor(UV[used].astype('<f4'), 5126, 'VEC2', 34962),
        'NORMAL': accessor(N[used].astype('<f4'), 5126, 'VEC3', 34962),
    }
    prim['indices'] = accessor(remap[I].astype('<u4').ravel(), 5125, 'SCALAR', 34963)
    gltf['images'][0]['bufferView'] = view(image)
    buf.extend(b'\0' * (-len(buf) % 4))
    gltf.update(bufferViews=views, accessors=accessors, buffers=[{'byteLength': len(buf)}])
    text = json.dumps(gltf, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    with open(path, 'wb') as out:
        out.write(struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(buf))
                  + struct.pack('<I4s', len(text), b'JSON') + text
                  + struct.pack('<I4s', len(buf), b'BIN\0') + bytes(buf))
    return len(used)


def main():
    source, out = sys.argv[1], sys.argv[2]
    gltf, data, accessor = read(source)
    prim = gltf['meshes'][0]['primitives'][0]
    P = accessor(prim['attributes']['POSITION'])
    UV = accessor(prim['attributes']['TEXCOORD_0'])
    N = accessor(prim['attributes']['NORMAL'])
    I = accessor(prim['indices']).reshape(-1, 3).astype(np.int64)
    J = simplify(P, I, TARGET_TRIANGLES)
    vertices = write(out, gltf, data, P, UV, N, J)
    print(f'{len(I)} -> {len(J)} triangles, {len(P)} -> {vertices} vertices')


if __name__ == '__main__':
    main()
