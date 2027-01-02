"""Six looks at the same figure, always the same ones: front, back, side, at 45 degrees, the face from near, and as the camera of the game sees him. One sheet.
   sheet(path, objs): objs: what is looked at (everything else stays visible as well). look(path, view): a single one."""
import math, os
import bpy
from mathutils import Vector

# name: (turn around him in degrees, how high the camera stands over the middle in degrees, middle in metres, height of the picture in metres, lens angle)
VIEWS = {"front": (0, 2, 0.92, 2.02, 14), "back": (180, 2, 0.92, 2.02, 14), "side": (90, 2, 0.92, 2.02, 14), "half": (45, 6, 0.92, 2.02, 14), "face": (26, 2, 1.665, 0.36, 14), "game": (35.5, 52, 0.95, 2.7, 30),
         "face0": (0, 1, 1.665, 0.36, 14), "face90": (90, 1, 1.665, 0.36, 14), "hands": (28, 8, 0.93, 0.75, 14), "feet": (38, 14, 0.14, 0.62, 14), "chest": (30, 6, 1.30, 0.75, 14), "behind": (212, 8, 1.25, 1.0, 14), "legs": (35, 5, 0.52, 1.1, 14)}


def studio(samples=24, clay=False):
    """Soft light from the left, a cool one from behind, a grey room. Call it once for each file."""
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 4
    sc.render.threads_mode = "FIXED"
    sc.render.threads = int(os.environ.get("THREADS", "3"))
    sc.view_settings.view_transform = "AgX" if not clay else "Standard"
    for o in [o for o in bpy.data.objects if o.name.startswith("studio")]:
        bpy.data.objects.remove(o, do_unlink=True)
    w = bpy.data.worlds.get("studio") or bpy.data.worlds.new("studio")
    sc.world = w
    w.color = (0.20, 0.21, 0.225)
    for n, kind, e, size, at, col in (("key", "AREA", 190, 2.2, (-2.6, -3.2, 3.6), (1, 0.95, 0.88)), ("fill", "AREA", 60, 3.0, (3.4, -2.4, 1.6), (0.82, 0.9, 1)), ("rim", "AREA", 170, 1.6, (1.8, 3.2, 3.2), (0.86, 0.94, 1))):
        l = bpy.data.lights.new("studio " + n, kind)
        l.energy, l.size, l.color = e, size, col
        o = bpy.data.objects.new("studio " + n, l)
        o.location = at
        o.rotation_euler = (Vector((0, 0, 1)) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
        sc.collection.objects.link(o)
    me = bpy.data.meshes.new("studio floor")
    me.from_pydata([(-9, -9, 0), (9, -9, 0), (9, 9, 0), (-9, 9, 0)], [], [(0, 1, 2, 3)])
    f = bpy.data.objects.new("studio floor", me)
    m = bpy.data.materials.new("studio floor")
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.19, 0.19, 0.185, 1)
    b.inputs["Roughness"].default_value = 0.95
    me.materials.append(m)
    sc.collection.objects.link(f)
    c = bpy.data.cameras.new("studio camera")
    o = bpy.data.objects.new("studio camera", c)
    sc.collection.objects.link(o)
    sc.camera = o
    return o


def aim(view, width, height):
    turn, up, mid, tall, lens = VIEWS[view]
    c = bpy.data.objects["studio camera"]
    c.data.sensor_fit = "VERTICAL"
    c.data.angle = math.radians(lens)
    far = tall / 2 / math.tan(math.radians(lens) / 2)
    a, b = math.radians(turn), math.radians(up)
    # He looks along -y: that is where "front" stands. Positive turns go round to his left hand.
    at = Vector((math.sin(a) * math.cos(b), -math.cos(a) * math.cos(b), math.sin(b))) * far + Vector((0, 0, mid))
    c.location = at
    c.rotation_euler = (Vector((0, 0, mid)) - at).to_track_quat("-Z", "Y").to_euler()
    r = bpy.context.scene.render
    r.resolution_x, r.resolution_y, r.resolution_percentage = width, height, 100


def look(path, view="half", width=520, height=700):
    aim(view, width, height)
    r = bpy.context.scene.render
    r.filepath = path
    r.image_settings.file_format = "PNG"
    bpy.ops.render.render(write_still=True)
    return path


def sheet(path, views=("front", "half", "side", "back", "face", "game"), cell=(420, 640), cols=6, text=""):
    from PIL import Image, ImageDraw
    tmp = [look(path + "." + v + ".png", v, *cell) for v in views]
    rows = math.ceil(len(tmp) / cols)
    s = Image.new("RGB", (cell[0] * cols, cell[1] * rows), (20, 22, 24))
    for i, t in enumerate(tmp):
        s.paste(Image.open(t).convert("RGB"), ((i % cols) * cell[0], (i // cols) * cell[1]))
        os.replace(t, os.path.splitext(path)[0] + "_" + views[i] + ".png") if os.environ.get("KEEP") else os.unlink(t)
    d = ImageDraw.Draw(s)
    for i, v in enumerate(views):
        d.text(((i % cols) * cell[0] + 8, (i // cols) * cell[1] + 6), v + ("  " + text if not i else ""), fill=(235, 235, 225))
    s.save(path)
    return path


def matte(name, rgb, rough=0.85, **more):
    """A plain material. rgb as on the screen, 0..255."""
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*[((c / 255 + 0.055) / 1.055) ** 2.4 if c > 10 else c / 255 / 12.92 for c in rgb], 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Specular IOR Level"].default_value = more.get("spec", 0.25)
    return m
