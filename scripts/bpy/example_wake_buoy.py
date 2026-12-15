"""Bake a 4-frame looping wake buoy sprite for Keg Lords.

Run with Blender in background:
    blender --background --python scripts/bpy/example_wake_buoy.py

The GitHub Action sets KEG_SPRITE_FRAMES_DIR to a temporary folder. Without
that variable, frames are written to:
    assets/sprites/baked/example_wake_buoy/frames/
"""

import math
import os
import sys
import traceback
from pathlib import Path

import bpy
from mathutils import Vector

SLUG = "example_wake_buoy"
FRAME_COUNT = 4
CELL_SIZE = 64
TAU = math.tau

REPO_ROOT = Path(__file__).resolve().parents[2]
FRAMES_DIR = Path(
    os.environ.get(
        "KEG_SPRITE_FRAMES_DIR",
        str(REPO_ROOT / "assets" / "sprites" / "baked" / SLUG / "frames"),
    )
)

# Locked isometric-style projection: 45 degrees in azimuth and about 35.264
# degrees in elevation. The camera is never moved or re-framed per frame.
CAMERA_TARGET = Vector((0.0, 0.0, 0.55))
CAMERA_OFFSET = Vector((6.0, -6.0, 6.0))
ORTHO_SCALE = 3.0

# Cel shading is driven by the surface normal dotted with this fixed world
# light direction. Every material uses the same light so frames stay consistent.
LIGHT_DIR = Vector((-0.25, -0.65, 0.72)).normalized()

INK = "#14100d"
BRASS = ("#7c5525", "#d4a84f", "#f4d78a")
BONE = ("#9c8b6d", "#efe3c6", "#fff7e3")
STEEL = ("#56626c", "#9aa7b2", "#d7e0e6")
TEAL = ("#1e4d5c", "#3d7f86", "#6fb4b5")
FOAM = ("#8fa9a6", "#cfe6e2", "#f3fbf6")


def linear_rgb(hex_color):
    """Convert an sRGB hex color to a linear RGBA tuple for Blender shaders."""
    value = hex_color.lstrip("#")
    channels = [int(value[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
    linear = [
        c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
        for c in channels
    ]
    return (linear[0], linear[1], linear[2], 1.0)


def make_toon_material(name, palette):
    """Build a flat 3-band cel/toon material using an emission shader."""
    shade_hex, base_hex, highlight_hex = palette
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    out.location = (620, 0)

    emission = nodes.new("ShaderNodeEmission")
    emission.location = (400, 0)
    emission.inputs["Strength"].default_value = 1.0

    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.location = (140, 0)
    ramp.color_ramp.interpolation = "CONSTANT"
    elements = ramp.color_ramp.elements
    elements[0].position = 0.0
    elements[0].color = linear_rgb(shade_hex)
    elements[1].position = 0.82
    elements[1].color = linear_rgb(highlight_hex)
    mid = elements.new(0.52)
    mid.color = linear_rgb(base_hex)

    geo = nodes.new("ShaderNodeNewGeometry")
    geo.location = (-320, -80)

    dot = nodes.new("ShaderNodeVectorMath")
    dot.location = (-90, -80)
    dot.operation = "DOT_PRODUCT"
    dot.inputs[1].default_value = LIGHT_DIR[:]

    remap = nodes.new("ShaderNodeMath")
    remap.location = (0, -220)
    remap.operation = "MULTIPLY_ADD"
    remap.inputs[1].default_value = 0.5
    remap.inputs[2].default_value = 0.5
    remap.use_clamp = True

    links.new(geo.outputs["Normal"], dot.inputs[0])
    links.new(dot.outputs["Value"], remap.inputs[0])
    links.new(remap.outputs[0], ramp.inputs[0])
    links.new(ramp.outputs["Color"], emission.inputs["Color"])
    links.new(emission.outputs[0], out.inputs["Surface"])

    mat.diffuse_color = linear_rgb(base_hex)
    return mat


def configure_render(scene):
    """Use deterministic Cycles CPU rendering with transparent 64x64 PNG cells."""
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 32
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.use_denoising = False
    scene.cycles.seed = 0
    scene.cycles.use_animated_seed = False

    scene.render.resolution_x = CELL_SIZE
    scene.render.resolution_y = CELL_SIZE
    scene.render.resolution_percentage = 100
    scene.render.pixel_aspect_x = 1.0
    scene.render.pixel_aspect_y = 1.0
    scene.render.film_transparent = True
    scene.render.use_file_extension = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.color_depth = "8"
    scene.render.image_settings.compression = 90

    scene.render.fps = 8
    scene.render.fps_base = 1.0
    scene.frame_start = 1
    scene.frame_end = FRAME_COUNT

    scene.display_settings.display_device = "sRGB"
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.0
    scene.view_settings.gamma = 1.0


def configure_outlines(scene):
    """Add crisp 1.15 px Freestyle ink silhouettes around the cel-shaded shapes."""
    scene.render.use_freestyle = True
    scene.render.line_thickness_mode = "ABSOLUTE"
    scene.render.line_thickness = 1.15

    view_layer = scene.view_layers[0]
    view_layer.use_freestyle = True
    fs = view_layer.freestyle_settings
    fs.mode = "EDITOR"
    fs.crease_angle = math.radians(140.0)

    lineset = fs.linesets[0] if len(fs.linesets) else fs.linesets.new("InkOutline")
    lineset.name = "InkOutline"
    lineset.select_by_visibility = True
    lineset.visibility = "VISIBLE"
    lineset.select_by_edge_types = True
    lineset.select_silhouette = True
    lineset.select_border = True
    lineset.select_crease = True
    lineset.select_external_contour = True
    lineset.select_edge_mark = False
    lineset.select_material_boundary = False

    # Keep ink on the hard-surface buoy only. Wake FX are bright 2D-style
    # water marks, so heavy silhouette lines would swallow their thin shapes.
    wake_collection = bpy.data.collections.get("WakeFX")
    if wake_collection is not None:
        lineset.select_by_collection = True
        lineset.collection = wake_collection
        lineset.collection_negation = "EXCLUSIVE"

    style = lineset.linestyle
    if style is None:
        style = bpy.data.linestyles.new("InkLineStyle")
        lineset.linestyle = style
    style.color = linear_rgb(INK)[:3]
    style.alpha = 1.0
    style.thickness = 1.15
    style.thickness_position = "CENTER"
    style.caps = "ROUND"


def build_world():
    world = bpy.data.worlds.new("SpriteWorld")
    world.use_nodes = True
    background = world.node_tree.nodes.get("Background")
    if background:
        background.inputs["Color"].default_value = (0.0, 0.0, 0.0, 1.0)
        background.inputs["Strength"].default_value = 0.0
    bpy.context.scene.world = world


def build_camera(scene):
    """Create the single locked orthographic camera shared by every frame."""
    cam_data = bpy.data.cameras.new("KegLords_IsoOrtho")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = ORTHO_SCALE
    cam_data.clip_start = 0.1
    cam_data.clip_end = 100.0

    cam = bpy.data.objects.new("LockedOrthoCamera", cam_data)
    scene.collection.objects.link(cam)
    cam.location = CAMERA_TARGET + CAMERA_OFFSET
    direction = CAMERA_TARGET - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    cam.lock_location = (True, True, True)
    cam.lock_rotation = (True, True, True)
    cam.lock_scale = (True, True, True)

    scene.camera = cam
    return cam


def finish_object(obj, name, material, parent):
    obj.name = name
    obj.data.materials.append(material)
    for poly in obj.data.polygons:
        poly.use_smooth = True
    if parent is not None:
        obj.parent = parent
    return obj


def make_empty(name):
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_size = 0.25
    bpy.context.scene.collection.objects.link(obj)
    return obj


def add_cylinder(name, radius, depth, z, material, parent, vertices=20):
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=vertices,
        radius=radius,
        depth=depth,
        location=(0.0, 0.0, z),
    )
    return finish_object(bpy.context.active_object, name, material, parent)


def add_cone(name, radius_bottom, radius_top, depth, z, material, parent):
    bpy.ops.mesh.primitive_cone_add(
        vertices=20,
        radius1=radius_bottom,
        radius2=radius_top,
        depth=depth,
        location=(0.0, 0.0, z),
    )
    return finish_object(bpy.context.active_object, name, material, parent)


def add_sphere(name, radius, z, material, parent, segments=16, rings=8):
    bpy.ops.mesh.primitive_uv_sphere_add(
        segments=segments,
        ring_count=rings,
        radius=radius,
        location=(0.0, 0.0, z),
    )
    return finish_object(bpy.context.active_object, name, material, parent)


def add_torus(name, major_radius, minor_radius, z, material, parent, scale=None):
    bpy.ops.mesh.primitive_torus_add(
        major_segments=36,
        minor_segments=8,
        major_radius=major_radius,
        minor_radius=minor_radius,
        location=(0.0, 0.0, z),
    )
    obj = bpy.context.active_object
    if scale is not None:
        obj.scale = scale
    return finish_object(obj, name, material, parent)


def build_buoy(materials):
    """Build the 3-part modular buoy: float, body, and equipment/lantern."""
    root = make_empty("BuoyRoot")

    add_torus("BuoyFloat", 0.48, 0.17, 0.14, materials["steel"], root)
    add_cylinder("BuoyPedestal", 0.32, 0.12, 0.24, materials["steel"], root, vertices=16)
    add_cone("BuoyBody", 0.40, 0.26, 0.82, 0.64, materials["brass"], root)
    add_cylinder("BuoyBelt", 0.355, 0.13, 0.64, materials["bone"], root, vertices=20)
    add_cylinder("BuoyShoulder", 0.28, 0.08, 1.07, materials["steel"], root, vertices=16)
    add_cylinder("LanternGlass", 0.15, 0.26, 1.24, materials["bone"], root, vertices=16)
    add_cone("LanternRoof", 0.24, 0.035, 0.18, 1.45, materials["steel"], root)
    add_sphere("LanternFinial", 0.055, 1.56, materials["brass"], root, segments=12, rings=6)

    return root


def move_to_collection(obj, collection):
    for current in list(obj.users_collection):
        current.objects.unlink(obj)
    collection.objects.link(obj)


def build_wake(materials, wake_collection):
    """Build two breathing wake rings and four orbiting foam caps."""
    ring_inner = add_torus("WakeRingInner", 0.92, 0.055, 0.02, materials["teal"], None)
    ring_outer = add_torus("WakeRingOuter", 1.22, 0.058, 0.02, materials["foam"], None)
    move_to_collection(ring_inner, wake_collection)
    move_to_collection(ring_outer, wake_collection)

    foam_root = make_empty("WakeFoamRoot")
    cap_sizes = (1.0, 0.72, 0.9, 0.62)
    for index, size in enumerate(cap_sizes):
        angle = TAU * index / len(cap_sizes)
        bpy.ops.mesh.primitive_uv_sphere_add(
            segments=12,
            ring_count=6,
            radius=1.0,
            location=(math.cos(angle) * 1.07, math.sin(angle) * 1.07, 0.06),
        )
        cap = bpy.context.active_object
        cap.scale = (0.17 * size, 0.08 * size, 0.04)
        finish_object(cap, "FoamCap%d" % (index + 1), materials["foam"], foam_root)
        move_to_collection(cap, wake_collection)

    return foam_root, ring_inner, ring_outer


def pose_frame(index, buoy_root, foam_root, ring_inner, ring_outer):
    """Pose one frame of the seamless 4-frame loop (phase advances by 90 degrees)."""
    phase = TAU * index / FRAME_COUNT
    buoy_root.location = (0.0, 0.0, 0.045 * math.sin(phase))
    buoy_root.rotation_euler = (
        math.radians(3.5) * math.cos(phase + math.pi),
        math.radians(3.5) * math.sin(phase + math.pi),
        0.0,
    )
    foam_root.rotation_euler = (0.0, 0.0, phase)
    breathe = math.cos(phase)
    inner_scale = 1.0 + 0.035 * breathe
    outer_scale = 1.0 - 0.035 * breathe
    ring_inner.scale = (inner_scale, inner_scale, 1.0)
    ring_outer.scale = (outer_scale, outer_scale, 1.0)


def render_frames(scene, buoy_root, foam_root, ring_inner, ring_outer):
    FRAMES_DIR.mkdir(parents=True, exist_ok=True)
    for stale in FRAMES_DIR.glob("frame_*.png"):
        stale.unlink()

    for index in range(FRAME_COUNT):
        pose_frame(index, buoy_root, foam_root, ring_inner, ring_outer)
        scene.frame_set(index + 1)
        bpy.context.view_layer.update()
        scene.render.filepath = str(FRAMES_DIR / ("frame_%03d.png" % index))
        bpy.ops.render.render(write_still=True)
        print("[%s] rendered frame %d/%d" % (SLUG, index + 1, FRAME_COUNT))


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = "KegLordsSpriteBake"

    configure_render(scene)
    build_world()
    build_camera(scene)

    wake_collection = bpy.data.collections.new("WakeFX")
    scene.collection.children.link(wake_collection)

    materials = {
        "brass": make_toon_material("Toon_Brass", BRASS),
        "bone": make_toon_material("Toon_Bone", BONE),
        "steel": make_toon_material("Toon_Steel", STEEL),
        "teal": make_toon_material("Toon_WakeTeal", TEAL),
        "foam": make_toon_material("Toon_WakeFoam", FOAM),
    }

    buoy_root = build_buoy(materials)
    foam_root, ring_inner, ring_outer = build_wake(materials, wake_collection)
    configure_outlines(scene)
    render_frames(scene, buoy_root, foam_root, ring_inner, ring_outer)

    written = sorted(FRAMES_DIR.glob("frame_*.png"))
    if len(written) != FRAME_COUNT:
        raise RuntimeError("Expected %d frames, found %d" % (FRAME_COUNT, len(written)))
    print(
        "[%s] wrote %d frames at %dx%d to %s"
        % (SLUG, len(written), CELL_SIZE, CELL_SIZE, FRAMES_DIR)
    )


if __name__ == "__main__":
    try:
        main()
    except Exception:
        traceback.print_exc()
        try:
            for partial in FRAMES_DIR.glob("frame_*.png"):
                partial.unlink()
        except OSError:
            pass
        sys.stdout.flush()
        sys.stderr.flush()
        os._exit(1)
