"""Pack secondary UVs, bake separate visibility and diffuse bounce passes."""

import numpy as np
from mesh import *


def bake(ob):
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    ob.data.uv_layers.new(name="Lightmap")
    ob.data.uv_layers.active_index = 1
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(
        angle_limit=1.19, island_margin=0.0018, margin_method="FRACTION"
    )
    bpy.ops.object.mode_set(mode="OBJECT")
    scene = optix_scene()
    bake_lightmap(scene, ob)


def optix_scene():
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "GPU"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.refresh_devices()
    for device in prefs.devices:
        device.use = device.type == "OPTIX"
        if device.use:
            print("Baking with", device.name, flush=True)
    assert any(d.use for d in prefs.devices)
    return scene


def costume_occlusion():
    """Store Cycles visibility on the moving assets, including seams and folds."""
    scene = optix_scene()
    scene.cycles.samples = 32
    bpy.ops.object.select_all(action="SELECT")
    for obj in scene.objects:
        obj.data.color_attributes.new(
            name="Visibility", type="FLOAT_COLOR", domain="POINT"
        )
    bpy.ops.object.bake(type="AO", target="VERTEX_COLORS")
    for obj in scene.objects:
        colors = obj.data.color_attributes["Visibility"].data
        rgba = np.empty((len(colors), 4), np.float32)
        colors.foreach_get("color", rgba.ravel())
        rgba[:, :3] = 0.31 + 0.69 * rgba[:, :3]
        # Bake the change of surface normal across adjacent edges into alpha.
        # Only metal shaders sample this channel as a wear/roughness mask.
        edges = np.empty((len(obj.data.edges), 2), np.int32)
        obj.data.edges.foreach_get("vertices", edges.ravel())
        normals = np.empty((len(colors), 3), np.float32)
        obj.data.vertices.foreach_get("normal", normals.ravel())
        bends = np.linalg.norm(normals[edges[:, 0]] - normals[edges[:, 1]], axis=1)
        wear = np.zeros(len(colors), np.float32)
        for index in edges.T:
            np.maximum.at(wear, index, bends)
        rgba[:, 3] = 1 - np.clip((wear - 0.14) * 1.5, 0, 1)
        colors.foreach_set("color", rgba.ravel())


def bake_lightmap(scene, ob):
    scene.world = bpy.data.worlds.new("Sky")
    scene.world.use_nodes = True
    world = scene.world.node_tree
    sky = world.nodes.new("ShaderNodeTexEnvironment")
    sky.image = bpy.data.images.load(str(assets / "textures/goegap_sky.hdr"))
    bg = world.nodes["Background"]
    world.links.new(sky.outputs[0], bg.inputs[0])
    bg.inputs[1].default_value = 0.16
    sun = bpy.data.lights.new("Noon", "SUN")
    sun.energy = 5
    sun.color = (1, 0.83, 0.64)
    light = bpy.data.objects.new("Noon", sun)
    scene.collection.objects.link(light)
    light.rotation_euler = Vector((-0.68, -0.59, 1)).to_track_quat("Z", "Y").to_euler()
    size = 2048
    image = bpy.data.images.new("Bounce", size, size, float_buffer=True)
    image.colorspace_settings.name = "Non-Color"
    nodes = []
    for m in bpy.data.materials:
        if m.name not in palette:
            continue
        tree = m.node_tree
        target = tree.nodes.new("ShaderNodeTexImage")
        target.image = image
        tree.nodes.active = target
        nodes.append((tree, target))
        # Use average albedo for broad diffuse transport.
        tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (
            *(v * 0.51 for v in palette[m.name][1]),
            1,
        )

    def render(kind, passes, samples):
        scene.cycles.samples = samples
        scene.cycles.max_bounces = 3
        bpy.ops.object.bake(
            type=kind, pass_filter=passes, margin=5, uv_layer="Lightmap"
        )
        buf = np.empty(size * size * 4, np.float32)
        image.pixels.foreach_get(buf)
        return buf.reshape((-1, 4))

    ao = render("AO", set(), 12)
    gi = render("DIFFUSE", {"INDIRECT"}, 20)
    gi[:, :3] = np.clip(0.42 * ao[:, :3] * [0.75, 0.83, 1] + 0.34 * gi[:, :3], 0, 1)
    gi[:, 3] = 1
    image.pixels.foreach_set(gi.flatten())
    image.file_format = "WEBP"
    image.filepath_raw = str(assets / "textures/sector_a_lightmap.webp")
    image.save()
    for tree, node in nodes:
        tree.nodes.remove(node)
    ob.data.uv_layers.active_index = 0
    ob.data.uv_layers[0].active_render = True
    scene.world = None
