// Meshopt-compress every GLB in public/anatomy (decoder is bundled with the app; no CDN needed).
import { execFileSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';

const dir = 'public/anatomy';
let total = 0;
for (const f of readdirSync(dir).filter((n) => n.endsWith('.glb'))) {
  execFileSync('npx', ['-y', '@gltf-transform/cli@4.5.1', 'meshopt', `${dir}/${f}`, `${dir}/${f}`, '--level', 'medium'], { stdio: 'ignore' });
  total += statSync(`${dir}/${f}`).size;
}
console.log(`Compressed total: ${(total / 1e6).toFixed(2)} MB`);
