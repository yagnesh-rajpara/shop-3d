"""Add a skeleton, skin weights and animation clips to public/models/salesperson.glb.

The source mesh is a static A-pose character (faces +Z, its left side is +X).
Run once on the unrigged file:  python tools/rig_salesperson.py   (needs numpy)

Bones use Mixamo names and have no rest rotation, so local axes equal world axes.
Each hand has five three-jointed fingers. The face has morph targets (blink, mouthOpen,
smile, browUp), stored sparsely. Geometry and texture are left untouched.

The unrigged original is in git:  git show HEAD:public/models/salesperson.glb > original.glb
"""
import json
import struct
import sys
from pathlib import Path

import numpy as np

PATH = Path(__file__).resolve().parent.parent / 'public' / 'models' / 'salesperson.glb'

# name: (parent, joint position in model units; the mesh spans y = -0.95 .. 0.95)
SKELETON = [
    ('Hips', None, (0.0, -0.01, 0.0)),
    ('Spine', 'Hips', (0.0, 0.11, 0.0)),
    ('Spine1', 'Spine', (0.0, 0.25, 0.0)),
    ('Spine2', 'Spine1', (0.0, 0.39, -0.01)),
    ('Neck', 'Spine2', (0.0, 0.64, -0.02)),
    ('Head', 'Neck', (0.0, 0.72, -0.01)),
]
for side, s in (('Left', 1), ('Right', -1)):
    SKELETON += [
        (side + 'Shoulder', 'Spine2', (s * 0.07, 0.56, -0.02)),
        (side + 'Arm', side + 'Shoulder', (s * 0.23, 0.55, -0.03)),
        (side + 'ForeArm', side + 'Arm', (s * 0.40, 0.32, -0.03)),
        (side + 'Hand', side + 'ForeArm', (s * 0.578, 0.075, 0.035)),
        (side + 'UpLeg', 'Hips', (s * 0.10, -0.05, 0.0)),
        (side + 'Leg', side + 'UpLeg', (s * 0.13, -0.47, 0.0)),
        (side + 'Foot', side + 'Leg', (s * 0.16, -0.85, -0.03)),
        (side + 'ToeBase', side + 'Foot', (s * 0.17, -0.92, 0.09)),
    ]

# Finger joints measured on the mesh (left side; x is mirrored for the right): three joints and the tip.
FINGERS = {
    'Thumb': ((0.583, 0.055, 0.068), (0.586, 0.034, 0.098), (0.589, 0.015, 0.111), (0.593, -0.008, 0.118)),
    'Index': ((0.628, 0.028, 0.077), (0.648, -0.010, 0.085), (0.659, -0.037, 0.090), (0.669, -0.066, 0.094)),
    'Middle': ((0.632, 0.024, 0.055), (0.652, -0.018, 0.061), (0.662, -0.047, 0.065), (0.671, -0.080, 0.068)),
    'Ring': ((0.632, 0.022, 0.034), (0.651, -0.017, 0.038), (0.661, -0.045, 0.040), (0.669, -0.075, 0.041)),
    'Pinky': ((0.625, 0.022, 0.014), (0.642, -0.007, 0.012), (0.649, -0.030, 0.011), (0.654, -0.058, 0.010)),
}
for side, s in (('Left', 1), ('Right', -1)):
    for finger, pts in FINGERS.items():
        parent = side + 'Hand'
        for k in range(3):
            name = f'{side}Hand{finger}{k + 1}'
            SKELETON.append((name, parent, (s * pts[k][0], pts[k][1], pts[k][2])))
            parent = name

NAMES = [b[0] for b in SKELETON]
INDEX = {n: i for i, n in enumerate(NAMES)}
JOINT = {n: np.array(p) for n, _, p in SKELETON}


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def skin_weights(P):
    """Weights from body regions. A pure function of position, so UV seams cannot split."""
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    W = np.zeros((len(P), len(NAMES)))

    # Torso and head: blend up the spine by height.
    remaining = np.ones(len(P))
    for name, lo, hi in (('Head', 0.68, 0.74), ('Neck', 0.63, 0.68), ('Spine2', 0.33, 0.45),
                         ('Spine1', 0.19, 0.31), ('Spine', 0.05, 0.17)):
        w = remaining * smooth(lo, hi, y)
        W[:, INDEX[name]] = w
        remaining = remaining - w
    W[:, INDEX['Hips']] = remaining

    for side, s in (('Left', 1), ('Right', -1)):
        on_side = x * s > 0
        ax = np.abs(x)

        # Upper chest near the shoulder follows the clavicle a little.
        clav = 0.6 * smooth(0.08, 0.20, ax) * smooth(0.40, 0.52, y) * (1 - smooth(0.66, 0.70, y)) * on_side
        moved = W * clav[:, None]
        W -= moved
        W[:, INDEX[side + 'Shoulder']] += moved.sum(1)

        # Legs: below the jacket hem. The centre line is shared above the crotch.
        leg = 1 - smooth(-0.17, -0.03, y)
        split = smooth(-0.025, 0.025, x * s)
        split = np.where(y < -0.2, on_side.astype(float), split)
        leg = leg * split
        knee = 1 - smooth(-0.52, -0.42, y)
        ankle = 1 - smooth(-0.875, -0.835, y)
        toe = ankle * smooth(0.06, 0.11, z)
        parts = {
            'UpLeg': leg * (1 - knee),
            'Leg': leg * (knee - ankle),
            'Foot': leg * (ankle - toe),
            'ToeBase': leg * toe,
        }
        W *= (1 - leg)[:, None]
        for part, w in parts.items():
            W[:, INDEX[side + part]] += w

        # Arms: everything outside the torso outline.
        edge = np.interp(y, [-0.20, 0.25, 0.40, 0.56, 0.70], [0.29, 0.27, 0.21, 0.215, 0.26])
        soft = np.interp(y, [0.38, 0.55], [0.012, 0.07])  # crisp below the armpit, soft at the shoulder
        arm = smooth(edge - soft, edge + soft, ax) * on_side * smooth(-0.22, -0.18, y) * (1 - smooth(0.66, 0.72, y))

        shoulder, elbow, wrist = JOINT[side + 'Arm'], JOINT[side + 'ForeArm'], JOINT[side + 'Hand']

        def past(joint, direction, half):
            d = direction / np.linalg.norm(direction)
            return smooth(-half, half, (P - joint) @ d)

        fore = past(elbow, wrist - shoulder, 0.05)
        hand = past(wrist, wrist - elbow, 0.022)
        W *= (1 - arm)[:, None]
        W[:, INDEX[side + 'Arm']] += arm * (1 - fore)
        W[:, INDEX[side + 'ForeArm']] += arm * (fore - hand)
        W[:, INDEX[side + 'Hand']] += arm * hand
        finger_weights(P, W, side, s)

    joints = np.argsort(-W, axis=1)[:, :4]
    top = np.take_along_axis(W, joints, 1)
    top /= top.sum(1, keepdims=True)
    q = np.floor(top * 255 + 0.5).astype(int)
    q[:, 0] += 255 - q.sum(1)  # normalized bytes must add up to exactly 1
    joints[q == 0] = 0
    return joints.astype(np.uint8), q.astype(np.uint8)


def finger_weights(P, W, side, s):
    """Move hand weight onto the nearest finger chain, blending across each joint."""
    ids = np.nonzero((P[:, 0] * s > 0.54) & (P[:, 1] < 0.075) & (P[:, 1] > -0.12))[0]
    Q = P[ids]
    best = np.full(len(Q), 9.0)
    along = np.zeros(len(Q))
    which = np.full(len(Q), -1)
    lengths = []
    for f, pts in enumerate(FINGERS.values()):
        pts = np.array(pts) * (s, 1, 1)
        done = 0.0
        cum = [0.0]
        for k in range(3):
            a, b = pts[k], pts[k + 1]
            d = b - a
            L = np.linalg.norm(d)
            raw = (Q - a) @ d / (L * L)
            t = np.clip(raw, 0, 1)
            dist = np.linalg.norm(Q - (a + t[:, None] * d), axis=1)
            # past the ends of the chain keep measuring along it
            u = done + L * np.where(k == 0, np.minimum(raw, 1), np.where(k == 2, np.maximum(raw, 0), t))
            closer = dist < best
            best[closer], along[closer], which[closer] = dist[closer], u[closer], f
            done += L
            cum.append(done)
        lengths.append(cum)
    for f, finger in enumerate(FINGERS):
        mine = (which == f) & (best < 0.03)
        v, u = ids[mine], along[mine]
        _, pip, dip, _ = lengths[f]
        onto = smooth(-0.012, 0.01, u) * (1 - smooth(0.021, 0.03, best[mine]))
        hand = W[v, INDEX[side + 'Hand']]
        share = hand * onto
        second, third = smooth(pip - 0.007, pip + 0.007, u), smooth(dip - 0.006, dip + 0.006, u)
        W[v, INDEX[side + 'Hand']] = hand - share
        W[v, INDEX[f'{side}Hand{finger}1']] += share * (1 - second)
        W[v, INDEX[f'{side}Hand{finger}2']] += share * (second - third)
        W[v, INDEX[f'{side}Hand{finger}3']] += share * third


def face_morphs(P):
    """Vertex offsets for the expressions. Landmarks measured on the mesh: eyes at
    (+-0.037, 0.824), brows at y 0.84, lip line at y 0.751, face looks towards +z."""
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    front = smooth(0.02, 0.045, z) * (y > 0.66)
    morphs = {}

    # blink: the upper lid comes down over the eye, squashing it into the lash line
    d = np.zeros_like(P)
    for cx in (-0.037, 0.037):
        dx = (x - cx) / 0.019
        inside = np.clip(1 - dx ** 4, 0, 1)
        top, bot, shut = 0.824 + 0.0072 * inside, 0.824 - 0.0060 * inside, 0.824 - 0.0030 * inside
        hi, lo = 0.824 + 0.0165, 0.824 - 0.0130
        new = y.copy()
        eye = (y >= bot) & (y <= top)
        new[eye] = shut[eye] + (y[eye] - shut[eye]) * 0.02
        upper = (y > top) & (y < hi)
        t = (y[upper] - top[upper]) / (hi - top[upper])
        edge = shut[upper] + (top[upper] - shut[upper]) * 0.02
        new[upper] = edge + (hi - edge) * t
        lower = (y < bot) & (y > lo)
        t = (y[lower] - lo) / (bot[lower] - lo)
        edge = shut[lower] + (bot[lower] - shut[lower]) * 0.02
        new[lower] = lo + (edge - lo) * t
        near = (np.abs(dx) < 1) & (z > 0.035)
        d[near, 1] = (new - y)[near]
        d[near, 2] = 0.0012 * np.clip(1 - ((y[near] - 0.825) / 0.01) ** 2, 0, 1) * inside[near]
    morphs['blink'] = d

    # mouth open: lower lip, beard and chin drop; the upper lip lifts a touch
    d = np.zeros_like(P)
    width = np.clip(1 - (x / 0.047) ** 2, 0, 1)
    lower = (1 - smooth(0.7495, 0.753, y)) * smooth(0.672, 0.705, y)
    d[:, 1] = -0.007 * lower * width ** 0.7 * front
    upper = smooth(0.7495, 0.753, y) * (1 - smooth(0.757, 0.768, y))
    d[:, 1] += 0.0016 * upper * width * front
    d[:, 2] = -0.0018 * lower * width * front
    morphs['mouthOpen'] = d

    # smile: corners of the mouth go up and out, cheeks lift
    d = np.zeros_like(P)
    for side in (-1, 1):
        w = np.exp(-(((x - side * 0.03) / 0.017) ** 2 + ((y - 0.751) / 0.013) ** 2)) * front
        d[:, 0] += side * 0.0036 * w
        d[:, 1] += 0.0052 * w
        d[:, 2] -= 0.0014 * w
        cheek = np.exp(-(((x - side * 0.047) / 0.018) ** 2 + ((y - 0.792) / 0.016) ** 2)) * front
        d[:, 1] += 0.0022 * cheek
        d[:, 2] += 0.0012 * cheek
    morphs['smile'] = d

    # brows up
    d = np.zeros_like(P)
    w = np.exp(-(((y - 0.842) / 0.0085) ** 2)) * np.clip(1 - ((np.abs(x) - 0.038) / 0.036) ** 2, 0, 1) * front
    d[:, 1] = 0.0055 * w * smooth(0.829, 0.836, y)
    morphs['browUp'] = d
    return morphs


def quat(rx=0.0, ry=0.0, rz=0.0):
    """Euler XYZ, the same order three.js uses."""
    c1, c2, c3 = np.cos(rx / 2), np.cos(ry / 2), np.cos(rz / 2)
    s1, s2, s3 = np.sin(rx / 2), np.sin(ry / 2), np.sin(rz / 2)
    return (s1 * c2 * c3 + c1 * s2 * s3, c1 * s2 * c3 - s1 * c2 * s3,
            c1 * c2 * s3 + s1 * s2 * c3, c1 * c2 * c3 - s1 * s2 * s3)


RELAX = 0.54  # brings the A-pose arms down to the sides


def base_pose():
    pose = {n: [0.0, 0.0, 0.0] for n in NAMES if n not in ('Neck', 'Head')}  # head is driven by code
    pose['LeftArm'] = [0.02, 0, -RELAX]
    pose['RightArm'] = [0.02, 0, RELAX]
    pose['LeftForeArm'] = [-0.18, 0, 0]
    pose['RightForeArm'] = [-0.18, 0, 0]
    fingers(pose, 'Left', 0.2)
    fingers(pose, 'Right', 0.2)
    return pose


ORDER = ('Index', 'Middle', 'Ring', 'Pinky')


def fingers(pose, side, curl, spread=0.0, wave=0.0, phase=0.0):
    """curl bends towards the palm, spread fans the fingers, wave ripples them."""
    s = 1 if side == 'Left' else -1
    for i, name in enumerate(ORDER):
        c = curl * (0.75 + 0.17 * i) + wave * np.sin(phase - i * 0.8)
        fan = spread * (i - 1.3) * 0.6
        for k, part in enumerate((0.8, 1.15, 0.85)):
            pose[f'{side}Hand{name}{k + 1}'] = [fan if k == 0 else 0, 0, -s * c * part]
    t = curl * 0.6 + wave * 0.6 * np.sin(phase + 0.9)
    for k, part in enumerate((0.5, 0.7, 0.7)):
        pose[f'{side}HandThumb{k + 1}'] = [t * part * 0.7, 0, -s * t * part * 0.5]


def idle(u):
    p, a = base_pose(), 2 * np.pi * u
    sway, breath = np.sin(a), (np.sin(2 * a) + 1) / 2
    p['Hips'] = [0, 0.02 * sway, 0.012 * sway]
    p['Spine1'] = [0, -0.015 * sway, 0]
    p['Spine2'] = [-0.012 * breath, 0, -0.012 * sway]
    p['LeftShoulder'] = [0, 0, 0.03 * breath]
    p['RightShoulder'] = [0, 0, -0.03 * breath]
    fingers(p, 'Left', 0.2, wave=0.05, phase=2 * a)
    fingers(p, 'Right', 0.22, wave=0.05, phase=a + 2)
    p['LeftHand'] = [0.05 * np.sin(a + 1), 0, 0.03 * sway]
    p['RightHand'] = [0.05 * np.sin(a), 0, -0.03 * sway]
    return p, (0, 0, 0)


def walk(u):
    p, a = base_pose(), 2 * np.pi * u
    s, c = np.sin(a), np.cos(a)
    p['Hips'] = [0, s * 0.065, c * 0.025]
    p['Spine'] = [0.03, 0, 0]
    p['Spine1'] = [0, -s * 0.04, 0]
    p['Spine2'] = [0, -s * 0.05, 0]
    for side, k in (('Left', 1), ('Right', -1)):
        p[side + 'UpLeg'] = [k * s * 0.40, 0, 0]
        p[side + 'Leg'] = [max(0.0, -k * c * 0.52 + 0.12), 0, 0]
        p[side + 'Foot'] = [k * c * 0.20, 0, 0]
        p[side + 'ToeBase'] = [max(0.0, -k * c * 0.28), 0, 0]
        p[side + 'Arm'] = [-k * s * 0.32, 0, -k * RELAX]
        p[side + 'ForeArm'] = [-0.22 - max(0.0, k * s * 0.20), 0, 0]
        p[side + 'Hand'] = [-0.12 * k * c, 0, 0]
        fingers(p, side, 0.34 + 0.06 * k * s)
    return p, (0, abs(s) * 0.016 - 0.01, 0)


def qmul(a, b):
    ax, ay, az, aw = a
    bx, by, bz, bw = b
    return (aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx,
            aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz)


def twist(bone, child, angle):
    """Rotation about a limb's own axis."""
    d = JOINT[child] - JOINT[bone]
    d = d / np.linalg.norm(d) * np.sin(angle / 2)
    return (d[0], d[1], d[2], np.cos(angle / 2))


def wave(u):
    # The elbow stays low and only the forearm goes up: lifting the whole arm drags the
    # jacket out from the ribs like a wing.
    p, w = base_pose(), np.sin(2 * np.pi * u)
    p['RightShoulder'] = [0, 0, -0.03]
    p['RightArm'] = [-0.42, 0, -0.02]
    roll = twist('RightForeArm', 'RightHand', 0.8)          # turns the palm to the front,
    p['RightForeArm'] = qmul(quat(-0.2, 0, -2.05 + w * 0.2), roll)
    p['RightHand'] = qmul(twist('RightForeArm', 'RightHand', 0.75), quat(0, 0, w * 0.2))   # shared with the wrist
    fingers(p, 'Right', -0.05, spread=0.06, wave=0.07, phase=2 * np.pi * u)
    fingers(p, 'Left', 0.26)
    return p, (0, 0, 0)


def present(u):
    p, w = base_pose(), np.sin(2 * np.pi * u)
    p['RightShoulder'] = [0, 0, -0.05]
    p['RightArm'] = [-0.68 + w * 0.02, 0, 0.28]
    p['RightForeArm'] = [-0.42 - w * 0.03, -0.45, 0]
    p['RightHand'] = [-0.12, -0.55, -0.1 + w * 0.04]      # turn the palm up: "please, have a look"
    fingers(p, 'Right', 0.03, spread=0.08, wave=0.03, phase=2 * np.pi * u)
    fingers(p, 'Left', 0.24)
    p['LeftArm'] = [-0.04, 0, -RELAX]
    p['LeftForeArm'] = [-0.22, 0, 0]
    return p, (0, 0, 0)


def talk(u):
    p, w = base_pose(), np.sin(2 * np.pi * u)
    p['RightArm'] = [-0.42 + w * 0.08, 0, RELAX - 0.12]
    p['RightForeArm'] = [-0.58 - w * 0.12, 0, -0.10]
    p['LeftArm'] = [-0.25 - w * 0.05, 0, -RELAX + 0.08]
    p['LeftForeArm'] = [-0.42 + w * 0.08, 0.25, 0.08]
    p['RightForeArm'] = [-0.58 - w * 0.12, -0.3, -0.10]
    c = np.cos(2 * np.pi * u)
    p['RightHand'] = [-0.1 + 0.16 * c, -0.35, 0]
    p['LeftHand'] = [-0.08 - 0.1 * c, 0.25, 0]
    fingers(p, 'Right', 0.16 + 0.12 * w, spread=0.05, wave=0.08, phase=2 * np.pi * u)
    fingers(p, 'Left', 0.2 - 0.1 * w, spread=0.04, wave=0.06, phase=2 * np.pi * u + 2)
    return p, (0, 0, 0)


CLIPS = (('Idle', idle, 4.0), ('Walk', walk, 0.72), ('Wave', wave, 0.87),
         ('Present', present, 2.4), ('Talk', talk, 1.4))


def main():
    raw = PATH.read_bytes()
    n = struct.unpack_from('<I', raw, 12)[0]
    gltf = json.loads(raw[20:20 + n])
    buf = bytearray(raw[20 + n + 8:][:gltf['buffers'][0]['byteLength']])
    if gltf.get('skins'):
        sys.exit('already rigged; restore the original with: git checkout -- public/models/salesperson.glb')

    def add(array, kind, ctype, target=None, **extra):
        buf.extend(b'\0' * (-len(buf) % 4))
        view = {'buffer': 0, 'byteOffset': len(buf), 'byteLength': array.nbytes}
        if target:
            view['target'] = target
        buf.extend(array.tobytes())
        gltf['bufferViews'].append(view)
        gltf['accessors'].append({'bufferView': len(gltf['bufferViews']) - 1, 'componentType': ctype,
                                  'count': len(array), 'type': kind, **extra})
        return len(gltf['accessors']) - 1

    prim = gltf['meshes'][0]['primitives'][0]
    acc = gltf['accessors'][prim['attributes']['POSITION']]
    view = gltf['bufferViews'][acc['bufferView']]
    P = np.frombuffer(bytes(buf), '<f4', acc['count'] * 3,
                      view.get('byteOffset', 0) + acc.get('byteOffset', 0)).reshape(-1, 3).astype(float)

    joints, weights = skin_weights(P)
    prim['attributes']['JOINTS_0'] = add(joints, 'VEC4', 5121, 34962)
    prim['attributes']['WEIGHTS_0'] = add(weights, 'VEC4', 5121, 34962, normalized=True)

    # Expressions, stored sparsely: only the face vertices that move are written.
    def add_view(array):
        buf.extend(b'\0' * (-len(buf) % 4))
        gltf['bufferViews'].append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': array.nbytes})
        buf.extend(array.tobytes())
        return len(gltf['bufferViews']) - 1

    morphs = face_morphs(P)
    prim['targets'] = []
    for name, delta in morphs.items():
        moved = np.nonzero(np.abs(delta).max(1) > 2e-5)[0].astype('<u4')
        values = delta[moved].astype('<f4')
        gltf['accessors'].append({
            'componentType': 5126, 'count': len(P), 'type': 'VEC3',
            'min': np.minimum(values.min(0), 0).tolist(), 'max': np.maximum(values.max(0), 0).tolist(),
            'sparse': {'count': len(moved), 'indices': {'bufferView': add_view(moved), 'componentType': 5125},
                       'values': {'bufferView': add_view(values)}},
        })
        prim['targets'].append({'POSITION': len(gltf['accessors']) - 1})
    gltf['meshes'][0]['weights'] = [0.0] * len(morphs)
    gltf['meshes'][0]['extras'] = {'targetNames': list(morphs)}

    # Nodes: 0 is the existing mesh, bones follow.
    first = len(gltf['nodes'])
    for name, parent, pos in SKELETON:
        local = np.array(pos) - (JOINT[parent] if parent else 0)
        gltf['nodes'].append({'name': name, 'translation': [round(float(v), 5) for v in local]})
        if parent:
            gltf['nodes'][first + INDEX[parent]].setdefault('children', []).append(first + INDEX[name])
    mesh_node = gltf['nodes'][0]
    mesh_node.pop('matrix', None)  # identity in the source file
    mesh_node.update(name='Body', skin=0)
    gltf['scenes'][0]['nodes'] = [0, first]

    inverse = np.tile(np.eye(4, dtype='<f4'), (len(NAMES), 1, 1))
    for i, name in enumerate(NAMES):
        inverse[i, 3, :3] = -JOINT[name]  # column-major: translation sits in the last row here
    gltf['skins'] = [{'joints': list(range(first, first + len(NAMES))), 'skeleton': first,
                      'inverseBindMatrices': add(inverse.reshape(len(NAMES), 16), 'MAT4', 5126)}]

    gltf['animations'] = []
    for clip, fn, duration in CLIPS:
        frames = int(round(duration * 30)) + 1
        times = np.linspace(0, duration, frames, dtype='<f4')
        poses = [fn(u) for u in np.linspace(0, 1, frames)]
        t = add(times, 'SCALAR', 5126, min=[0.0], max=[float(times[-1])])
        samplers, channels = [], []

        def channel(node, path, values, kind):
            samplers.append({'input': t, 'output': add(values, kind, 5126), 'interpolation': 'LINEAR'})
            channels.append({'sampler': len(samplers) - 1, 'target': {'node': node, 'path': path}})

        for name in poses[0][0]:
            # a pose entry is either Euler angles or a ready quaternion
            q = np.array([pose[name] if len(pose[name]) == 4 else quat(*pose[name]) for pose, _ in poses], dtype='<f4')
            channel(first + INDEX[name], 'rotation', q, 'VEC4')
        hips = np.array([JOINT['Hips'] + np.array(offset) for _, offset in poses], dtype='<f4')
        channel(first + INDEX['Hips'], 'translation', hips, 'VEC3')
        gltf['animations'].append({'name': clip, 'samplers': samplers, 'channels': channels})

    buf.extend(b'\0' * (-len(buf) % 4))
    gltf['buffers'][0]['byteLength'] = len(buf)
    text = json.dumps(gltf, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    PATH.write_bytes(struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(buf))
                     + struct.pack('<I4s', len(text), b'JSON') + text
                     + struct.pack('<I4s', len(buf), b'BIN\0') + bytes(buf))
    print(f'rigged {len(P)} vertices to {len(NAMES)} bones, {len(CLIPS)} clips, {PATH.stat().st_size / 1e6:.1f} MB')


if __name__ == '__main__':
    main()
