"""Export the structures BodyParts3D lacks (lungs, thyroid gland, spinal cord) from the Z-Anatomy template.

Needs the real Blender file (git lfs pull) and Blender's Python module:  pip install bpy numpy trimesh fast_simplification
Run from the repository root, then run build_models.py and `npm run models:compress`.

Output is kept in its own files because Z-Anatomy is CC BY-SA 4.0 (share-alike).
"""
import json
from pathlib import Path
import bpy
import numpy as np
import trimesh
import fast_simplification

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "viewer/public/anatomy"
# Translation (mm) into BodyParts3D space, measured on structures present in both datasets
# (trunk: liver, stomach, diaphragm; neck: thyroid cartilage). Fit is approximate, about 1 cm.
TRUNK = np.array([0.2, -100.1, -66.7])
NECK = np.array([-0.6, -90.8, -68.8])
CORD = np.array([0.0, -97.8, -67.2])

ITEMS = [
    ("lung_r", "Right lung", "दायाँ फेफड़ा", "Pulmo dexter", "Respiratory", "Trunk", "#4f9fe8", 14000, TRUNK,
     ["Superior lobe of right lung", "Middle lobe of right lung", "Inferior lobe of right lung"]),
    ("lung_l", "Left lung", "बायाँ फेफड़ा", "Pulmo sinister", "Respiratory", "Trunk", "#4f9fe8", 12000, TRUNK,
     ["Superior lobe of left lung", "Inferior lobe of left lung"]),
    ("thyroid", "Thyroid gland", "थायरॉइड ग्रंथि", "Glandula thyroidea", "Endocrine", "Head", "#f09a45", 2600, NECK,
     ["Thyroid gland"]),
    ("spinal_cord", "Spinal cord", "मेरुरज्जु", "Medulla spinalis", "Nervous", "Trunk", "#e8d27a", 8000, CORD,
     ["White matter of spinal cord"]),
]

def main():
    bpy.ops.wm.open_mainfile(filepath=str(ROOT / "templates/Z-Anatomy/Startup.blend"), load_ui=False, use_scripts=False)
    scene = bpy.context.scene.collection
    for item in ITEMS:
        for name in item[-1]:
            o = bpy.data.objects[name]
            if o.name not in scene.objects:
                scene.objects.link(o)
            o.hide_viewport = False
            o.hide_set(False)
    dg = bpy.context.evaluated_depsgraph_get()
    out, manifest = trimesh.Scene(), []
    for key, en, hi, latin, system, region, color, target, offset, names in ITEMS:
        parts = []
        for name in names:
            ob = bpy.data.objects[name].evaluated_get(dg)
            me = ob.to_mesh()
            me.calc_loop_triangles()
            mw = np.array(ob.matrix_world)
            v = np.array([p.co for p in me.vertices]) @ mw[:3, :3].T + mw[:3, 3]
            parts.append(trimesh.Trimesh(v, np.array([t.vertices for t in me.loop_triangles]), process=False))
        m = trimesh.util.concatenate(parts)
        m = trimesh.Trimesh(m.vertices, m.faces, process=True)
        if len(m.faces) > target:
            v, f = fast_simplification.simplify(m.vertices.astype(np.float32), m.faces.astype(np.int32),
                                                target_reduction=1 - target / len(m.faces))
            m = trimesh.Trimesh(v, f, process=True)
        v = m.vertices * 1000 + offset
        # same axis change as build_models.py
        m.vertices = np.column_stack([v[:, 0], v[:, 2] - 820.0, -v[:, 1] - 100.0]) * 0.001
        trimesh.repair.fix_normals(m)
        _ = m.vertex_normals
        out.add_geometry(m, node_name=key, geom_name=key)
        lo, hi_ = m.bounds
        manifest.append(dict(id=key, name=en, hindi=hi, latin=latin, system=system, region=region, color=color,
                             note="From the Z-Anatomy atlas, aligned to the body by position (approximate).",
                             center=((lo + hi_) / 2).round(4).tolist(), size=(hi_ - lo).round(4).tolist(),
                             sourceFiles=names, conceptIds=[], asset="zanatomy", source="Z-Anatomy (CC BY-SA 4.0)"))
    OUT.mkdir(parents=True, exist_ok=True)
    out.export(OUT / "zanatomy.glb", include_normals=True)
    out.export(ROOT / "viewer/scripts/zanatomy_source.glb", include_normals=True)
    json.dump(manifest, open(ROOT / "viewer/scripts/zanatomy_manifest.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(len(manifest), "Z-Anatomy structures exported")

if __name__ == "__main__":
    main()
