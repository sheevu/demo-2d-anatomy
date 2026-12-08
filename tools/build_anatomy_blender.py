"""Build independent anatomy GLBs and an editable Blender scene from the curated manifest."""
import argparse
import json
from pathlib import Path
import sys

import bpy
import bmesh

ROOT = Path(__file__).resolve().parents[1]


def prepare_object(obj, metadata):
    mesh = obj.data
    topology = bmesh.new()
    try:
        topology.from_mesh(mesh)
        bmesh.ops.dissolve_degenerate(topology, dist=0.0000001, edges=list(topology.edges))
        bmesh.ops.recalc_face_normals(topology, faces=list(topology.faces))
        topology.to_mesh(mesh)
    finally:
        topology.free()
    mesh.update()
    if not mesh.polygons:
        raise ValueError(f"{metadata['fileId']} has no usable faces")
    for face in mesh.polygons:
        face.use_smooth = True
    obj.name = metadata["fileId"]
    obj["anatomical_name"] = metadata["name"]
    obj["concept_id"] = metadata["conceptId"]
    obj["source_file"] = metadata["fileName"]
    obj["system"] = metadata["system"]
    obj["hindi"] = metadata["hindi"]
    bpy.context.view_layer.objects.active = obj
    if not mesh.uv_layers:
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(island_margin=0.002)
        bpy.ops.object.mode_set(mode='OBJECT')

    color = metadata["color"].lstrip("#")
    material = bpy.data.materials.new(metadata["name"])
    material.use_nodes = True
    shader = material.node_tree.nodes.get("Principled BSDF")
    channels = [int(color[offset:offset+2], 16) / 255 for offset in (0, 2, 4)]
    linear = [v / 12.92 if v <= 0.04045 else ((v+0.055)/1.055)**2.4 for v in channels]
    shader.inputs["Base Color"].default_value = (*linear, 1)
    shader.inputs["Roughness"].default_value = 0.55
    mesh.materials.clear()
    mesh.materials.append(material)


def export_object(obj, target):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=str(target), export_format='GLB', use_selection=True,
        export_extras=True, export_yup=True, export_apply=True,
    )


def main():
    cli = argparse.ArgumentParser()
    cli.add_argument("--output", required=True, type=Path)
    cli.add_argument("--ids", nargs="+", help="Optional subset of curated file IDs")
    options = cli.parse_args(sys.argv[sys.argv.index("--") + 1:])
    output = options.output.resolve()
    output.mkdir(parents=True, exist_ok=True)
    public = ROOT / "viewer/public"
    models = json.loads((public / "models_manifest.json").read_text())
    if options.ids:
        requested = set(options.ids)
        models = [model for model in models if model["fileId"] in requested]
        if requested != {model["fileId"] for model in models}:
            raise ValueError("Every requested ID must exist in the viewer manifest")

    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    for metadata in models:
        source = public / "models" / metadata["fileName"]
        if not source.is_file():
            source = ROOT / "models" / metadata["fileName"]
        bpy.ops.wm.obj_import(filepath=str(source), forward_axis='Y', up_axis='Z')
        selected = bpy.context.selected_objects
        if len(selected) != 1 or selected[0].type != 'MESH':
            raise ValueError(f"Expected one independent mesh in {source.name}")
        obj = selected[0]
        # Bake units while preserving the common BP3D coordinate frame.
        obj.scale = (0.001,) * 3
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        prepare_object(obj, metadata)
        collection_name = metadata["system"]
        collection = bpy.data.collections.get(collection_name)
        if not collection:
            collection = bpy.data.collections.new(collection_name)
            scene.collection.children.link(collection)
        for prior in list(obj.users_collection):
            prior.objects.unlink(obj)
        collection.objects.link(obj)
        file_id = metadata["fileId"]
        export_object(obj, output / f"{file_id}.glb")
        modifier = obj.modifiers.new("Mobile LOD", 'DECIMATE')
        modifier.ratio = 0.48
        try:
            export_object(obj, output / f"{file_id}.mobile.glb")
        finally:
            obj.modifiers.remove(modifier)
        print(f"PACKED {file_id} {len(obj.data.polygons)} faces", flush=True)

    bpy.data.texts.new("Model credits").write(
        "BodyParts3D, © The Database Center for Life Science.\n"
        "https://dbarchive.biosciencedbc.jp/en/bodyparts3d/\n"
        "Existing repository provenance and license notices apply.\n"
        "Converted units, recalculated normals, repaired degenerate edges and generated missing UVs.\n"
    )
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.wm.save_as_mainfile(filepath=str(output / "AnatomyMaster.blend"), compress=True)


if __name__ == "__main__":
    main()
