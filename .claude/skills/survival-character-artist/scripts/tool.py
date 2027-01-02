"""A tool of the plugin blender-agent-skills inside our Blender (the Python module, there is no "blender" program in the cloud).
   /opt/blender/env/bin/python tool.py FILE.blend|- TOOL [its options]
   for example: tool.py parts/legs.blend rig_check --armature Rig, or: tool.py - qa_check --help"""
import glob, os, runpy, sys
import bpy

places = sorted(glob.glob(os.path.expanduser("~/.claude/plugins/cache/blender-agent-skills/blender-agent-skills/*/skills")))
if not places:
    sys.exit("The plugin blender-agent-skills is not installed here, see SKILL.md.")
P = places[-1]
blend, name, rest = sys.argv[1], sys.argv[2], sys.argv[3:]
found = [f for f in glob.glob(P + "/*/scripts/" + name + ".py")]
if not found:
    sys.exit("no such tool: " + name + "\n" + " ".join(sorted({os.path.basename(f)[:-3] for f in glob.glob(P + "/*/scripts/*.py")})))
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(blend)) if blend != "-" else bpy.ops.wm.read_factory_settings(use_empty=True)
sys.path.insert(0, os.path.dirname(found[0]))
sys.argv = [found[0], "--", *rest]
runpy.run_path(found[0], run_name="__main__")
