"""Original costume, hand and equipment surface art. No mechanical internals."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from mesh import *


def fabric(m, a, b, radii, mat, fold=0.036):
    a, b = Vector(a), Vector(b)
    axis = (b - a).normalized()
    u = axis.orthogonal().normalized()
    v = axis.cross(u)
    rings = []
    for i, r in enumerate(radii):
        t = i / (len(radii) - 1)
        ring = []
        for j in range(20):
            angle = tau * j / 20
            crinkle = (
                sin(angle * 5 + t * 9)
                + sin(angle * 2 - t * 17)
                + 0.5 * sin(angle * 9 + t * 3)
            )
            ring.append(
                a.lerp(b, t)
                + (u * cos(angle) + v * sin(angle)) * r * (1 + fold * crinkle)
                + axis * r * fold * 2 * sin(angle * 3 + i)
            )
        rings.append(ring)
    m.loft(rings, mat)


def hand(m, x, y, z, k):
    m.oval(x, y, z, 0.054, 0.059, 0.047, "glove", 20)
    for i in range(4):
        row = y + (i - 1.5) * 0.024
        h = z + 0.013 - 0.004 * abs(i - 1.3)
        m.oval(x + 0.022 * k, row, h, 0.032, 0.013, 0.025, "rubber")
        m.oval(x + 0.044 * k, row, h + 0.003, 0.017, 0.012, 0.013, "weave")
        m.oval(x + 0.014 * k, row, h - 0.045, 0.036, 0.012, 0.014, "glove")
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
            [(y, w, h, 0, -z) for y, w, h, z in sections], mat, 24, 0.38, "Y", 0.0012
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
            (-0.086, 0.024, 0.024, 0.025),
            (0.126, 0.024, 0.024, 0.025),
            (0.156, 0.018, 0.017, 0.025),
        ],
        "steel",
    )
    for k in [-1, 1]:
        cycle.slab(k * 0.019, 0.011, 0.041, 0.005, 0.172, 0.006, "alloy", 0.0015)
    cycle.rod((0, 0.11, 0.026), (0.067, 0.11, 0.032), 0.007, "alloy")
    cycle.oval(0.069, 0.11, 0.031, 0.014, 0.014, 0.012, "steel")
    for i in range(6):
        y = 0.071 + (0.002 if kind == 0 else 0.0004) * i * i
        insert.slab(
            0,
            y,
            -0.064 - i * 0.034,
            0.044,
            0.092,
            0.044,
            "steel",
            0.006,
            0.09 * i if kind == 0 else 0,
        )
        for k in [-1, 1]:
            insert.slab(
                0.022 * k, y, -0.064 - i * 0.034, 0.004, 0.067, 0.007, "alloy", 0.0012
            )
        if long and i == 1:
            break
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
    if kind:
        for i in range(30):
            s(0, -0.06 + i * 0.014, 0.052, 0.048, 0.01, 0.01, "steel", 0.002)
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
            s(0.017 * k, 0.108, 0.068, 0.011, 0.048, 0.036, "steel", 0.003)
            s(0.015 * k, 0.487, 0.065, 0.008, 0.021, 0.068, "steel", 0.002, 0, 0.12 * k)
        s(0, 0.487, 0.058, 0.005, 0.009, 0.046, "alloy", 0.001)
        s(0, 0.488, 0.081, 0.004, 0.008, 0.008, "patch", 0.001)


def view(kind, name):
    clear()
    m, cycle, insert = Mesh(), Mesh(), Mesh()
    prop(m, kind, cycle, insert)
    for k in [-1, 1]:
        if k == -1 and kind == 4:
            continue
        x, y, z = (0.025, -0.043, -0.089) if k > 0 else (-0.048, 0.268, -0.027)
        if kind == 4:
            x, y, z = 0.044, -0.021, -0.018
        if kind == 3 and k < 0:
            x, y, z = -0.028, 0.009, -0.079
        a = (k * 0.26, -0.294, -0.297)
        b = (x + 0.067 * k, y - 0.066, z - 0.05)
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
            "navy",
        )
        fabric(
            m, b, (x, y - 0.012, z), [0.059, 0.062, 0.059, 0.056, 0.053, 0.049], "weave"
        )
        for t in [0.02, 0.29]:
            p = Vector(b).lerp(Vector((x, y, z)), t)
            m.rod(p, p + Vector((-k * 0.012, 0.012, 0.009)), 0.063, "rubber", n=24)
        hand(m, x, y, z, k)
    m.build("Equipment")
    if cycle.groups:
        cycle.build("Cycle")
    if insert.groups:
        insert.build("Insert")
    export(name + "_vm")


def avatar(team):
    clear()
    m = Mesh()
    s = m.slab
    olive = team == "olive"
    cloth = "khaki" if olive else "navy"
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
    for j in range(5):
        m.oval(
            0,
            0.111 + j * 0.006,
            1.48 + 0.023 * j,
            0.136 - j * 0.008,
            0.161 - 0.008 * j,
            0.043,
            "tan" if olive else "navy",
        )
    for k in [-1, 1]:
        m.oval(0.052 * k, 0.218, 1.663, 0.073, 0.052, 0.049, "rubber", 18)
        m.oval(0.052 * k, 0.232, 1.666, 0.068, 0.048, 0.041, "glass", 20)
        m.oval(0.124 * k, 0.126, 1.631, 0.034, 0.059, 0.072, "steel")
        m.oval(0.146 * k, 0.12, 1.63, 0.019, 0.047, 0.057, armour)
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
    m.oval(0, 0.19, 1.704, 0.146, 0.113, 0.016, "rubber", 24)
    s(0, 0.271, 1.749, 0.064, 0.025, 0.068, "steel", 0.009, -0.34)
    for k in [-1, 1]:
        s(k * 0.025, 0.292, 1.746, 0.011, 0.016, 0.034, "alloy", 0.003)
        s(k * 0.153, 0.075, 1.432, 0.064, 0.293, 0.082, "rubber", 0.022)
        s(k * 0.185, -0.027, 1.018, 0.077, 0.112, 0.159, armour, 0.018)
        s(k * 0.188, -0.13, 1.278, 0.078, 0.128, 0.304, cloth, 0.022)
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
        s(0.29 * k, 0.135, 1.342, 0.019, 0.093, 0.087, armour, 0.006)
        s(0.303 * k, 0.135, 1.343, 0.009, 0.061, 0.018, "patch", 0.003)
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
