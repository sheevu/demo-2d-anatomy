import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { getBounds, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';

const input = process.argv[2];
if (!input) throw new Error('Usage: npm run pack:atlas -- /path/to/Blender/exports');

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const manifest = JSON.parse(await readFile('public/models_manifest.json', 'utf8'));
const output = resolve('public/anatomy-packs');
const staging = output + '.staging';
await mkdir(staging, { recursive: true });

for (const model of manifest) {
  for (const suffix of ['', '.mobile']) {
    const name = model.fileId + suffix + '.glb';
    const document = await io.read(resolve(input, name));
    const primitives = document.getRoot().listMeshes().flatMap((mesh) => mesh.listPrimitives());
    if (!primitives.length || primitives.some((part) => !part.getAttribute('NORMAL') || !part.getAttribute('TEXCOORD_0'))) {
      throw new Error(`Missing geometry, normals, or UVs in ${name}`);
    }
    for (const part of primitives) {
      const position = part.getAttribute('POSITION');
      const min = position.getMin([]);
      const max = position.getMax([]);
      if (min.some((value, index) => !Number.isFinite(value) || !Number.isFinite(max[index]) ||
        Math.abs(value) > 3 || Math.abs(max[index]) > 3)) {
        throw new Error(`Unexpected coordinate scale in ${name}`);
      }
    }
    const sourceMin = model.bounds_min.split(',').map(Number);
    const sourceMax = model.bounds_max.split(',').map(Number);
    const expected = [
      sourceMin[0], sourceMin[2], -sourceMax[1],
      sourceMax[0], sourceMax[2], -sourceMin[1],
    ].map((value) => value / 1000);
    const scene = document.getRoot().getDefaultScene();
    if (!scene) throw new Error(`Missing default scene in ${name}`);
    const { min, max } = getBounds(scene);
    const tolerance = suffix ? 0.018 : 0.005;
    if (min.concat(max).some((value, index) => Math.abs(value - expected[index]) > tolerance)) {
      throw new Error(`Source alignment outside ${tolerance} m in ${name}`);
    }
    await document.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
    await io.write(resolve(staging, name), document);
  }
}
await writeFile(resolve(staging, 'manifest.json'), JSON.stringify(manifest.map(({ fileId }) => fileId)));
await rm(output, { recursive: true, force: true });
await rename(staging, output);
console.log(`Packed ${manifest.length * 2} independently selectable Meshopt GLBs.`);
