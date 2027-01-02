"""Does everything work that a character needs? A human figure with skeleton and weights, a modifier, a baked picture, six looks at him,
GLB out and in again. Half a minute. python check.py FOLDER: where the pictures and files go."""
import json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import human, views

D = os.path.join(os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else "check-character"), "")
os.makedirs(D, exist_ok=True)
start, out = time.time(), {"blender": bpy.app.version_string}
bpy.ops.wm.read_factory_settings(use_empty=True)

v = human.metres(human.shape(human.man(muscle=0.5, ideal=0.5)))
v[:, 2] -= v[:13380, 2].min()
body, rig = human.build(v)
out["tall"], out["faces"], out["bones"] = round(float(v[:13380, 2].max()), 2), len(body.data.polygons), len(rig.data.bones)

# A modifier that is carried out, and light and dark places baked into a picture.
bpy.context.view_layer.objects.active = body
body.modifiers.new("soft", "SMOOTH").iterations = 1
bpy.ops.object.modifier_apply(modifier="soft")
skin = views.matte("skin", (168, 132, 108))
body.data.materials.append(skin)
views.studio(10)
rig.hide_render = True
picture = bpy.data.images.new("light", 256, 256)
node = skin.node_tree.nodes.new("ShaderNodeTexImage")
node.image = picture
skin.node_tree.nodes.active = node
bpy.ops.object.select_all(action="DESELECT")
body.select_set(True)
bpy.context.scene.cycles.samples = 4
t = time.time()
bpy.ops.object.bake(type="AO", margin=4)
picture.filepath_raw, picture.file_format = D + "light.png", "PNG"
picture.save()
out["bake_sec"] = round(time.time() - t, 1)

bpy.context.scene.cycles.samples = 10
t = time.time()
views.sheet(D + "sheet.png", cell=(180, 276))
out["six_looks_sec"] = round(time.time() - t, 1)

bpy.ops.wm.save_as_mainfile(filepath=D + "check.blend")
bpy.ops.object.select_all(action="DESELECT")
for o in (body, rig):
    o.select_set(True)
rig.hide_render = False
bpy.ops.export_scene.gltf(filepath=D + "check.glb", export_format="GLB", use_selection=True, export_skins=True)
out["glb_kb"] = os.path.getsize(D + "check.glb") // 1024
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=D + "check.glb")
back = [o for o in bpy.data.objects if o.type == "MESH" and len(o.data.polygons) > 100]
out["read_back"] = [(o.name, len(o.data.polygons), len(o.vertex_groups)) for o in back]
out["sec"] = round(time.time() - start, 1)
good = len(back) == 1 and out["bones"] == 53 and len(back[0].vertex_groups) > 40
print(("ALL GOOD " if good else "SOMETHING IS WRONG ") + json.dumps(out))
sys.exit(0 if good else 1)
