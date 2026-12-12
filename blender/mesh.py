"""Procedural mesh helpers. Coordinates in metres: east, north, up."""

from math import sin, cos, pi, tau, sqrt
from pathlib import Path
from collections import defaultdict
import struct, json
import bpy
from mathutils import Vector, Matrix

assets = Path(__file__).resolve().parents[1] / "public" / "assets"
palette = {}


# tint in linear space, texture repeat length, metalness, roughness
def paint(name, source, tint, scale=3, metal=0, rough=1):
    palette[name] = (source, tint, scale, metal, rough)


paint("ochre", "yellow_plaster", (1, 0.78, 0.62), 4)
paint("lime", "yellow_plaster", (1, 1, 1), 5)
paint("clay", "yellow_plaster", (1, 0.68, 0.5), 3.2)
paint("curb", "worn_cracked_plaster", (0.88, 0.76, 0.64), 1.3)
paint("stone", "large_sandstone_blocks", (1, 0.91, 0.73), 3)
paint("sand", "cobblestone_floor_08", (1, 0.84, 0.64), 3)
paint("cedar", "wood_planks_dirt", (1, 0.84, 0.64), 1.9)
paint("timber", "wood_planks_dirt", (0.35, 0.32, 0.29), 2)
paint("jade", "wood_planks_dirt", (0.09, 0.49, 0.5), 1.7)
paint("walnut", "dark_wood", (0.87, 0.83, 0.84), 0.45)
paint("rust", "rusty_metal_02", (0.32, 0.19, 0.13), 1.8, 0.45)
paint("steel", "metal_plate_02", (0.17, 0.20, 0.25), 0.52, 0.79, 0.72)
paint("alloy", "metal_plate_02", (0.48, 0.55, 0.68), 0.65, 0.82, 0.57)
paint("deck", "metal_plate", (0.55, 0.58, 0.58), 1, 0.53)
paint("brass", "rusty_metal_02", (0.72, 0.46, 0.2), 0.35, 0.77, 0.55)
paint("ruby", "yellow_plaster", (0.61, 0.072, 0.036), 1)
paint("canopy", "denim_fabric_04", (1, 0.24, 0.12), 1)
paint("leaf", "yellow_plaster", (0.16, 0.36, 0.095), 0.9)
paint("date", "yellow_plaster", (0.36, 0.52, 0.15), 0.9)
paint("glass", "metal_plate_02", (0.14, 0.22, 0.26), 2, 0.64, 0.15)
paint("enamel", "metal_plate_02", (0.38, 0.57, 0.61), 3.6, 0.4)
paint("rubber", "brown_leather", (0.08, 0.19, 0.36), 0.36)
paint("glove", "brown_leather", (0.16, 0.36, 0.59), 0.30)
paint("weave", "denim_fabric_04", (0.23, 0.16, 0.095), 0.3)
paint("navy", "denim_fabric_04", (0.32, 0.24, 0.17), 0.55)
paint("canvas", "denim_fabric_04", (0.52, 0.4, 0.22), 0.21)
paint("ballistic", "denim_fabric_06", (1, 0.85, 0.52), 0.165)
paint("hide", "fabric_leather_01", (0.19, 0.36, 0.41), 0.31, 0, 0.82)
paint("binding", "brown_leather", (0.5, 0.83, 0.84), 0.14)
paint("twill", "denim_fabric_04", (0.47, 0.31, 0.15), 0.32)
paint("khaki", "denim_fabric_04", (1, 0.59, 0.245), 0.51)
paint("olive", "yellow_plaster", (0.26, 0.30, 0.25), 0.52)
paint("tan", "brown_leather", (0.9, 1, 1), 0.45)
paint("patch", "yellow_plaster", (0.76, 0.69, 0.51), 0.31)


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    source, tint, _, metal, rough = palette[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    node = m.node_tree.nodes.get("Principled BSDF")
    node.inputs["Base Color"].default_value = (*tint, 1)
    node.inputs["Metallic"].default_value = metal
    node.inputs["Roughness"].default_value = rough
    return m


class Mesh:
    def __init__(self):
        self.groups = defaultdict(lambda: ([], [], []))
        self.matrix = Matrix.Identity(4)

    def place(self, x=0, y=0, z=0, angle=0):
        self.matrix = Matrix.Translation((x, y, z)) @ Matrix.Rotation(angle, 4, "Z")

    def append(self, vertices, faces, mat, bevel=0, smooth=False, subdiv=0):
        verts, polys, colors = self.groups[bevel, smooth, subdiv]
        start = len(verts)
        verts.extend(self.matrix @ Vector(v) for v in vertices)
        polys.extend([start + i for i in face] for face in faces)
        colors.extend([mat] * len(faces))

    def loft(self, rings, mat, smooth=True, bevel=0, caps=True, subdiv=0):
        n = len(rings[0])
        faces = []
        for row in range(len(rings) - 1):
            for j in range(n):
                i = row * n + j
                k = row * n + (j + 1) % n
                faces.append((i, k, k + n, i + n))
        if caps:
            faces.extend(
                [
                    list(reversed(range(n))),
                    list(range((len(rings) - 1) * n, len(rings) * n)),
                ]
            )
        self.append([v for r in rings for v in r], faces, mat, bevel, smooth, subdiv)

    def profile(self, rows, mat, n=24, power=1, axis="Z", bevel=0):
        # Rows: axial position, lateral and depth radii, two centre offsets.
        def curve(v):
            return abs(v) ** power * (-1 if v < 0 else 1)

        rings = []
        for d, a, b, x, y in rows:
            ring = []
            for i in range(n):
                t = i * tau / n
                u = x + a * curve(cos(t))
                v = y + b * curve(sin(t))
                ring.append((u, v, d) if axis == "Z" else (u, d, -v))
            rings.append(ring)
        self.loft(rings, mat, True, bevel)

    def slab(self, x, y, z, w, d, h, mat, b=0.015, tilt=0, roll=0, turn=0):
        rot = (
            Matrix.Rotation(turn, 3, "Z")
            @ Matrix.Rotation(tilt, 3, "X")
            @ Matrix.Rotation(roll, 3, "Y")
        )
        self.loft(
            [
                [
                    Vector((x, y, z)) + rot @ Vector((i * w / 2, j * d / 2, k * h / 2))
                    for i, j in [(-1, -1), (1, -1), (1, 1), (-1, 1)]
                ]
                for k in (-1, 1)
            ],
            mat,
            False,
            b,
        )

    def oval(self, x, y, z, a, b, c, mat, n=16):
        self.profile(
            [
                (z + c * sin(t), a * cos(t), b * cos(t), x, y)
                for t in [i * 3.1 / n for i in range(-n // 2, n // 2 + 1)]
            ],
            mat,
            n,
        )

    def rod(self, start, end, r, mat, r2=None, n=12):
        v = (Vector(end) - Vector(start)).normalized()
        u = v.orthogonal().normalized()
        w = v.cross(u)
        self.loft(
            [
                [
                    Vector(center)
                    + radius * (u * cos(t * tau / n) + w * sin(t * tau / n))
                    for t in range(n)
                ]
                for center, radius in [(start, r), (end, r if r2 is None else r2)]
            ],
            mat,
        )

    def line(self, points, r, mat, n=8):
        for a, b in zip(points, points[1:]):
            self.rod(a, b, r, mat, n=n)

    def build(self, name):
        bpy.ops.object.select_all(action="DESELECT")
        objs = []
        for (bevel, smooth, subdiv), (verts, faces, colors) in self.groups.items():
            mesh = bpy.data.meshes.new(name)
            mesh.from_pydata(verts, [], faces)
            mesh.update()
            keys = list(dict.fromkeys(colors))
            for m in keys:
                mesh.materials.append(material(m))
            for p, m in zip(mesh.polygons, colors):
                p.material_index = keys.index(m)
                p.use_smooth = smooth or bevel > 0
            ob = bpy.data.objects.new(name, mesh)
            bpy.context.collection.objects.link(ob)
            bpy.context.view_layer.objects.active = ob
            if subdiv:
                mod = ob.modifiers.new("Cloth folds", "SUBSURF")
                mod.levels = subdiv
                bpy.ops.object.modifier_apply(modifier=mod.name)
                mesh = ob.data
            if bevel:
                mod = ob.modifiers.new("Edge wear", "BEVEL")
                mod.width = bevel
                mod.segments = 3
                mod.harden_normals = True
                mesh.set_sharp_from_angle(angle=0.65)
                bpy.ops.object.modifier_apply(modifier=mod.name)
                mod = ob.modifiers.new("Weighted", "WEIGHTED_NORMAL")
                mod.keep_sharp = True
                bpy.ops.object.modifier_apply(modifier=mod.name)
            elif smooth:
                mesh.set_sharp_from_angle(angle=1.1)
            ob.select_set(True)
            objs.append(ob)
        bpy.ops.object.join()
        obj = bpy.context.object
        obj.name = name
        mesh = obj.data
        uv = mesh.uv_layers.new(name="Stone")
        for p in mesh.polygons:
            axis = max(range(3), key=lambda i: abs(p.normal[i]))
            size = palette[mesh.materials[p.material_index].name][2]
            for i in p.loop_indices:
                x, y, z = mesh.vertices[mesh.loops[i].vertex_index].co
                uv.data[i].uv = (
                    (y if axis == 0 else x) / size,
                    (y if axis == 2 else z) / size,
                )
        return obj


def export(name):
    path = assets / "models" / (name + ".glb")
    bpy.ops.export_scene.gltf(
        filepath=str(path),
        export_format="GLB",
        export_draco_mesh_compression_enable=True,
        export_draco_position_quantization=16,
        export_draco_texcoord_quantization=16,
        export_draco_normal_quantization=12,
        export_vertex_color="ACTIVE",
        export_materials="EXPORT",
        export_cameras=False,
        export_lights=False,
    )
    # Point the GLBs at shared PBR maps instead of shipping duplicate binaries.
    raw = path.read_bytes()
    end = 20 + struct.unpack_from("<I", raw, 12)[0]
    doc = json.loads(raw[20:end])
    refs = []

    def ref(source, channel):
        uri = f"../textures/{source}_{channel}.jpg"
        if uri not in refs:
            refs.append(uri)
        return {"index": refs.index(uri)}

    for m in doc["materials"]:
        source, tint, _, metal, rough = palette[m["name"]]
        pbr = m.setdefault("pbrMetallicRoughness", {})
        pbr.update(
            baseColorTexture=ref(source, "base"),
            metallicRoughnessTexture=ref(source, "rough"),
            baseColorFactor=[*tint, 1],
            roughnessFactor=rough,
            metallicFactor=metal,
        )
        m["normalTexture"] = dict(
            **ref(source, "normal"), scale=0.72 if metal < 0.4 else 0.21
        )
    doc["images"] = [{"uri": uri} for uri in refs]
    doc["textures"] = [{"source": i} for i in range(len(refs))]
    data = json.dumps(doc, separators=(",", ":")).encode()
    data += b" " * (-len(data) % 4)
    chunk = struct.pack("<I4s", len(data), b"JSON") + data + raw[end:]
    path.write_bytes(struct.pack("<4sII", b"glTF", 2, 12 + len(chunk)) + chunk)
    print("EXPORTED", name, len(chunk))
