import { Component, Suspense, useEffect, useMemo, useRef, useSyncExternalStore, type ReactNode } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Line, OrbitControls, useGLTF } from '@react-three/drei';
import type { OrbitControls as OrbitImpl } from 'three-stdlib';
import type { Structure } from '../data/types';
import { useAtlas } from '../store/anatomyStore';
import { visibleStructures } from '../visibility';
import { T } from '../data/i18n';

const url = (s: Structure) => `${import.meta.env.BASE_URL}anatomy/${s.asset ?? s.system.toLowerCase()}.glb`;
const isGlass = (id: string) => id === 'lung_r' || id === 'lung_l';
const EXPLODE_ORIGIN = new THREE.Vector3(0, 0.3, 0);

/** Load one system's file on demand (Draco off: its decoder would come from a CDN). */
function useNode(s: Structure) {
  const gltf = useGLTF(url(s), false, true);
  return useMemo(() => {
    const source = gltf.scene.getObjectByName(s.id);
    if (!source) throw new Error(`Missing mesh ${s.id}`);
    return source.clone(true);
  }, [gltf, s.id]);
}

function applyMaterial(object: THREE.Object3D, material: THREE.Material) {
  object.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = material; });
}

/** `ghost` = faint context (bones, diaphragm) that never blocks taps on the organs behind it. */
function Organ({ s, dim, ghost }: { s: Structure; dim: boolean; ghost: boolean }) {
  const node = useNode(s);
  const group = useRef<THREE.Group>(null);
  const selected = useAtlas((a) => a.selected === s.id);
  const explode = useAtlas((a) => a.explode);
  const select = useAtlas((a) => a.select);
  const glass = useAtlas((a) => isGlass(s.id) && a.system === 'All' && !a.isolated && a.selected !== s.id);
  const material = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.08, side: THREE.DoubleSide }), []);

  useEffect(() => {
    material.color.set(s.color);
    material.emissive.set(s.color);
    material.emissiveIntensity = selected ? 0.5 : 0.12;
    material.transparent = dim || ghost || glass;
    material.opacity = dim ? (ghost ? 0.07 : 0.14) : ghost ? 0.16 : glass ? 0.34 : 1;
    material.depthWrite = !(dim || ghost || glass);
    material.needsUpdate = true;
    applyMaterial(node, material);
    node.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.raycast = ghost ? () => {} : THREE.Mesh.prototype.raycast;
        mesh.userData.glass = glass;
        mesh.userData.airway = s.id === 'bronchi';
      }
    });
  }, [node, material, s.color, selected, dim, ghost, glass]);
  useEffect(() => () => material.dispose(), [material]);

  const offset = useMemo(
    () => new THREE.Vector3(...s.center).sub(EXPLODE_ORIGIN).multiply(new THREE.Vector3(0.9, 0.25, 0.9)),
    [s.center],
  );
  const zero = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => { group.current?.position.lerp(explode ? offset : zero, 0.12); });

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return; // a drag, not a tap
    // a tap on a glass lung goes through to a solid organ behind it, but not to the airways inside it
    if (glass && e.intersections.some((i) => !i.object.userData.glass && !i.object.userData.airway)) return;
    if (s.id === 'bronchi' && e.intersections.some((i) => i.object.userData.glass)) return;
    e.stopPropagation();
    select(s.id);
  };
  return <group ref={group} onClick={onClick}><primitive object={node} /></group>;
}

/** Translucent holographic outline of the outer body. */
function Shell({ s }: { s: Structure }) {
  const node = useNode(s);
  const opacity = useAtlas((a) => a.shell);
  const isolated = useAtlas((a) => a.isolated);
  const solid = opacity > 0.97 && !isolated;
  const glass = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide,
    uniforms: { uOpacity: { value: 0 }, uColor: { value: new THREE.Color(s.color) } },
    vertexShader: `
      varying vec3 vN; varying vec3 vV;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uOpacity; uniform vec3 uColor; varying vec3 vN; varying vec3 vV;
      void main() {
        float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2);
        gl_FragColor = vec4(uColor, (rim * 0.9 + 0.025) * uOpacity);
      }`,
  }), [s.color]);
  const surface = useMemo(() => new THREE.MeshStandardMaterial({ color: '#b98d7a', roughness: 0.75 }), []);

  useEffect(() => {
    glass.uniforms.uOpacity.value = isolated ? 0.25 : Math.min(1, opacity * 1.6);
    applyMaterial(node, solid ? surface : glass);
    // The glass shell never blocks taps on organs; the solid skin does.
    node.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) mesh.raycast = solid ? THREE.Mesh.prototype.raycast : () => {};
    });
  }, [node, glass, surface, opacity, solid, isolated]);

  if (opacity === 0 && !isolated) return null;
  return <group onClick={(e) => { if (solid) e.stopPropagation(); }}><primitive object={node} /></group>;
}

/** Leader-line callouts for the main organs: [label x, label y offset]. Tips come from the manifest. */
const CALLOUTS: Record<string, [number, number]> = {
  cerebral_cortex: [0.34, 0.01], lung_r: [-0.36, 0.05], heart: [0.38, 0.05], liver: [-0.38, -0.02],
  stomach: [0.38, 0], small_intestine: [-0.36, -0.06], large_intestine: [0.38, -0.07],
};
const tipOf = (s: Structure): [number, number, number] => s.tip ?? s.center;
const anchor = (s: Structure): [number, number, number] => [CALLOUTS[s.id][0], tipOf(s)[1] + CALLOUTS[s.id][1], 0.16];
const NAMES: Record<string, { en: string; hi: string }> = { lung_r: { en: 'Lungs', hi: 'फेफड़े' } };
const labelNodes = new Map<string, HTMLButtonElement>();

/** Moves the DOM labels to follow their 3D anchor points. */
function Projector({ items }: { items: Structure[] }) {
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera, size }) => {
    for (const s of items) {
      const el = labelNodes.get(s.id);
      if (!el) continue;
      v.set(...anchor(s)).project(camera);
      el.style.transform = `translate(${((v.x + 1) / 2) * size.width}px, ${((1 - v.y) / 2) * size.height}px) translate(${
        CALLOUTS[s.id][0] < 0 ? '-100%' : '0'}, -50%)`;
      el.style.visibility = 'visible';
    }
  });
  return (
    <>
      {items.map((s) => (
        <Line key={s.id} points={[tipOf(s), anchor(s)]}
          color="#67e8f9" lineWidth={1} transparent opacity={0.75} depthTest={false} />
      ))}
    </>
  );
}

/** Pulsing ring over the selected structure (steady when the user prefers reduced motion). */
function Hotspot({ all }: { all: Structure[] }) {
  const selected = useAtlas((a) => a.selected);
  const explode = useAtlas((a) => a.explode);
  const ring = useRef<THREE.Mesh>(null);
  const reduced = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const s = all.find((x) => x.id === selected);
  useFrame(({ camera, clock }) => {
    const m = ring.current;
    if (!m) return;
    m.quaternion.copy(camera.quaternion);
    const pulse = reduced ? 0 : (clock.elapsedTime % 1.6) / 1.6;
    m.scale.setScalar(camera.position.distanceTo(m.position) * 0.014 * (1 + pulse * 0.9));
    (m.material as THREE.MeshBasicMaterial).opacity = 0.95 - pulse * 0.7;
  });
  if (!s || explode) return null;
  return (
    <mesh ref={ring} position={s.spot ?? s.center} renderOrder={10} raycast={() => {}}>
      <ringGeometry args={[0.7, 1, 40]} />
      <meshBasicMaterial color="#fbbf24" transparent depthTest={false} />
    </mesh>
  );
}

/** Eases the camera to frame the selection, the active region or the current system. */
function CameraRig({ all }: { all: Structure[] }) {
  const controls = useRef<OrbitImpl>(null);
  const goal = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const { camera, size, invalidate } = useThree();
  const frame = useAtlas((a) => a.frame);
  const reduced = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);

  useEffect(() => {
    if (!all.length) return;
    const a = useAtlas.getState();
    const box = new THREE.Box3();
    const addBox = (s: Structure) => box.union(new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(...s.center), new THREE.Vector3(...s.size)));
    const sel = all.find((s) => s.id === a.selected);
    const wide = size.width > 760;
    if (sel) addBox(sel);
    else if (a.system === 'All' && a.region === 'All') {
      // opening shot: head to mid-thigh
      box.set(new THREE.Vector3(-0.25, -0.1, -0.15), new THREE.Vector3(0.25, 0.85, 0.15));
    } else visibleStructures(all, a).forEach(addBox);
    if (box.isEmpty()) return;
    const c = box.getCenter(new THREE.Vector3());
    const s = box.getSize(new THREE.Vector3());
    const cam = camera as THREE.PerspectiveCamera;
    const tan = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const aspect = size.width / size.height;
    const span = Math.max(s.y, (a.view === 'left' || a.view === 'right' ? s.z : s.x) / aspect);
    let dist = Math.max((span / 2 / tan) * (sel ? 3.4 : 1.12), 0.5) + s.z / 2;
    if (a.explode) dist *= 1.5;
    // keep a selected organ clear of the detail panel
    if (sel && !wide) c.y -= dist * tan * 0.35;
    const dir = { front: [0, 0, 1], back: [0, 0, -1], left: [1, 0, 0], right: [-1, 0, 0], top: [0, 1, 0.001] }[a.view];
    goal.current = { target: c, pos: c.clone().add(new THREE.Vector3(...(dir as [number, number, number])).multiplyScalar(dist)) };
    invalidate();
  }, [frame, all, camera, size.width, size.height, invalidate]);

  useFrame((_, delta) => {
    const g = goal.current, ctl = controls.current;
    if (!g || !ctl) return;
    const k = reduced ? 1 : 1 - Math.exp(-delta * 6.5); // same speed on slow and fast phones
    camera.position.lerp(g.pos, k);
    ctl.target.lerp(g.target, k);
    ctl.update();
    if (camera.position.distanceTo(g.pos) < 0.003) goal.current = null;
  });

  return (
    <OrbitControls ref={controls} enableDamping dampingFactor={0.08} minDistance={0.2} maxDistance={6}
      onStart={() => { goal.current = null; }} />
  );
}

function World({ all, callouts }: { all: Structure[]; callouts: Structure[] }) {
  const { system, region, isolated, hidden, selected } = useAtlas();
  const items = useMemo(
    () => visibleStructures(all, { system, region, isolated, hidden, selected }),
    [all, system, region, isolated, hidden, selected],
  );
  const skin = all.find((s) => s.system === 'Skin');
  return (
    <>
      {/* All lighting is local: no HDR download, so the view cannot blank out when offline. */}
      <hemisphereLight args={['#cfeaff', '#1b2433', 1.1]} />
      <directionalLight position={[2, 3, 4]} intensity={1.6} />
      <directionalLight position={[-3, 1, 2]} intensity={0.6} color="#7dd3fc" />
      <directionalLight position={[0, 2, -4]} intensity={1.2} color="#22d3ee" />
      {items.map((s) => (
        <Suspense key={s.id} fallback={null}>
          <Organ s={s} dim={!!selected && selected !== s.id}
            ghost={system === 'All' && !isolated && selected !== s.id && (s.system === 'Skeletal' || s.id === 'diaphragm')} />
        </Suspense>
      ))}
      {skin && <Suspense fallback={null}><Shell s={skin} /></Suspense>}
      <Projector items={callouts} />
      <Hotspot all={all} />
      <CameraRig all={all} />
    </>
  );
}

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return <p className="fallback" role="alert">{T.failed[useAtlas.getState().lang]}</p>;
  }
}

const subscribeResize = (cb: () => void) => {
  window.addEventListener('resize', cb);
  return () => window.removeEventListener('resize', cb);
};

export function Scene({ all }: { all: Structure[] }) {
  const { select, lang, labels, selected, isolated, explode, view, system, region, hidden } = useAtlas();
  const wide = useSyncExternalStore(subscribeResize, () => window.innerWidth > 760);
  const callouts = useMemo(
    () => (!wide || !labels || explode || selected || isolated || view !== 'front' ? []
      : visibleStructures(all, { system, region, isolated, hidden, selected }).filter((s) => s.id in CALLOUTS)),
    [all, wide, labels, explode, selected, isolated, view, system, region, hidden],
  );
  return (
    <Boundary>
      <Canvas dpr={[1, 1.75]} camera={{ position: [0, 0.4, 2.2], fov: 35, near: 0.02, far: 30 }}
        gl={{ antialias: true, alpha: true }}
        onPointerMissed={(e) => { if (e.type === 'click') select(null); }}>
        <World all={all} callouts={callouts} />
      </Canvas>
      <div className="labels">
        {callouts.map((s) => (
          <button key={s.id} className={`callout ${CALLOUTS[s.id][0] < 0 ? 'left' : ''}`} onClick={() => select(s.id)}
            ref={(el) => { if (el) labelNodes.set(s.id, el); else labelNodes.delete(s.id); }}>
            {NAMES[s.id]?.[lang] ?? (lang === 'hi' ? s.hindi : s.name)}
          </button>
        ))}
      </div>
    </Boundary>
  );
}
