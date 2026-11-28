"""Build compressed-ready GLB files (one per body system) from ../models/*.obj.

Run from the repository root:
    pip install -r requirements.txt
    python viewer/scripts/build_models.py
    cd viewer && npm run models:compress

Source: BodyParts3D, (c) The Database Center for Life Science.
Meshes are merged per structure, simplified, rotated to Y-up and scaled mm -> m.
"""
import csv, json, re
from pathlib import Path
import numpy as np
import trimesh
import fast_simplification
from label_tips import tips

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "viewer/public/anatomy"
CAT = {r["file_id"]: r for r in csv.DictReader(open(ROOT / "data/models_catalog.csv"))}
OLD = json.load(open(ROOT / "viewer/scripts/legacy_manifest.json", encoding="utf-8"))
NOT_BONE = re.compile(r"artery|vein|nerve|branch|ligament|muscle|membrane|cartilage of|duct|set of", re.I)

def find(pattern, exclude=NOT_BONE):
    ids = [i for i, r in CAT.items()
           if re.search(pattern, r["english_name"], re.I) and not (exclude and exclude.search(r["english_name"]))]
    if not ids:
        raise SystemExit(f"No mesh matched: {pattern}")
    return ids

S = []
def add(key, en, hi, latin, system, region, color, files, faces=6000, note=None):
    S.append(dict(id=key, name=en, hindi=hi, latin=latin, system=system, region=region,
                  color=color, files=files, faces=faces, note=note))

BONE = "#dfe8ee"
# ---- skin (context shell)
add("skin", "Skin", "त्वचा", "Cutis", "Skin", "All", "#7fd4ff", ["FJ2810"], 60000)
# ---- skeleton
add("skull", "Skull", "खोपड़ी", "Cranium", "Skeletal", "Head", BONE,
    find(r"^(frontal bone|(left|right) (parietal|temporal) bone|occipital bone|sphenoid bone|ethmoid|(left|right) (maxilla|zygomatic bone|nasal bone))$"), 30000)
add("mandible", "Mandible", "निचला जबड़ा", "Mandibula", "Skeletal", "Head", BONE, find(r"^mandible$"), 5000)
add("cervical_spine", "Cervical spine", "ग्रीवा कशेरुका", "Vertebrae cervicales", "Skeletal", "Trunk", BONE,
    find(r"^(atlas|axis|(third|fourth|fifth|sixth|seventh) cervical vertebra)$"), 12000)
add("thoracic_spine", "Thoracic spine", "वक्ष कशेरुका", "Vertebrae thoracicae", "Skeletal", "Trunk", BONE,
    find(r"thoracic vertebra$", re.compile("disk", re.I)), 18000)
add("lumbar_spine", "Lumbar spine", "कटि कशेरुका", "Vertebrae lumbales", "Skeletal", "Trunk", BONE,
    find(r"lumbar vertebra$", re.compile("disk", re.I)), 10000)
add("discs", "Intervertebral discs", "अंतराकशेरुकी चक्रिका", "Disci intervertebrales", "Skeletal", "Trunk", "#9fc3d1",
    find(r"^intervertebral disk", None), 10000)
add("sacrum", "Sacrum", "त्रिक अस्थि", "Os sacrum", "Skeletal", "Trunk", BONE, find(r"^sacrum$"), 5000)
add("ribs", "Ribs", "पसलियाँ", "Costae", "Skeletal", "Trunk", BONE, find(r"^(left|right) \w+ rib$"), 30000)
add("costal_cartilage", "Costal cartilages", "पर्शुका उपास्थि", "Cartilagines costales", "Skeletal", "Trunk", "#b9d6de",
    find(r"costal cartilage$", None), 8000)
add("sternum", "Sternum", "उरोस्थि", "Sternum", "Skeletal", "Trunk", BONE,
    find(r"^(manubrium|body of sternum|xiphoid process)$"), 3000)
for side, hs, ls in (("Left", "बायाँ", "sinister"), ("Right", "दायाँ", "dexter")):
    k = side[0].lower()
    add(f"hip_{k}", f"{side} hip bone", f"{hs} कूल्हे की हड्डी", f"Os coxae ({ls})", "Skeletal", "Trunk", BONE, find(rf"^{side} hip bone$"))
    for part, hi, lat, region in (("clavicle", "हंसली", "Clavicula", "Upper Limbs"), ("scapula", "स्कंधास्थि", "Scapula", "Upper Limbs"),
                                  ("humerus", "प्रगंडास्थि", "Humerus", "Upper Limbs"), ("radius", "बहिःप्रकोष्ठास्थि", "Radius", "Upper Limbs"),
                                  ("ulna", "अंतःप्रकोष्ठास्थि", "Ulna", "Upper Limbs"), ("femur", "ऊर्वस्थि", "Femur", "Lower Limbs"),
                                  ("patella", "घुटने की चक्की", "Patella", "Lower Limbs"), ("tibia", "अंतर्जंघिका", "Tibia", "Lower Limbs"),
                                  ("fibula", "बहिर्जंघिका", "Fibula", "Lower Limbs")):
        add(f"{part}_{k}", f"{side} {part}", f"{hs} {hi}", f"{lat} ({ls})", "Skeletal", region, BONE, find(rf"^{side} {part}$"), 4000)
    add(f"hand_{k}", f"{side} hand bones", f"{hs} हाथ की हड्डियाँ", "Ossa manus", "Skeletal", "Upper Limbs", BONE,
        find(rf"^{side} (scaphoid|lunate|triquetral|pisiform|trapezium|trapezoid|capitate|hamate|\w+ metacarpal bone)$")
        + find(rf"phalanx of {side} (thumb|index finger|middle finger|ring finger|little finger)$"), 14000)
    add(f"foot_{k}", f"{side} foot bones", f"{hs} पैर की हड्डियाँ", "Ossa pedis", "Skeletal", "Lower Limbs", BONE,
        find(rf"^({side} (calcaneus|talus|cuboid bone|\w+ cuneiform bone|\w+ metatarsal bone)|navicular bone of {side} foot)$")
        + find(rf"phalanx of {side} .*toe$"), 14000)
# ---- muscles (only those the old viewer showed)
for fid, key in (("FJ1500", "infraspinatus_r"), ("FJ1500M", "infraspinatus_l"), ("FJ1442", "vastus_lat_r"), ("FJ1442M", "vastus_lat_l"),
                 ("FJ1403", "adductor_mag_r"), ("FJ1403M", "adductor_mag_l"), ("FJ1395", "biceps_fem_r"), ("FJ1395M", "biceps_fem_l")):
    o = next(m for m in OLD if m["fileId"] == fid)
    add(key, o["name"], o["hindi"], o["latin"], "Muscular", o["region"], "#b8454f", [fid], 5000)
# ---- circulation
add("heart", "Heart", "हृदय", "Cor", "Cardiovascular", "Trunk", "#e0384a",
    ["FJ2428", "FJ2438", "FJ2439"] + [f"FJ{n}" for n in range(2417, 2438) if n not in range(2422, 2426) and n != 2428], 30000,
    "Assembled from chamber walls, valves and papillary muscles.")
add("aorta", "Aorta", "महाधमनी", "Aorta", "Cardiovascular", "Trunk", "#d6414d", ["FJ3413", "FJ3411", "FJ3427", "FJ1931", "FJ1932"], 12000)
add("vena_cava", "Venae cavae", "महाशिरा", "Venae cavae", "Cardiovascular", "Trunk", "#4a78d8", ["FJ3645", "FJ3441", "FJ3659"], 8000)
add("pulmonary", "Pulmonary trunk and arteries", "फुफ्फुस धमनी", "Truncus pulmonalis", "Cardiovascular", "Trunk", "#6a6fd0", ["FJ2966", "FJ2924", "FJ3019"], 6000)
add("neck_vessels", "Major neck and chest vessels", "प्रमुख रक्त वाहिकाएँ", "Vasa majora", "Cardiovascular", "Trunk", "#c9505c",
    ["FJ3417", "FJ3483", "FJ3564", "FJ3482", "FJ3583"], 6000)
# ---- respiratory
add("trachea", "Trachea", "श्वासनली", "Trachea", "Respiratory", "Trunk", "#8fd6e8", ["FJ2541"], 5000)
add("bronchi", "Bronchial tree", "श्वसनी वृक्ष", "Arbor bronchialis", "Respiratory", "Trunk", "#55aef0",
    find(r"bronch(ial tree|us)", re.compile("artery|vein|branch", re.I)), 40000,
    "Airways only. The lung surfaces are separate structures.")
add("larynx", "Larynx cartilages", "स्वरयंत्र", "Larynx", "Respiratory", "Head", "#a8dbe6", ["FJ2808", "FJ2440", "FJ2770"], 4000)
add("diaphragm", "Diaphragm", "डायाफ्राम (मध्यपट)", "Diaphragma", "Respiratory", "Trunk", "#c98a86", ["FJ3131"], 10000)
# ---- digestive
add("liver", "Liver", "यकृत (जिगर)", "Hepar", "Digestive", "Trunk", "#c9712f",
    ["FJ2816", "FJ1858", "FJ2409"] + [f"FJ{n}" for n in range(2818, 2825)], 30000, "Assembled from the caudate lobe and hepatovenous segments.")
add("gallbladder", "Gallbladder", "पित्ताशय", "Vesica biliaris", "Digestive", "Trunk", "#6fa64a", ["FJ2817"], 3000)
add("pancreas", "Pancreas", "अग्न्याशय", "Pancreas", "Digestive", "Trunk", "#e6c15c", ["FJ1895"], 6000)
add("esophagus", "Oesophagus", "ग्रासनली", "Oesophagus", "Digestive", "Trunk", "#d29a8c", ["FJ2563"], 3000)
add("stomach", "Stomach", "आमाशय", "Gaster", "Digestive", "Trunk", "#3fc1bb", ["FJ2564"], 8000)
add("small_intestine", "Small intestine", "छोटी आँत", "Intestinum tenue", "Digestive", "Trunk", "#8a6fd0",
    find(r"^(duodenum|.*part of (jejunum|ileum))$", None), 45000)
add("large_intestine", "Large intestine", "बड़ी आँत", "Intestinum crassum", "Digestive", "Trunk", "#35a9b8",
    find(r"^(appendix|ascending colon|transverse colon|descending colon|sigmoid colon|ileocecal junction|rectum)$", None), 25000,
    "Incomplete: this dataset has no separate caecum or sigmoid colon mesh.")
# ---- urinary and reproductive
add("kidney_l", "Left kidney", "बायाँ वृक्क (गुर्दा)", "Ren sinister", "Urogenital", "Trunk", "#c1694f", ["FJ3145"])
add("kidney_r", "Right kidney", "दायाँ वृक्क (गुर्दा)", "Ren dexter", "Urogenital", "Trunk", "#c1694f", ["FJ3147"])
add("ureters", "Ureters", "मूत्रवाहिनी", "Ureteres", "Urogenital", "Trunk", "#e0b36a", ["FJ3144", "FJ3146"], 4000)
add("bladder", "Urinary bladder", "मूत्राशय", "Vesica urinaria", "Urogenital", "Trunk", "#e6b54f", ["FJ3149"])
add("prostate", "Prostate", "प्रोस्टेट ग्रंथि", "Prostata", "Urogenital", "Trunk", "#c08a78", ["FJ3139"], 2000, "Male reference anatomy.")
add("testes", "Testes", "वृषण", "Testes", "Urogenital", "Trunk", "#c9a08c", ["FJ3138", "FJ3142"], 3000, "Male reference anatomy.")
# ---- nervous
add("cerebral_cortex", "Cerebral gyri", "प्रमस्तिष्क", "Cerebrum", "Nervous", "Head", "#e2a3a8",
    find(r"gyrus|occipital lobe|superior parietal lobule|insula$"), 60000, "Assembled from individual gyri and lobules.")
add("cerebellum", "Cerebellum", "अनुमस्तिष्क", "Cerebellum", "Nervous", "Head", "#cf8d9c", ["FJ1781", "FJ1830"], 12000)
add("brainstem", "Brainstem", "मस्तिष्क स्तंभ", "Truncus encephali", "Nervous", "Head", "#d9b27a",
    find(r"^(midbrain|pons|medulla oblongata)$", None), 8000)
add("deep_brain", "Deep brain structures", "मस्तिष्क की गहरी संरचनाएँ", "Nuclei profundi", "Nervous", "Head", "#b99bd6",
    find(r"thalamus$|hypothalamus|caudate nucleus|putamen|globus pallidus|hippocampus$|amygdala|corpus callosum", re.compile("stria|artery|vein|branch", re.I)), 16000)
# ---- endocrine and lymphatic
add("pituitary", "Pituitary gland", "पीयूष ग्रंथि", "Hypophysis", "Endocrine", "Head", "#f09a45", ["FJ1796"], 1500)
add("adrenals", "Adrenal glands", "अधिवृक्क ग्रंथि", "Glandulae suprarenales", "Endocrine", "Trunk", "#f0b445", ["FJ3129", "FJ3130"], 4000)
add("spleen", "Spleen", "प्लीहा (तिल्ली)", "Splen", "Lymphatic", "Trunk", "#9a4f78", ["FJ2561"])
add("thymus", "Thymus", "थाइमस (बालग्रंथि)", "Thymus", "Lymphatic", "Trunk", "#d9a3c0", ["FJ3150", "FJ3151"])

def load(file_ids):
    parts = [trimesh.load(ROOT / "models" / f"{i}.obj", force="mesh", process=False) for i in file_ids]
    m = trimesh.util.concatenate(parts)
    m = trimesh.Trimesh(np.asarray(m.vertices), np.asarray(m.faces), process=True)
    return m

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    scenes, manifest = {}, []
    for s in S:
        files = list(dict.fromkeys(s.pop("files")))
        target = s.pop("faces")
        m = load(files)
        if len(m.faces) > target:
            v, f = fast_simplification.simplify(m.vertices.astype(np.float32), m.faces.astype(np.int32),
                                                target_reduction=1 - target / len(m.faces))
            m = trimesh.Trimesh(v, f, process=True)
        v = m.vertices
        # BodyParts3D: X lateral, Y posterior, Z up (mm). Viewer: X lateral, Y up, Z anterior (m).
        m.vertices = np.column_stack([v[:, 0], v[:, 2] - 820.0, -v[:, 1] - 100.0]) * 0.001
        trimesh.repair.fix_normals(m)
        _ = m.vertex_normals
        scenes.setdefault(s["system"], trimesh.Scene()).add_geometry(m, node_name=s["id"], geom_name=s["id"])
        lo, hi = m.bounds
        manifest.append({**s, "center": ((lo + hi) / 2).round(4).tolist(), "size": (hi - lo).round(4).tolist(),
                         "sourceFiles": files, "conceptIds": sorted({CAT[i]["concept_id"] for i in files})})
    for system, scene in scenes.items():
        scene.export(OUT / f"{system.lower()}.glb", include_normals=True)
    meshes = {name: g for scene in scenes.values() for name, g in scene.geometry.items()}
    extra = ROOT / "viewer/scripts/zanatomy_manifest.json"  # written by export_zanatomy.py
    if extra.exists():
        manifest += json.load(open(extra, encoding="utf-8"))
        meshes.update(trimesh.load(ROOT / "viewer/scripts/zanatomy_source.glb").geometry)
    for x in manifest:  # a point on the surface nearest the middle, for the selection ring
        v = np.asarray(meshes[x["id"]].vertices)
        x["spot"] = v[np.argmin(((v - np.array(x["center"])) ** 2).sum(1))].round(4).tolist()
    for key, tip in tips(meshes, {x["id"]: x["system"] for x in manifest}).items():
        next(x for x in manifest if x["id"] == key)["tip"] = tip
    json.dump(manifest, open(OUT / "manifest.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(len(manifest), "structures,", sum(len(x["sourceFiles"]) for x in manifest), "source meshes")

if __name__ == "__main__":
    main()
