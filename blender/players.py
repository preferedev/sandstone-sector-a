"""Original costume, hand and equipment surface art. No mechanical internals."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from mesh import *
from bake import costume_occlusion


def fabric(m, a, b, radii, mat, fold=0.075):
    a, b = Vector(a), Vector(b)
    axis = (b - a).normalized()
    u = axis.orthogonal().normalized()
    if mat == "ballistic":
        u = axis.cross(Vector((0, 0, 1))).normalized()
    v = axis.cross(u)
    rings = []
    density = 7 if mat == "ballistic" else 3
    steps = (len(radii) - 1) * density
    for i in range(steps + 1):
        t = i / steps
        j = min(i // density, len(radii) - 2)
        r = radii[j] + (radii[j + 1] - radii[j]) * (i / density - j)
        ring = []
        for j in range(32):
            angle = tau * j / 32
            crinkle = (
                sin(angle * 5 + t * 9)
                + sin(angle * 2 - t * 17)
                + 0.5 * sin(angle * 9 + t * 3)
                + 1.7 * sin(t * 39 + 3.8 * sin(2 * angle + t * 5)) ** 5
                + 0.8 * sin(t * 61 + angle * 4)
            )
            if mat == "ballistic":
                crinkle += (
                    1.4 * sin(t * 86 + 3 * sin(angle + t * 4) + 2 * cos(angle * 3)) ** 3
                )
            ring.append(
                a.lerp(b, t)
                + (u * cos(angle) + v * sin(angle)) * r * (1 + fold * crinkle)
                + axis * r * fold * 2.5 * sin(angle * 3 + t * 8)
            )
        rings.append(ring)
    m.loft(rings, mat, subdiv=1)
    if mat == "ballistic":
        for index in [6, 11]:
            seam = [ring[index] for ring in rings]
            m.line(seam, 0.0017, "hide", 8)
            for start, end in zip(seam, seam[1:]):
                m.rod(
                    start + v * 0.0015,
                    start.lerp(end, 0.67) + v * 0.0015,
                    0.00056,
                    "khaki",
                    n=6,
                )
        for i in [int(steps * 0.76), int(steps * 0.77), int(steps * 0.82)]:
            m.line(rings[i] + [rings[i][0]], 0.0013, "binding", 8)


def field_watch(m, wrist, elbow):
    axis = (Vector(wrist) - Vector(elbow)).normalized()
    side = axis.cross(Vector((0, 0, 1))).normalized()
    up = side.cross(axis)
    center = Vector(wrist) - axis * 0.049
    m.rod(center - axis * 0.022, center + axis * 0.022, 0.078, "hide", n=48)
    for k in [-1, 1]:
        m.rod(
            center + axis * (0.019 * k),
            center + axis * (0.022 * k),
            0.079,
            "binding",
            n=48,
        )
    m.matrix = (
        Matrix.Translation(center + up * 0.074)
        @ Matrix((side, axis, up)).transposed().to_4x4()
    )
    for z, r, mat in [
        (0, 0.041, "rubber"),
        (0.009, 0.038, "alloy"),
        (0.012, 0.035, "steel"),
        (0.013, 0.031, "glass"),
    ]:
        m.rod((0, 0, z - 0.011), (0, 0, z), r, mat, n=64)
    for i in range(60):
        a = i * tau / 60
        major = i % 5 == 0
        r = 0.026 if major else 0.028
        m.slab(
            sin(a) * r,
            cos(a) * r,
            0.0134,
            0.002 if major else 0.001,
            0.006 if major else 0.002,
            0.0009,
            "patch",
            0.0002,
            turn=-a,
        )
    for a, l in [(0.86, 0.022), (-1.17, 0.015)]:
        m.rod((0, 0, 0.014), (l * sin(a), l * cos(a), 0.014), 0.0014, "khaki")
    m.rod((0, 0, 0.014), (-0.013, -0.019, 0.014), 0.0007, "ruby")
    m.rod((0, 0, 0.014), (0, 0, 0.016), 0.002, "alloy")
    m.place()


def hand(m, x, y, z, k):
    m.oval(x, y, z, 0.054, 0.059, 0.047, "glove", 20)
    for i in range(4):
        row = y + (i - 1.5) * 0.024
        h = z + 0.013 - 0.004 * abs(i - 1.3)
        m.oval(x + 0.022 * k, row, h, 0.032, 0.013, 0.025, "rubber")
        m.oval(x + 0.044 * k, row, h + 0.003, 0.017, 0.012, 0.013, "weave")
        # Continuous curved finger pads with reinforced tips.
        rings = []
        for j in range(12):
            t = j / 11
            theta = t * 2.32
            r = 0.0125 * (1 - 0.18 * t)
            p = Vector(
                (
                    x + k * (0.05 * cos(theta) - 0.006),
                    row - 0.006 * t,
                    h - 0.057 * sin(theta),
                )
            )
            normal = Vector((k * cos(theta), 0, -sin(theta)))
            rings.append(
                [
                    p
                    + r
                    * (
                        normal * cos(a * tau / 12)
                        + Vector((0, k * sin(a * tau / 12), 0))
                    )
                    for a in range(12)
                ]
            )
        m.loft([ring[::-1] for ring in rings], "hide", subdiv=1)
        m.oval(x + 0.026 * k, row, h + 0.021, 0.018, 0.009, 0.009, "steel")
    m.oval(x - k * 0.031, y + 0.026, z + 0.016, 0.022, 0.051, 0.022, "glove")
    m.oval(x - k * 0.029, y + 0.053, z + 0.032, 0.018, 0.027, 0.015, "weave")


def prop(m, kind, cycle, insert):
    # The local origin is the art pivot for the equip and inspect poses.
    s = m.slab

    def spindle(mesh, y1, y2, r, mat, z=0, n=32):
        mesh.rod((0, y1, z), (0, y2, z), r, mat, n=n)

    def shell(mesh, sections, mat):
        mesh.profile(
            [(y, w, h, 0, -z) for y, w, h, z in sections], mat, 40, 0.57, "Y", 0.0016
        )

    if kind == 4:
        m.profile(
            [
                (h, r, r, 0, 0)
                for h, r in [
                    (-0.096, 0.041),
                    (-0.09, 0.046),
                    (0.047, 0.046),
                    (0.06, 0.041),
                    (0.07, 0.028),
                    (0.086, 0.024),
                ]
            ],
            "olive",
            40,
        )
        for h in [-0.087, -0.034, 0.028, 0.054, 0.08]:
            m.rod(
                (0, 0, h),
                (0, 0, h + 0.006),
                0.0465,
                "steel" if h < 0.06 else "alloy",
                n=40,
            )
        m.rod((0, 0, -0.012), (0, 0, 0.014), 0.0465, "patch", n=40)
        s(0, 0, 0.096, 0.035, 0.066, 0.023, "steel", 0.005)
        cycle.slab(0.048, 0.004, 0.03, 0.015, 0.028, 0.136, "alloy", 0.004, 0, -0.11)
        cycle.line(
            [
                (
                    -0.037 + 0.028 * cos(i * pi / 14),
                    -0.031,
                    0.106 + 0.028 * sin(i * pi / 14),
                )
                for i in range(29)
            ],
            0.0031,
            "alloy",
        )
        return
    long = kind == 2
    side = kind == 3
    trim = ["walnut", "weave", "olive", "glove"][kind]
    base = "alloy" if side else "steel"
    shell(
        m,
        [
            (-0.09, 0.022, 0.027, -0.014),
            (-0.074, 0.03, 0.043, -0.006),
            (0.067, 0.03, 0.045, -0.007),
            (0.134, 0.028, 0.039, -0.004),
            (0.156, 0.023, 0.027, 0),
        ],
        base,
    )
    for k in [-1, 1]:
        for y in [-0.056, 0.012, 0.087, 0.119]:
            m.rod((0, y, -0.009), (0.032 * k, y, -0.009), 0.0053, "alloy", n=18)
            m.rod((0.032 * k, y, -0.009), (0.0326 * k, y, -0.009), 0.0028, "rubber")
        s(k * 0.03, 0.026, -0.028, 0.003, 0.083, 0.009, "alloy", 0.001)
        for i in range(12):
            s(
                0.0303 * k,
                -0.065 + i * 0.004,
                0.009,
                0.002,
                0.002,
                0.02,
                "weave",
                0.0006,
                -0.21,
            )
    s(0, -0.035, -0.092, 0.047, 0.068, 0.128, trim, 0.009, -0.26)
    if side:
        shell(
            cycle,
            [
                (-0.105, 0.021, 0.019, 0.028),
                (-0.09, 0.028, 0.026, 0.029),
                (0.142, 0.028, 0.026, 0.029),
                (0.165, 0.023, 0.021, 0.029),
            ],
            "alloy",
        )
        for j in range(12):
            cycle.slab(
                0, -0.078 + j * 0.005, 0.033, 0.057, 0.002, 0.031, "steel", 0.0006, 0.18
            )
        for k in [-1, 1]:
            s(k * 0.016, -0.078, 0.064, 0.012, 0.025, 0.018, "steel", 0.002)
        s(0, 0.135, 0.062, 0.009, 0.026, 0.015, "steel", 0.002)
        return
    s(0, -0.202, -0.039, 0.056, 0.236, 0.087, trim, 0.017, 0.14)
    s(0, -0.321, -0.055, 0.061, 0.025, 0.114, "rubber", 0.009)
    shell(
        cycle,
        [
            (-0.102, 0.014, 0.012, 0.024),
            (-0.086, 0.027, 0.028, 0.025),
            (-0.044, 0.029, 0.03, 0.025),
            (0.098, 0.026, 0.026, 0.025),
            (0.126, 0.024, 0.024, 0.025),
            (0.156, 0.018, 0.017, 0.025),
        ],
        "steel",
    )
    for k in [-1, 1]:
        cycle.slab(k * 0.027, 0.043, 0.021, 0.005, 0.093, 0.022, "rubber", 0.002)
        cycle.slab(k * 0.028, 0.049, 0.018, 0.005, 0.077, 0.012, "alloy", 0.002)
        m.rod(
            (k * 0.029, 0.014, -0.005), (k * 0.034, 0.014, -0.005), 0.009, "alloy", n=24
        )
        m.rod(
            (k * 0.034, 0.014, -0.005), (k * 0.034, 0.066, -0.016), 0.004, "steel", n=16
        )
        for y in [-0.056, -0.023, 0.082]:
            m.rod((k * 0.028, y, 0.002), (k * 0.033, y, 0.002), 0.004, "steel", n=20)
            m.rod((k * 0.033, y, 0.002), (k * 0.0335, y, 0.002), 0.0018, "rubber", n=6)
    for j in range(6):
        y = -0.067 + j * 0.017
        cycle.profile(
            [
                (y + offset, w, h, 0, -0.024)
                for offset, w, h in [
                    (0, 0.027, 0.029),
                    (0.0016, 0.029, 0.031),
                    (0.004, 0.028, 0.03),
                ]
            ],
            "alloy",
            32,
            0.53,
            "Y",
            0.0004,
        )
    cycle.rod((0, 0.11, 0.026), (0.067, 0.11, 0.032), 0.007, "alloy")
    cycle.oval(0.069, 0.11, 0.031, 0.014, 0.014, 0.012, "steel")

    def curve(i):
        return 0.071 + (0.002 if kind == 0 else 0.0004) * i * i

    height = 2 if long else 6
    insert.profile(
        [
            (-0.045 - 0.034 * i, 0.023, 0.046, 0, curve(i))
            for i in reversed(range(height + 1))
        ],
        "steel",
        24,
        0.26,
        bevel=0.0014,
    )
    for k in [-1, 1]:
        for offset in [-0.028, -0.014, 0, 0.014, 0.028]:
            insert.line(
                [
                    (0.023 * k, curve(i) + offset, -0.045 - 0.034 * i)
                    for i in range(height + 1)
                ],
                0.0024,
                "steel",
            )
    insert.slab(
        0, curve(height), -0.045 - 0.034 * height, 0.052, 0.097, 0.014, "weave", 0.002
    )
    tip = [0.63, 0.73, 0.87][kind]
    spindle(m, 0.115, tip, 0.019, "steel", 0.012)
    shell(
        m,
        [
            (0.144, 0.026, 0.031, -0.005),
            (0.162, 0.036, 0.039, -0.002),
            (0.353, 0.036, 0.039, -0.002),
            (0.38, 0.028, 0.031, 0),
        ],
        trim,
    )
    for y in [0.144, 0.368]:
        s(0, y, 0.001, 0.077, 0.024, 0.084, "steel", 0.011)
    for i in range(11):
        for k in [-1, 1]:
            s(k * 0.035, 0.182 + i * 0.015, 0.002, 0.005, 0.006, 0.051, trim, 0.002)
    for y in [0.402, 0.51, tip - 0.02, tip]:
        spindle(m, y - 0.01, y, 0.023, "alloy", 0.012)
    if kind == 1:
        spindle(m, 0.502, tip, 0.04, "steel", 0.012)
        for y in [0.514, 0.53, 0.546, 0.709]:
            spindle(m, y, y + 0.005, 0.041, "alloy", 0.012)
    for i in range(31 if kind else 8):
        s(0, 0.032 + i * 0.011, 0.053, 0.032, 0.007, 0.009, "steel", 0.0017)
    if long:
        for y in [0.012, 0.161]:
            s(0, y, 0.078, 0.036, 0.033, 0.053, "alloy", 0.005)
        for y, d, r, mat in [
            (-0.113, 0.394, 0.041, "steel"),
            (-0.145, 0.098, 0.054, "rubber"),
            (0.23, 0.122, 0.061, "steel"),
            (-0.147, 0.002, 0.043, "glass"),
        ]:
            spindle(m, y, y + d, r, mat, 0.135, 48)
        for i in range(16):
            spindle(m, -0.14 + i * 0.005, -0.138 + i * 0.005, 0.055, "steel", 0.135)
        m.rod((0, 0.071, 0.155), (0, 0.071, 0.206), 0.026, "alloy", n=24)
        m.rod((0, 0.071, 0.134), (0.071, 0.071, 0.134), 0.028, "steel", n=24)
        for k in [-1, 1]:
            s(0.021 * k, -0.209, -0.09, 0.025, 0.162, 0.034, "olive", 0.009, 0.38)
        for i in range(8):
            x = 0.02 * cos(i * pi / 4)
            z = 0.012 + 0.02 * sin(i * pi / 4)
            m.rod((x, 0.414, z), (x, 0.83, z), 0.003, "alloy")
    else:
        for k in [-1, 1]:
            m.rod(
                (k * 0.008, 0.111, 0.055),
                (k * 0.011, 0.112, 0.065),
                0.004,
                "steel",
                0.002,
                n=20,
            )
        m.rod((0, 0.474, 0.02), (0, 0.474, 0.053), 0.011, "steel", 0.005, n=20)
        m.rod((0, 0.474, 0.051), (0, 0.474, 0.062), 0.002, "alloy", 0.0015, n=16)
        m.line(
            [
                (0.013 * cos(t * 0.2), 0.474, 0.059 + 0.013 * sin(t * 0.2))
                for t in range(33)
            ],
            0.0019,
            "steel",
        )


def view(kind, name):
    clear()
    m, cycle, insert = Mesh(), Mesh(), Mesh()
    prop(m, kind, cycle, insert)
    if kind == 4:
        m.build("Equipment")
        m = Mesh()
    for k in [-1, 1]:
        if k == -1 and kind == 4:
            continue
        x, y, z = (0.025, -0.043, -0.089) if k > 0 else (-0.048, 0.268, -0.027)
        if kind == 4:
            x, y, z = 0.044, -0.021, -0.018
        if kind == 3 and k < 0:
            x, y, z = -0.028, 0.009, -0.079
        a = (k * 0.365, -0.294, -0.297)
        b = (x + 0.058 * k, y - 0.103, z - 0.048)
        fabric(
            m,
            a,
            b,
            [
                0.098,
                0.088,
                0.089,
                0.078,
                0.091,
                0.077,
                0.069,
                0.08,
                0.067,
                0.073,
                0.06,
                0.055,
            ],
            "ballistic",
            fold=0.066,
        )
        fabric(
            m, b, (x, y - 0.012, z), [0.059, 0.062, 0.059, 0.056, 0.053, 0.049], "hide"
        )
        if k == -1:
            field_watch(m, b, a)
        for t in [0.02, 0.29]:
            p = Vector(b).lerp(Vector((x, y, z)), t)
            m.rod(p, p + Vector((-k * 0.012, 0.022, 0.009)), 0.066, "rubber", n=32)
        for j in range(5):
            m.slab(
                b[0] + k * 0.003,
                b[1] + j * 0.009,
                b[2] + 0.064 + j * 0.004,
                0.048,
                0.006,
                0.008,
                "weave",
                0.002,
                0.35,
                0,
                k * 0.4,
            )
        for side in [-1, 1]:
            m.line(
                [
                    (x + side * 0.021, y - 0.017, z + 0.037),
                    (b[0] + side * 0.024, b[1] + 0.026, b[2] + 0.065),
                    (b[0] + side * 0.024, b[1] - 0.011, b[2] + 0.063),
                ],
                0.0015,
                "glove",
            )
        for j in range(4):
            m.slab(
                x + 0.064 * k,
                y - 0.027 - j * 0.016,
                z - 0.003 - j * 0.003,
                0.045,
                0.012,
                0.011,
                "glove",
                0.003,
                0.13,
                0,
                -k * 0.37,
            )
        hand(m, x, y, z, k)
        if k == -1 and kind < 3:
            m.oval(-0.044, y + 0.021, 0.012, 0.022, 0.061, 0.026, "glove")
            for j in range(3):
                m.oval(-0.039, y + 0.03 + j * 0.017, 0.03, 0.013, 0.006, 0.006, "weave")
    m.build("Hands" if kind == 4 else "Equipment")
    if cycle.groups:
        cycle.build("Cycle")
    if insert.groups:
        insert.build("Insert")
    costume_occlusion()
    export(name + "_vm")


def avatar(team):
    clear()
    m = Mesh()
    s = m.slab
    olive = team == "olive"
    cloth = "canvas" if olive else "navy"
    armour = "olive" if olive else "weave"
    m.profile(
        [
            (z, w, d, 0, y)
            for z, w, d, y in [
                (0.8, 0.154, 0.108, -0.025),
                (0.91, 0.179, 0.139, -0.01),
                (1, 0.15, 0.117, 0.01),
                (1.17, 0.171, 0.137, 0.036),
                (1.34, 0.214, 0.148, 0.061),
                (1.44, 0.23, 0.116, 0.072),
                (1.51, 0.133, 0.087, 0.075),
            ]
        ],
        cloth,
        28,
        0.84,
    )
    m.profile(
        [
            (z, w, d, 0, y)
            for z, w, d, y in [
                (1.02, 0.163, 0.153, 0.013),
                (1.08, 0.19, 0.164, 0.021),
                (1.39, 0.221, 0.176, 0.063),
                (1.435, 0.18, 0.156, 0.071),
                (1.46, 0.133, 0.131, 0.072),
            ]
        ],
        armour,
        24,
        0.64,
    )
    for j in range(6):
        s(
            0,
            0.214 + j * 0.006,
            1.14 + j * 0.044,
            0.346,
            0.027,
            0.021,
            "rubber",
            0.005,
            -0.15,
        )
    for i in range(4):
        x = (i - 1.5) * 0.086
        s(x, 0.21, 1.13, 0.082, 0.083, 0.173, cloth, 0.016, -0.12)
        s(x, 0.246, 1.17, 0.078, 0.029, 0.081, armour, 0.008, -0.15)
        m.oval(x, 0.266, 1.155, 0.009, 0.006, 0.009, "steel", 10)
    m.profile(
        [(0.948, 0.188, 0.149, 0, 0), (1.015, 0.184, 0.147, 0, 0.008)],
        "rubber",
        24,
        0.68,
    )
    s(0, 0.158, 0.979, 0.098, 0.026, 0.061, "alloy", 0.008)
    m.rod((0, 0.082, 1.4), (0, 0.114, 1.608), 0.083, "weave")
    # Balaclava, layered scarf, curved wraparound shield and moulded shell
    m.oval(0, 0.119, 1.64, 0.114, 0.124, 0.154, "weave", 28)
    m.oval(0, 0.201, 1.595, 0.081, 0.061, 0.081, "rubber", 20)
    # Fold the scarf around the jaw; bias the folds across one shoulder.
    folds = []
    for j in range(26):
        t = j / 25
        band = []
        for i in range(48):
            a = i * tau / 48
            drape = max(0, sin(a + 0.27)) ** 4
            edge = (
                t * 0.026
                + 0.005 * sin(t * 21 + cos(a) * 5)
                + 0.004 * sin(7 * a + t * 23)
            )
            h = (
                1.49
                + 0.139 * t
                - (1 - t) * (0.12 * drape + 0.02 * sin(3 * a))
                + t * 0.024 * max(0, sin(a)) ** 15
            )
            band.append(
                (
                    (0.144 - edge) * cos(a),
                    0.102 + (0.178 - edge - 0.006 * t) * sin(a),
                    h,
                )
            )
        folds.append(band)
    m.loft(folds, "canvas" if olive else "weave", subdiv=1)
    for line in [1, 3, 12, 23]:
        m.line(folds[line], 0.0012, "weave")
    # Bent visor, gasket, earcups and headset cable
    for k in [-1, 1]:
        for y, r, depth, h, mat in [
            (0.234, 0.072, 0.029, 0.043, "rubber"),
            (0.247, 0.064, 0.022, 0.035, "glass"),
        ]:
            rings = []
            for j in range(17):
                v = (j - 8) / 8
                scale = max(0.01, 1 - v**4) ** 0.25
                ring = []
                for i in range(24):
                    a = i * tau / 24
                    x = 0.059 * k + r * scale * cos(a)
                    ring.append(
                        (
                            x,
                            y + depth * scale * sin(a) - 4.4 * x * x,
                            1.665 + v * h + 0.012 * abs(x) / 0.12,
                        )
                    )
                rings.append(ring)
            m.loft(rings, mat)
        m.oval(0.119 * k, 0.106, 1.627, 0.031, 0.052, 0.067, "rubber")
        s(0.14 * k, 0.11, 1.627, 0.034, 0.089, 0.106, armour, 0.014)
        for j in range(4):
            s(0.158 * k, 0.103, 1.605 + j * 0.012, 0.008, 0.044, 0.006, "weave", 0.001)
        m.line(
            [
                (0.147 * k, 0.144, 1.657),
                (0.159 * k, 0.109, 1.697),
                (0.136 * k, 0.087, 1.76),
            ],
            0.005,
            "steel",
        )
        s(0.129 * k, 0.102, 1.731, 0.03, 0.173, 0.045, "weave", 0.009, 0.088)
        for j in range(6):
            s(0.144 * k, 0.052 + j * 0.021, 1.735, 0.006, 0.009, 0.025, armour, 0.002)
        for j in [-1, 1]:
            m.rod(
                (0.144 * k, 0.113 + j * 0.064, 1.735),
                (0.151 * k, 0.113 + j * 0.064, 1.735),
                0.007,
                "alloy",
            )
    m.line(
        [(-0.146, 0.123, 1.594), (-0.137, 0.231, 1.57), (-0.063, 0.284, 1.581)],
        0.005,
        "steel",
    )
    m.oval(-0.048, 0.286, 1.582, 0.024, 0.012, 0.013, "rubber")
    m.profile(
        [
            (z, w, d, 0, y)
            for z, w, d, y in [
                (1.681, 0.138, 0.16, 0.11),
                (1.709, 0.143, 0.168, 0.108),
                (1.752, 0.128, 0.148, 0.104),
                (1.794, 0.099, 0.121, 0.099),
                (1.819, 0.067, 0.081, 0.099),
                (1.827, 0.028, 0.032, 0.094),
            ]
        ],
        armour,
        32,
    )
    m.profile(
        [
            (1.689, 0.141, 0.166, 0, 0.108),
            (1.695, 0.145, 0.17, 0, 0.108),
            (1.704, 0.145, 0.17, 0, 0.108),
        ],
        "rubber",
        32,
    )
    for k in [-1, 1]:
        m.line(
            [
                (k * 0.047, 0.268, 1.705),
                (k * 0.061, 0.232, 1.76),
                (k * 0.058, 0.162, 1.806),
                (k * 0.058, 0.087, 1.815),
                (k * 0.063, 0.012, 1.789),
                (k * 0.055, -0.04, 1.731),
            ],
            0.005,
            "canvas",
        )
        for j in range(4):
            s(
                k * (0.061 + j * 0.014),
                0.219 - j * 0.011,
                1.769,
                0.008,
                0.042,
                0.01,
                "rubber",
                0.002,
                0.41,
                0.49 * k,
            )
    s(0, -0.113, 1.235, 0.29, 0.121, 0.329, armour, 0.04)
    for j in range(6):
        s(0, -0.175, 1.111 + j * 0.047, 0.286, 0.026, 0.028, "weave", 0.007)
        for k in [-1, 0, 1]:
            s(k * 0.08, -0.189, 1.11 + j * 0.047, 0.017, 0.008, 0.028, cloth, 0.002)
    s(0, 0.271, 1.749, 0.064, 0.025, 0.068, "steel", 0.009, -0.34)
    for k in [-1, 1]:
        s(k * 0.025, 0.292, 1.746, 0.011, 0.016, 0.034, "alloy", 0.003)
        s(k * 0.153, 0.075, 1.432, 0.064, 0.293, 0.082, "rubber", 0.022)
        s(k * 0.185, -0.027, 1.018, 0.077, 0.112, 0.159, armour, 0.018)
        s(k * 0.188, -0.13, 1.278, 0.078, 0.128, 0.304, cloth, 0.022)
        strap = [
            (k * 0.122, 0.151, 1.688),
            (k * 0.123, 0.194, 1.612),
            (k * 0.096, 0.223, 1.56),
            (k * 0.061, 0.258, 1.54),
        ]
        for j in [-1, 0, 1]:
            m.line([(x + j * 0.004, y, z) for x, y, z in strap], 0.0035, "binding")
        for j in range(4):
            s(
                k * 0.149,
                0.232,
                1.28 + j * 0.033,
                0.071,
                0.028,
                0.024,
                "hide",
                0.006,
                -0.18,
            )
            s(
                k * 0.149,
                0.247,
                1.28 + j * 0.033,
                0.021,
                0.007,
                0.029,
                "twill",
                0.003,
                -0.18,
            )
        # Raised, asymmetric elbows
        shoulder = (0.212 * k, 0.071, 1.386)
        elbow = (0.293 * k, 0.121 if k > 0 else 0.274, 1.107 if k > 0 else 1.13)
        wrist = (
            0.087 if k > 0 else 0.032,
            0.368 if k > 0 else 0.572,
            1.312 if k > 0 else 1.36,
        )
        m.oval(*shoulder, 0.091, 0.102, 0.099, cloth)
        fabric(
            m,
            shoulder,
            elbow,
            [
                0.084,
                0.092,
                0.098,
                0.092,
                0.087,
                0.082,
                0.089,
                0.077,
                0.08,
                0.073,
                0.069,
            ],
            cloth,
        )
        m.oval(*elbow, 0.079, 0.086, 0.074, armour)
        fabric(
            m,
            elbow,
            wrist,
            [0.071, 0.078, 0.071, 0.082, 0.07, 0.062, 0.069, 0.06, 0.063, 0.058, 0.052],
            cloth,
        )
        hand(m, *wrist, k)
        forearm = Vector(wrist) - Vector(elbow)
        for j in [0.68, 0.81, 0.86]:
            m.rod(
                Vector(elbow) + forearm * j,
                Vector(elbow) + forearm * (j + 0.09),
                0.068,
                "rubber" if j > 0.7 else "weave",
                n=24,
            )
        for j in range(4):
            s(
                wrist[0] + k * 0.03,
                wrist[1] - 0.014 + j * 0.024,
                wrist[2] + 0.021,
                0.046,
                0.021,
                0.03,
                "weave",
                0.007,
            )
        s(k * 0.314, 0.14, 1.329, 0.067, 0.145, 0.16, "twill", 0.016, 0.3, -k * 0.27)
        s(k * 0.349, 0.14, 1.336, 0.012, 0.115, 0.088, "rubber", 0.005, 0.3, -k * 0.27)
        for j in [-1, 0, 1]:
            s(
                k * 0.358,
                0.141 + j * 0.023,
                1.336,
                0.006,
                0.011,
                0.056,
                "patch" if j != 0 else armour,
                0.002,
                0.72,
                -k * 0.27,
            )
        for j in [-1, 1]:
            s(k * 0.166, 0.209, 1.342 + j * 0.055, 0.056, 0.061, 0.09, "twill", 0.013)
            s(k * 0.166, 0.239, 1.342 + j * 0.055, 0.064, 0.018, 0.034, "steel", 0.004)
        for j in range(3):
            s(k * (0.048 + j * 0.062), 0.137, 0.975, 0.057, 0.069, 0.111, armour, 0.008)
            s(
                k * (0.048 + j * 0.062),
                0.173,
                0.986,
                0.038,
                0.023,
                0.045,
                "weave",
                0.004,
            )
        # Wraparound elbow shell, seams, strap and fabric cuff
        along = Vector(shoulder) - Vector(elbow)
        for t in [0.12, 0.24]:
            m.rod(
                Vector(elbow) + along * t,
                Vector(elbow) + along * (t + 0.086),
                0.089,
                "twill",
                n=24,
            )
        m.oval(
            elbow[0] + k * 0.047,
            elbow[1] - 0.013,
            elbow[2] - 0.015,
            0.054,
            0.084,
            0.092,
            "weave",
        )
        for j in range(4):
            s(
                elbow[0] + k * 0.095,
                elbow[1] - 0.016,
                elbow[2] + 0.019 * j - 0.046,
                0.019,
                0.099,
                0.012,
                armour,
                0.005,
            )
        for j in range(2):
            shift = Vector((k * (0.05 - j * 0.008), 0.036 + j * 0.01, 0))
            m.line(
                [
                    Vector(elbow) + forearm * t + shift
                    for t in [0.07, 0.22, 0.36, 0.54, 0.69]
                ],
                0.002,
                "twill",
            )
        leg = Mesh()
        hip = (k * 0.098, 0, 0.902)
        knee = (k * 0.174, 0.12 - k * 0.13, 0.515)
        ankle = (k * 0.203, -0.018 - k * 0.17, 0.164)
        fabric(
            leg,
            hip,
            knee,
            [
                0.101,
                0.109,
                0.114,
                0.111,
                0.12,
                0.113,
                0.101,
                0.105,
                0.095,
                0.088,
                0.089,
                0.083,
            ],
            cloth,
        )
        fabric(
            leg,
            knee,
            ankle,
            [
                0.083,
                0.079,
                0.089,
                0.087,
                0.085,
                0.077,
                0.08,
                0.071,
                0.079,
                0.072,
                0.066,
                0.077,
                0.069,
            ],
            cloth,
            0.054,
        )
        leg.slab(k * 0.224, 0.052 - k * 0.076, 0.727, 0.082, 0.16, 0.197, cloth, 0.021)
        leg.slab(k * 0.253, 0.052 - k * 0.076, 0.775, 0.031, 0.158, 0.07, armour, 0.009)
        leg.oval(
            knee[0],
            knee[1] + 0.055,
            0.507,
            0.084,
            0.061,
            0.113,
            "tan" if not olive else "rubber",
        )
        leg.oval(knee[0], knee[1] + 0.091, 0.507, 0.068, 0.036, 0.085, armour)
        for h in [-0.039, 0, 0.039]:
            leg.slab(
                knee[0],
                knee[1] + 0.127,
                0.507 + h,
                0.071,
                0.014,
                0.012,
                "rubber",
                0.005,
            )
        x, y, _ = ankle
        leg.profile(
            [
                (z, w, d, x, y + offset)
                for z, w, d, offset in [
                    (0.008, 0.078, 0.159, 0.059),
                    (0.052, 0.079, 0.162, 0.057),
                    (0.079, 0.077, 0.153, 0.053),
                    (0.114, 0.074, 0.132, 0.036),
                    (0.148, 0.069, 0.087, 0.004),
                    (0.215, 0.077, 0.084, 0),
                    (0.238, 0.079, 0.081, 0),
                ]
            ],
            "rubber",
            20,
            0.65,
        )
        for j in range(5):
            leg.slab(
                x,
                y + 0.128 - j * 0.011,
                0.12 + j * 0.021,
                0.105,
                0.018,
                0.012,
                "glove",
                0.004,
            )
        leg.build("LegL" if k < 0 else "LegR")
    m.place(0.083, 0.406, 1.414)
    prop(m, 1, m, m)
    m.build("Player")
    costume_occlusion()
    export("avatar_" + team)


for i, name in enumerate(
    [
        "vanguard_rifle",
        "whisper_carbine",
        "longshot_bolt",
        "heavy_sidearm",
        "smoke_canister",
    ]
):
    view(i, name)
for team in ["slate", "olive"]:
    avatar(team)
