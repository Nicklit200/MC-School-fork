"""A human figure out of the CC0 data of MakeHuman (base mesh, targets, skeleton, weights), without any of its program code.
   load(): the bare data. shape(): corners after any mixture of targets. build(): a Blender object with UVs, skeleton and weights.
   Metres, z up, he looks along -y. setup.sh has put the data where DATA says; HUMAN_DATA names another place."""
import gzip, json, os
import numpy as np

DATA = os.environ.get("HUMAN_DATA", "/opt/blender/mpfb/src/mpfb/data/")
_cache = {}


def load():
    if "base" in _cache:
        return _cache["base"]
    v, vt, faces, groups, g = [], [], [], {}, None
    for l in open(DATA + "3dobjs/base.obj"):
        p = l.split()
        if not p:
            continue
        if p[0] == "v":
            v.append([float(x) for x in p[1:4]])
        elif p[0] == "vt":
            vt.append([float(x) for x in p[1:3]])
        elif p[0] == "g":
            g = p[1]
            groups.setdefault(g, [])
        elif p[0] == "f":
            q = [c.split("/") for c in p[1:]]
            groups[g].append(len(faces))
            faces.append(([int(c[0]) - 1 for c in q], [int(c[1]) - 1 for c in q if len(c) > 1 and c[1]]))
    _cache["base"] = (np.array(v), np.array(vt), faces, groups)
    return _cache["base"]


def target(name):
    """name: path below targets/ without .target.gz. Returns (indices, offsets)."""
    if name not in _cache:
        i, d = [], []
        with gzip.open(DATA + "targets/" + name + ".target.gz", "rt") as f:
            for l in f:
                p = l.split()
                if len(p) >= 4 and not p[0].startswith("#"):
                    i.append(int(p[0]))
                    d.append([float(x) for x in p[1:4]])
        _cache[name] = (np.array(i, dtype=int), np.array(d, dtype=float).reshape(-1, 3))
    return _cache[name]


def shape(mix):
    """mix: {target: how much}. 'l-' targets are mirrored onto the right side by themselves when written as '*-'."""
    v = load()[0].copy()
    for name, k in mix.items():
        names = [name.replace("/*-", "/l-"), name.replace("/*-", "/r-")] if "/*-" in name else [name]
        for n in names:
            i, d = target(n)
            v[i] += d * k
    return v


def man(muscle=0.5, weight=0.0, ideal=0.5, tall=0.0):
    """The large features of a young man. muscle 0..1: from average to very strong. weight -1..1. ideal 0..1. tall -1..1."""
    mix = {"macrodetails/caucasian-male-young": 1.0}
    w = {"averageweight": 1 - abs(weight), "maxweight" if weight > 0 else "minweight": abs(weight)}
    for m, a in (("averagemuscle", 1 - muscle), ("maxmuscle", muscle)):
        for q, b in w.items():
            if a * b > 1e-4:
                mix[f"macrodetails/universal-male-young-{m}-{q}"] = a * b
                mix[f"macrodetails/proportions/male-young-{m}-{q}-idealproportions"] = a * b * ideal
                if tall:
                    mix[f"macrodetails/height/male-young-{m}-{q}-{'max' if tall > 0 else 'min'}height"] = a * b * abs(tall)
    return mix


def metres(v):
    """From their units and axes to ours."""
    return np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1) * 0.1


def joints(v, rig="game_engine"):
    """v: corners in metres. Returns {bone: (head, tail, parent, roll)}."""
    groups = json.load(open(DATA + "mesh_metadata/basemesh_vertex_groups.json"))
    bones = json.load(open(DATA + f"rigs/standard/rig.{rig}.json"))

    def at(e):
        s = e["strategy"]
        if s == "CUBE":
            a, b = groups[e["cube_name"]][0]
            return v[a:b + 1].mean(0)
        if s == "MEAN":
            return v[e["vertex_indices"]].mean(0)
        if s == "VERTEX":
            return v[e["vertex_index"]]
        raise ValueError(e)
    return {k: (at(b["head"]), at(b["tail"]), b["parent"], b["roll"]) for k, b in bones.items()}


def weights(rig="game_engine"):
    return json.load(open(DATA + f"rigs/standard/weights.{rig}.json"))["weights"]


def build(v, name="Body", rig="game_engine", part="body"):
    """Blender objects: the mesh of one part with UVs and weights, and the skeleton. v in metres."""
    import bpy
    _, vt, faces, groups = load()
    fs = [faces[i] for i in groups[part]]
    used = sorted({i for f, _ in fs for i in f})
    to = {i: n for n, i in enumerate(used)}
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v[i]) for i in used], [], [[to[i] for i in f] for f, _ in fs])
    uv = me.uv_layers.new(name="UVMap")
    k = 0
    for _, t in fs:
        for c in t:
            uv.data[k].uv = vt[c]
            k += 1
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    # Which corner of the base it was: everything measured on the base can be found again.
    a = me.attributes.new("base", "INT", "POINT")
    a.data.foreach_set("value", used)
    for g, l in weights(rig).items():
        vg = ob.vertex_groups.new(name=g)
        for i, w in l:
            if i in to and w > 1e-4:
                vg.add([to[i]], w, "REPLACE")
    ar = skeleton(v, rig)
    m = ob.modifiers.new("Rig", "ARMATURE")
    m.object = ar
    ob.parent = ar
    return ob, ar


def skeleton(v, rig="game_engine", name="Rig"):
    import bpy
    d = bpy.data.armatures.new(name)
    ar = bpy.data.objects.new(name, d)
    bpy.context.scene.collection.objects.link(ar)
    bpy.context.view_layer.objects.active = ar
    bpy.ops.object.mode_set(mode="EDIT")
    js = joints(v, rig)
    for k, (h, t, _, r) in js.items():
        b = d.edit_bones.new(k)
        b.head, b.tail, b.roll = tuple(h), tuple(t), r
    for k, (_, _, p, _) in js.items():
        if p:
            d.edit_bones[k].parent = d.edit_bones[p]
    bpy.ops.object.mode_set(mode="OBJECT")
    return ar
