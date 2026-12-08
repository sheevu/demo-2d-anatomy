import { Box3, Object3D, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const obj = new OBJLoader();
const cache = new Map<string, Promise<Object3D>>();
let packs: Promise<Set<string>> | undefined;

function availablePacks() {
  return packs ??= fetch('/anatomy-packs/manifest.json').then(async (response) => {
    if (!response.ok || !response.headers.get('content-type')?.includes('json')) return new Set<string>();
    return new Set<string>(await response.json());
  }).catch(() => new Set<string>());
}

export async function loadAnatomyGeometry(fileId: string, fileName: string, mobile: boolean) {
  const packed = (await availablePacks()).has(fileId);
  const key = packed ? fileId + (mobile ? '.mobile' : '') : fileName;
  let pending = cache.get(key);
  if (!pending) {
    async function legacy() {
      const source = await obj.loadAsync('/models/' + fileName);
      source.rotation.x = -Math.PI / 2;
      source.scale.setScalar(0.001);
      source.position.y = -1;
      return source;
    }
    async function compressed() {
      const { scene } = await gltf.loadAsync('/anatomy-packs/' + key + '.glb');
      scene.position.y = -1;
      return scene;
    }
    const task = packed ? compressed().catch(legacy) : legacy();
    pending = task.catch((error) => {
      cache.delete(key);
      throw error;
    });
    cache.set(key, pending);
  }
  const clone = (await pending).clone();
  return { clone, center: new Box3().setFromObject(clone).getCenter(new Vector3()) };
}
