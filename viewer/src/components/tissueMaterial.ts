import { Color, DoubleSide, MeshLambertMaterial, MeshStandardMaterial, Plane } from 'three';
import type { ModelMeta } from './RealAnatomyMesh';

const tissue: Record<string, { color: string; roughness: number }> = {
  Skeletal: { color: '#dfcbae', roughness: 0.68 },
  Muscular: { color: '#a44d47', roughness: 0.52 },
  Vascular: { color: '#a1444f', roughness: 0.39 },
  Nervous: { color: '#d5b46f', roughness: 0.58 },
};

export function createTissueMaterial(meta: ModelMeta, lightweight: boolean, section: Plane) {
  const finish = tissue[meta.layer];
  const baseColor = new Color(finish?.color ?? meta.color);
  const common = { color: baseColor, side: DoubleSide, forceSinglePass: lightweight };
  const material = lightweight
    ? new MeshLambertMaterial(common)
    : new MeshStandardMaterial({ ...common, roughness: finish?.roughness ?? 0.49, metalness: 0 });
  const hologram = { value: 0 };

  if (!lightweight) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.atlasHologram = hologram;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float atlasHologram;')
        .replace('#include <opaque_fragment>', `
          float atlasFacing = clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);
          float atlasRim = pow(1.0 - atlasFacing, 3.0);
          outgoingLight += atlasRim * vec3(0.11, 0.21, 0.23) * atlasHologram;
          #include <opaque_fragment>
        `);
    };
  }
  return { material, baseColor, hologram, section };
}
