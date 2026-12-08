# Anatomy asset and rendering workflow

## Run the existing web viewer

From the repository’s `viewer` folder, run `npm ci` and `npm run dev`. Open the address printed in your terminal. The OBJ viewer remains usable without Blender or the generated packs.

## Generate the editable master scene and web packs

Install Blender 4.3 or later. From the repository root, run:

```sh
blender -b --python-exit-code 1 --python tools/build_anatomy_blender.py -- --output ./atlas-export
cd viewer
npm run pack:atlas -- ../atlas-export
npm run build
npm run preview
```

Open `atlas-export/AnatomyMaster.blend` in Blender. Separate collections and independent mesh names retain the source IDs. Object properties retain the original file, English/Hindi metadata, system and concept ID. The build validates full and mobile GLB bounds against the atlas manifest before installing the packs. Web runtime selects the mobile detail level on coarse-pointer devices and loads the full mesh for a focused structure. It falls back to individual OBJ assets if a pack is missing or fails.

The Blender process repairs degenerate edges, recalculates face normals and unwraps meshes lacking UVs. Mobile geometry is simplified without altering the editable master. The web pipeline uses Meshopt via glTF Transform. No bitmap textures are bundled, so KTX2 is unnecessary for this build.

## Asset review and commercial distribution

- The existing viewer manifest describes 61 structures. The repository catalog holds 2,234 entries, including composite and overlapping representations. The pipeline uses the curated manifest as an explicit inclusion list. More assets need identity, geometry, placement and bilingual label review before adding them.
- DBCLS announced CC BY 4.0 for its current BodyParts3D download files in November 2026. The checked-in assets include historical notices and derivatives. Retain original attribution and confirm provenance and applicable terms asset by asset before commercial distribution.
- Z-Anatomy publishes its overall human model collection under CC BY-SA 4.0. Review its source credits and individual restrictions before incorporating third-party contributions. This master scene uses the viewer’s existing BP3D-derived selection. It does not merge the Z-Anatomy source template.
- The viewer branch includes guided anatomy and AR. Digital Twin, Family Care and evidence-based highlighting modules are outside this checkout, so their compatibility must be tested in the integrating application.

## Review and rollback

1. Run `npm run lint` and `npm run build`.
2. Check desktop and handheld views with the same screen size, chapter and camera angle before and after the upgrade. Compare click targeting, right and left alignment, translucency, labels and navigation.
3. Toggle **Cross-section** and scrub its height. Click an exposed structure to ensure the raycast ignores clipped portions. Check isolation, explosion, layer toggles and reset.
4. With WebXR, confirm the section follows the placed model through rotation and resizing. Measure frame rate on physical hardware.
5. To fall back to OBJ, remove the generated `viewer/public/anatomy-packs` directory from the build inputs and rebuild. Restore the prior branch revision for a full rollback.
