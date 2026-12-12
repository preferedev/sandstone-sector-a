"""Sector A architecture and collision manifest. Run through Blender."""

import sys, random
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from mesh import *
from bake import bake

clear()
random.seed(84)
rnd = random.uniform
shell = Mesh()
detail = Mesh()
s = detail.slab
colliders = []


def solid(x, y, z, w, d, h, m, b=0.04, blocking=True):
    shell.slab(x, y, z, w, d, h, m, b)
    if blocking:
        colliders.append([x, y, z, w, d, h])


# North platform, east pit and west gallery with two levels
for x, y, w, d, z in [
    (-3, 0, 26, 40, 0),
    (13, -12, 6, 16, 0),
    (13, 11, 6, 18, 0),
    (13, -1, 6, 6, -0.72),
]:
    solid(x, y, z - 0.4, w, d, 0.8, "sand", blocking=False)
solid(0, 15, 1, 20, 10, 2, "stone")
solid(-12, 0, 3.17, 8, 16, 0.46, "stone")
for y in [-7.5, 0, 7.5]:
    solid(-8.5, y, 1.45, 1, 1, 3, "ochre")
    for z in [0.2, 2.8]:
        s(-8.5, y, z, 1.3, 1.3, 0.36, "stone", 0.04)
for i in range(17):
    solid(
        -12,
        -15.76 + i * 0.47,
        (i + 1) * 0.1,
        8,
        0.48,
        0.2 * (i + 1),
        "stone",
        0.022,
        False,
    )
for x, y, w, d, h in [(7, 6, 6, 8, 2), (13, -5.5, 6, 3, -0.72), (-13, 12, 6, 8, -3.4)]:
    tilt = __import__("math").atan(h / d)
    shell.slab(
        x,
        y,
        (3.4 if x < 0 else 0) + h / 2 - 0.144,
        w,
        sqrt(d * d + h * h),
        0.3,
        "stone",
        0.018,
        tilt,
    )


# Staggered painted façades and parapets
def facade(x, y, angle, width, height, style):
    detail.place(x, y, 0, angle)
    side = abs(angle) == pi / 2
    depth = 3
    solid(
        x - sin(angle) * 1.5,
        y + cos(angle) * 1.5,
        height / 2 - 0.5,
        depth if side else width,
        width if side else depth,
        height + 1,
        style,
    )
    for z, h, d, m in [
        (0.39, 1, 0.12, "stone"),
        (1, 0.09, 0.19, "lime"),
        (height - 0.7, 0.13, 0.22, "timber"),
        (height, 0.28, 0.42, "lime"),
    ]:
        s(0, -0.02, z, width + 0.08, d, h, m, 0.024)
    for j in range(int(width // 0.68)):
        s(-width / 2 + 0.32 + j * 0.68, 0, height + 0.3, 0.38, 0.38, 0.44, style, 0.055)
    for i in range(int(width // 3)):
        u = (i + 0.5) * width / int(width // 3) - width / 2
        z = height - 2.33
        s(u, -0.066, z, 1.22, 0.14, 1.84, "timber")
        s(u, -0.14, z, 1.06, 0.04, 1.64, "glass")
        for k in range(6):
            detail.rod(
                (u - 0.48 + k * 0.19, -0.21, z - 0.85),
                (u - 0.48 + k * 0.19, -0.21, z + 0.85),
                0.022,
                "steel",
            )
        for k in [-1, 1]:
            s(u + k * 0.917, -0.13, z, 0.57, 0.15, 1.75, "jade")
            for l in range(8):
                s(
                    u + k * 0.917,
                    -0.219,
                    z - 0.66 + l * 0.185,
                    0.47,
                    0.048,
                    0.122,
                    "jade",
                    0.009,
                    0.22,
                )
        s(u, -0.22, z - 0.94, 1.62, 0.56, 0.16, "lime")
        s(u, -0.18, z + 0.98, 1.54, 0.44, 0.18, "stone")
    for j in range(int(width // 0.42)):
        s(-width / 2 + 0.2 + j * 0.42, -0.16, height - 0.54, 0.13, 0.39, 0.24, "timber")
    # Utility conduits, patinated doors and lintels
    u = width * 0.37
    detail.line(
        [
            (u, -0.18, 0.08),
            (u, -0.18, 3),
            (u + 0.45, -0.18, 3.4),
            (u + 0.45, -0.18, height + 0.23),
        ],
        0.065,
        "rust",
    )
    for k in range(4):
        s(u, -0.18, 0.3 + 0.75 * k, 0.22, 0.21, 0.058, "alloy")
    if height > 6:
        z = 2 if y == 20 and abs(x) < 10 else 0
        s(0, -0.05, z + 1.6, 2.64, 0.28, 3.2, "stone", 0.07)
        s(0, -0.21, z + 1.5, 2.32, 0.16, 3.02, "timber")
        for j in range(10):
            s(
                -1.008 + j * 0.224,
                -0.31,
                z + 1.47,
                0.212,
                0.108,
                2.94,
                "jade" if style == "clay" else "cedar",
            )
        for k in [-1, 1]:
            for h in [0.39, 2.39]:
                s(0.63 * k, -0.38, z + h, 0.93, 0.085, 0.12, "steel")
                for t in range(4):
                    detail.oval(
                        k * (0.28 + 0.21 * t),
                        -0.423,
                        z + h,
                        0.033,
                        0.02,
                        0.033,
                        "brass",
                        8,
                    )
            detail.oval(0.21 * k, -0.426, z + 1.31, 0.074, 0.08, 0.074, "brass")
        s(0, -0.26, z + 3.26, 3.17, 0.77, 0.24, "timber")
    detail.place()


for i in range(4):
    facade(
        -12 + i * 8, 20, 0, 8, [8, 10, 8.6, 7][i], ["clay", "ochre", "lime", "ochre"][i]
    )
    facade(
        -12 + i * 8, -20, pi, 8, [7, 9, 6, 8][i], ["ochre", "lime", "ochre", "clay"][i]
    )
    facade(
        -16,
        -15 + i * 10,
        pi / 2,
        10,
        [8, 10, 9, 7][i],
        ["lime", "ochre", "clay", "ochre"][i],
    )
    facade(
        16,
        -15 + i * 10,
        -pi / 2,
        10,
        [6, 8, 7.3, 9][i],
        ["ochre", "clay", "lime", "ochre"][i],
    )


def gateway(x, y, z, r, h, arch=True):
    # Keystone arch with a solid curved soffit
    for i in range(32):
        a, b = pi * i / 32, pi * (i + 1) / 32

        def band(t, radius):
            return (x + radius * cos(t), z + h + radius * sin(t))

        p, q = band(a, r), band(b, r)

        def extrude(l, points, m, depth):
            l.loft(
                [[(u, y + v, w) for u, w in points] for v in [depth, -depth]],
                m,
                False,
                0.009,
            )

        extrude(
            shell,
            [p, (p[0], z + h + r + 0.72), (q[0], z + h + r + 0.72), q],
            "ochre",
            0.45,
        )
        extrude(
            detail,
            [p, band(a, r + 0.38), band(b, r + 0.38), q],
            "stone" if i % 2 else "lime",
            0.57,
        )
    for k in [-1, 1]:
        solid(
            x + k * (r + 0.45),
            y,
            z + h / 2 + r / 2 + 0.36,
            0.9,
            1,
            h + r + 0.72,
            "ochre",
        )
        for j in range(6):
            s(
                x + k * (r + 0.19),
                y,
                z + (j + 0.5) * h / 6,
                0.42,
                1.14,
                h / 6 - 0.014,
                "stone",
            )
        for j in [0.18, h]:
            s(x + k * (r + 0.42), y, z + j, 1, 1.32, 0.24, "lime", 0.026)
        if arch:
            for j in range(8):
                s(
                    x + k * (r - 0.24),
                    y - 0.14 - j * 0.26,
                    z + 1.82,
                    0.21,
                    0.246,
                    3.64,
                    "timber",
                )
            for j in [0.27, 1.48, 3.14]:
                s(x + k * (r - 0.13), y - 1, z + j, 0.11, 2.18, 0.128, "rust")
    s(x, y, z + h + r + 0.78, 2 * r + 2.14, 1.35, 0.26, "lime", 0.04)
    colliders.append([x, y, z + h + r + 0.21, r * 2, 1, 1.18])


gateway(3, -8, 0, 3, 2.68)
gateway(-5, 10, 2, 2, 2.16, False)
solid(-4.4, -8, 2.6, 7, 1.08, 5.2, "clay")
solid(11.45, -8, 2.66, 9.12, 1.08, 5.32, "ochre")
solid(1.1, 10.36, 3.5, 5.8, 0.88, 3, "ochre")
solid(-8.9, 10.36, 3.66, 2.2, 0.9, 3.32, "ochre")
for x, y, z, w, h in [
    (-4.4, -8.54, 0, 7, 5.2),
    (11.45, -8.54, 0, 9.12, 5.32),
    (1.1, 9.92, 2, 5.8, 3),
]:
    for dz, d, m in [
        (0.26, 0.52, "stone"),
        (0.59, 0.09, "curb"),
        (h - 0.42, 0.065, "timber"),
        (h - 0.24, 0.17, "jade"),
        (h, 0.24, "lime"),
    ]:
        s(x, y, z + dz, w + 0.08, 0.24 if dz < h else 0.65, d, m, 0.022)
    for i in range(int(w / 0.28)):
        u = x - w / 2 + 0.14 + i * 0.28
        s(u, y - 0.137, z + h - 0.24, 0.113, 0.026, 0.113, "patch", 0.005, 0, pi / 4)
    for i in range(int(w)):
        s(x - w / 2 + i + 0.5, y - 0.21, z + 0.091, 0.984, 0.44, 0.19, "curb", 0.033)
    for k in [-1, 1]:
        u = x + k * (w * 0.5 - 0.22)
        s(u, y - 0.08, z + h / 2, 0.31, 0.24, h, "lime", 0.028)
        for i in range(3):
            s(
                u,
                y - 0.14,
                z + h - 0.52 - i * 0.16,
                0.45,
                0.44 - i * 0.08,
                0.16,
                "lime",
                0.02,
            )
for x, y in [(-1.45, -8.61), (7.53, -8.61), (-1.39, 9.85)]:
    detail.line(
        [(x, y, 3.54), (x, y - 0.61, 3.54), (x, y - 0.61, 3.15)], 0.024, "steel"
    )
    detail.profile(
        [
            (z, r, r, x, y - 0.61)
            for z, r in [(2.51, 0.044), (2.65, 0.19), (3, 0.19), (3.18, 0.045)]
        ],
        "brass",
        8,
    )
    for z in [2.62, 3.01]:
        detail.rod((x, y - 0.61, z), (x, y - 0.61, z + 0.057), 0.205, "steel", n=8)
    for j in range(8):
        a, b = x + 0.192 * cos(j * pi / 4), y - 0.61 + 0.192 * sin(j * pi / 4)
        detail.rod((a, b, 2.63), (a, b, 3.04), 0.016, "steel")
for x in [-8.34, 8.34]:
    for i in range(14):
        s(x, -19 + i * 0.67, 0.061, 0.33, 0.64, 0.118, "curb", 0.021)


# Painted sector marks
def stencil(x, y, z, scale):
    for k in [-1, 1]:
        s(
            x + k * 0.37 * scale,
            y,
            z,
            0.346 * scale,
            0.025,
            2.16 * scale,
            "ruby",
            0.005,
            0,
            -k * 0.35,
        )
    s(x, y, z - 0.19 * scale, 1.04 * scale, 0.033, 0.324 * scale, "ruby", 0.005)
    for k in [-1, 1]:
        s(
            x + 1.54 * scale,
            y,
            z + k * 0.193 * scale,
            0.23 * scale,
            0.04,
            0.68 * scale,
            "ruby",
            0.005,
            0,
            -k * 0.82,
        )


stencil(0.32, 9.91, 3.51, 1.16)
stencil(-4.62, -8.55, 2.56, 1.27)
stencil(-5, 9.93, 1, 0.69)


def crate(x, y, z, size):
    solid(x, y, z + size / 2, size, size, size, "cedar", 0.027)
    for i in range(4):
        detail.place(x, y, z, i * pi / 2)
        v = -size * 0.5
        for k in [-1, 1]:
            s(k * (size * 0.5 - 0.07), v - 0.04, size / 2, 0.14, 0.085, size, "timber")
            s(
                0,
                v - 0.042,
                size / 2 + k * (size * 0.5 - 0.08),
                size,
                0.09,
                0.16,
                "cedar",
            )
            for j in [-1, 1]:
                detail.oval(
                    k * (size * 0.5 - 0.07),
                    v - 0.095,
                    size / 2 + j * (size * 0.5 - 0.08),
                    0.027,
                    0.014,
                    0.027,
                    "alloy",
                    8,
                )
        s(
            0,
            v - 0.044,
            size / 2,
            0.16,
            0.082,
            (size - 0.24) * 1.38,
            "cedar",
            0.012,
            0,
            0.785,
        )
        for k in [0.25, 0.75]:
            s((k - 0.5) * size, v - 0.013, size / 2, 0.04, 0.036, size, "alloy", 0.004)
    detail.place()


for args in [
    (-1, 2, 0, 1.96),
    (-3.17, 2, 0, 1.86),
    (-2.68, 2, 1.86, 1.6),
    (2, 15, 2, 2),
    (4.26, 15, 2, 2),
    (3, 15, 4, 1.8),
    (-7.9, 17, 2, 1.87),
    (-12, 3, 3.4, 1.94),
    (8, -14, 0, 2.3),
    (-3, -12, 0, 1.65),
    (12, 7, 0, 1.66),
    (12, 9, 0, 1.9),
]:
    crate(*args)
for x, y, z in [(6.7, -11, 0), (-6, 3, 0), (-6.9, 3.6, 0), (-3, 15, 2), (14, 1, -0.72)]:
    colliders.append([x, y, z + 0.58, 0.81, 0.81, 1.16])
    detail.profile(
        [
            (z + h, r, r, x, y)
            for h, r in [
                (0, 0.36),
                (0.02, 0.41),
                (0.06, 0.397),
                (0.59, 0.4),
                (1.12, 0.394),
                (1.16, 0.416),
            ]
        ],
        "rust",
        32,
    )
    for h in [0.08, 0.39, 0.79, 1.15]:
        detail.rod((x, y, z + h - 0.025), (x, y, z + h + 0.025), 0.416, "steel", n=32)

# Long cross: weathered saloon, dented trim, inset wheel hubs
detail.place(8.3, -1.05)
colliders.append([8.3, -1.05, 0.75, 2.06, 4.46, 1.5])
detail.profile(
    [
        (h, w, d, 0, y)
        for h, w, d, y in [
            (0.26, 0.86, 2.1, 0),
            (0.44, 1, 2.26, 0),
            (0.79, 1.03, 2.21, 0),
            (0.94, 0.96, 2.15, 0),
            (0.99, 0.88, 1.96, 0.04),
        ]
    ],
    "enamel",
    32,
    0.24,
)
detail.profile(
    [
        (0.95, 0.956, 1.52, 0, 0.25),
        (1.4, 0.81, 0.921, 0, 0.39),
        (1.53, 0.76, 0.83, 0, 0.39),
    ],
    "glass",
    32,
    0.21,
)
s(0, 0.39, 1.535, 1.56, 1.74, 0.099, "enamel", 0.046)
for k in [-1, 1]:
    for j in [-1, 1]:
        x = k * 0.98
        y = j * 1.42
        for offset, radius, mat in [
            (0, 0.388, "rubber"),
            (0.134, 0.241, "alloy"),
            (0.147, 0.183, "steel"),
            (0.158, 0.1, "rust"),
        ]:
            detail.rod(
                (x - 0.17 * k, y, 0.395), (x + offset * k, y, 0.395), radius, mat, n=32
            )
        detail.line(
            [(k * 0.95, 0.25 + j * 1.47, 0.97), (k * 0.76, 0.39 + j * 0.8, 1.54)],
            0.046,
            "enamel",
        )
        s(
            k * 0.718,
            j * 2.185,
            0.742,
            0.44,
            0.09,
            0.197,
            "ruby" if j == 1 else "patch",
            0.039,
        )
        s(k * 1.026, 0.19 + j * 0.56, 0.84, 0.044, 0.29, 0.05, "alloy")
    detail.rod((k * 0.948, 0.26, 0.95), (k * 0.765, 0.29, 1.54), 0.057, "enamel")
    s(k * 1.066, -0.77, 1.06, 0.263, 0.171, 0.145, "enamel", 0.05)
    s(0, 2.24 * k, 0.433, 2.03, 0.169, 0.188, "steel", 0.044)
    s(0, 2.257 * k, 0.659, 0.68, 0.045, 0.187, "patch")
detail.place()

# Riad skyline and towers
for x, y, z in [(8, 24, 15), (-21, 7, 13), (21, -14, 12)]:
    s(x, y, z / 2, 3.8, 3.8, z, "ochre", 0.06)
    for h in [z - 4.6, z - 1, z]:
        s(x, y, h, 4.21, 4.21, 0.25, "lime")
    for i in range(4):
        detail.place(x, y, z, i * pi / 2)
        for j in [-1, 0, 1]:
            s(j, -1.93, -2.93, 0.6, 0.14, 1.55, "timber")
            detail.oval(j, -1.94, -2.13, 0.3, 0.065, 0.42, "timber")
            s(j, -2, -0.36, 0.71, 0.2, 0.41, "jade")
    detail.place()
    s(x, y, z + 1, 2.1, 2.1, 2, "clay")
    detail.oval(x, y, z + 1.88, 1.18, 1.18, 1.11, "jade", 24)
    detail.rod((x, y, z + 2), (x, y, z + 4.52), 0.074, "brass")
    for j in range(3):
        r = 0.29 - j * 0.07
        detail.oval(x, y, z + 3.22 + j * 0.43, r, r, r, "brass")

for x, y, z, w in [
    (-12, 6, 6.54, 7.7),
    (12, 19, 4.1, 7),
    (-4.45, -8.2, 5.64, 6.6),
    (-4, 19, 6.7, 7),
]:
    for i in range(26):
        s(
            x + w * ((i + 0.5) / 26 - 0.5),
            y - 1,
            z,
            w / 26 + 0.01,
            2.84,
            0.052,
            "canopy" if i % 6 else "patch",
            0.011,
            0.15,
        )
        s(
            x + w * ((i + 0.5) / 26 - 0.5),
            y - 2.37,
            z - 0.34,
            w / 26,
            0.04,
            0.28 + rnd(0, 0.08),
            "canopy" if i % 6 else "patch",
            0.01,
        )
    for k in [-1, 1]:
        detail.rod(
            (x + k * w * 0.475, y, z - 2),
            (x + k * w * 0.475, y - 2.4, z - 0.27),
            0.048,
            "timber",
        )
for j in range(6):
    x, y, h = rnd(-16, -13), rnd(-16, 17), rnd(7.4, 9.4)
    detail.line(
        [(x + i, y + 0.29 * i, h - 1.4 * sin(pi * i / 32)) for i in range(33)],
        0.018,
        "rubber",
    )
for x, y, z in [(14, 4, 4.1), (-13, -6, 6), (13, -19, 4.7)]:
    for i in range(56):
        s(
            x + i * 0.108 - 3,
            y,
            z + i % 2 * 0.036,
            0.113,
            2.1,
            0.04,
            "rust",
            0.006,
            0.17,
            (-1) ** i * 0.36,
        )


def palm(x, y, h):
    for i in range(31):
        z = h * i / 31
        detail.rod(
            (x, y, z),
            (x, y, z + h / 31 + 0.035),
            0.21 + rnd(0.02, 0.057),
            "timber",
            0.194,
        )
    for i in range(26):
        angle = i * 2.4
        detail.place(x, y, h, angle)
        a = i / 26

        def p(t):
            return Vector((t * (2.8 + 1.5 * a), 0, 4 * t * (1 - 0.75 * a) - t * t * 3))

        detail.line([p(j / 12) for j in range(13)], 0.029, "date", 6)
        for k in [-1, 1]:
            for j in range(29):
                t = 0.08 + j * 0.031
                length = (sin(pi * t) ** 0.55) * rnd(0.52, 0.89)
                start = p(t)
                mid = start + Vector((length * 0.36, k * length * 0.48, -0.065))
                tip = start + Vector(
                    (length * 0.75, k * length, -length * rnd(0.49, 0.85))
                )
                edge = Vector((0.066, 0, 0.026))
                detail.append(
                    [start, mid - edge, tip, mid + edge, mid + Vector((0, 0, 0.06))],
                    [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)],
                    random.choice(["leaf", "date"]),
                    smooth=True,
                )
    detail.place()


for args in [
    (-10, 17, 10.4),
    (15, 14, 8.3),
    (-14, -3, 9.7),
    (14, -18, 8),
    (-6, 23, 12),
]:
    palm(*args)
for i in range(570):
    x, y = random.choice([-1, 1]) * rnd(14.67, 15.91), rnd(-19, 19)
    r = rnd(0.026, 0.147)
    detail.oval(
        x, y, -0.72 if x > 10 and -4 < y < 2 else 0, r, r * 0.72, r * 0.54, "stone", 8
    )

# Scatter chips outside the footprints of crates, doorways and curbs.
for x, y, h, w, d, height in colliders:
    base = h - height / 2
    if base > 3.5 or base not in (0, 2, 3.4):
        continue
    for _ in range(min(32, int(5 * (w + d)))):
        k = random.choice([-1, 1])
        spread = 0.12 + random.random() ** 3 * 0.9
        if random.random() < w / (w + d):
            u, v = x + rnd(-0.5, 0.5) * w, y + k * (d / 2 + spread)
        else:
            u, v = x + k * (w / 2 + spread), y + rnd(-0.5, 0.5) * d
        if (
            abs(u) > 15.9
            or abs(v) > 19.8
            or (base == 2 and v < 10)
            or (base == 3.4 and u > -8)
        ):
            continue
        r = 0.012 + random.random() ** 3 * 0.075
        radii = [rnd(0.65, 1.2) * r for i in range(9)]
        detail.loft(
            [
                [
                    (
                        u + radius * size * cos(i * tau / 9),
                        v + 0.72 * radius * size * sin(i * tau / 9),
                        base + z * radius,
                    )
                    for i, radius in enumerate(radii)
                ]
                for size, z in [(1, -0.11), (0.94, 0.22), (0.43, 0.49), (0.21, 0.51)]
            ],
            random.choice(["stone", "curb", "lime"]),
        )

(assets / "models" / "collision.json").write_text(json.dumps(colliders))
building = shell.build("Masonry")
props = detail.build("Courtyard")
bake(building)
export("sector_a_arena")
