import { useEffect, useState, useRef, useMemo, Suspense } from 'react';
import { Vector3 } from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import {
  OrbitControls,
  Environment,
  Grid,
  GizmoHelper,
  GizmoViewport,
  ContactShadows,
  Html,
} from '@react-three/drei';
import type { OrbitControls as OrbitControlsType } from 'three-stdlib';
import { ARPlacement } from '../xr/ARPlacement';
import type { AnatomyAR } from '../xr/useAnatomyAR';
import type { AnatomicalLayer } from '../store/anatomyStore';
import { RealAnatomyMesh } from './RealAnatomyMesh';
import type { ModelMeta } from './RealAnatomyMesh';
import { useAnatomyStore } from '../store/anatomyStore';

function SceneLighting({ shadows }: { shadows: boolean }) {
  return (
    <>
      {/* Surgical Key Light */}
      <directionalLight position={[3, 8, 5]} intensity={1.8} castShadow={shadows} shadow-mapSize={[1024, 1024]} />
      {/* Cool Secondary Fill */}
      <directionalLight position={[-4, 4, 3]} intensity={0.9} color="#93C5FD" />
      {/* Deep Rim Light for Anatomical Definition */}
      <directionalLight position={[0, 3, -6]} intensity={0.8} color="#b9d4e7" />
      {/* Ambient */}
      <ambientLight intensity={0.5} />
      {/* Sub-pelvic warm fill */}
      <pointLight position={[0, -2, 1.5]} intensity={0.18} color="#ffe6cb" />
    </>
  );
}

function CameraController() {
  const controlsRef = useRef<OrbitControlsType>(null);
  const destination = useRef<{ position: Vector3; target: Vector3 } | null>(null);
  const { cameraView, selectedModel, bodyRegion, viewRevision } = useAnatomyStore();

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;

    // Region focal points and camera distance
    let targetY = -0.08;
    let targetX = 0;
    let targetZ = 0;
    let camDistance = 2.3;

    if (selectedModel) {
      const min = selectedModel.bounds_min.split(',').map(Number);
      const max = selectedModel.bounds_max.split(',').map(Number);
      if (min.length === 3 && max.length === 3 && [...min, ...max].every(Number.isFinite)) {
        targetX = (min[0] + max[0]) * 0.0005;
        targetY = (min[2] + max[2]) * 0.0005 - 1;
        targetZ = -(min[1] + max[1]) * 0.0005;
        camDistance = Math.max(0.38, Math.hypot(...max.map((v, i) => v - min[i])) * 0.0018);
      }
    } else {

      switch (bodyRegion) {
        case 'Head':
          targetY = 0.62;
          camDistance = 0.75;
          break;
        case 'Trunk':
          targetY = 0.2;
          camDistance = 1.35;
          break;
        case 'Upper Limbs':
          targetY = 0.22;
          camDistance = 1.4;
          break;
        case 'Lower Limbs':
          targetY = -0.45;
          camDistance = 1.4;
          break;
        default:
          targetY = -0.08;
          camDistance = 2.3;
          break;
      }
    }

    const angleViews: Record<string, [number, number, number]> = {
      front: [0, targetY + 0.05, camDistance],
      back: [0, targetY + 0.05, -camDistance],
      left: [-camDistance, targetY + 0.05, 0],
      right: [camDistance, targetY + 0.05, 0],
      top: [0, targetY + camDistance * 1.3, 0.001],
      free: [0, targetY + 0.05, camDistance],
    };

    const targetPos = angleViews[cameraView] || [0, targetY + 0.05, camDistance];
    const target = new Vector3(targetX, targetY, targetZ);
    const position = new Vector3(targetPos[0] + targetX, targetPos[1], targetPos[2] + targetZ);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      controls.object.position.copy(position);
      controls.target.copy(target);
      controls.update();
      return;
    }
    destination.current = { position, target };
  }, [cameraView, bodyRegion, selectedModel, viewRevision]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    const next = destination.current;
    if (!controls || !next) return;
    const blend = 1 - Math.exp(-8 * delta);
    controls.object.position.lerp(next.position, blend);
    controls.target.lerp(next.target, blend);
    if (controls.object.position.distanceToSquared(next.position) < 0.000001 &&
      controls.target.distanceToSquared(next.target) < 0.000001) {
      controls.object.position.copy(next.position);
      controls.target.copy(next.target);
      destination.current = null;
    }
    controls.update();
  });

  return (
    <OrbitControls
      onStart={() => { destination.current = null; }}
      ref={controlsRef}
      target={[0, 0.05, 0]}
      minDistance={0.3}
      maxDistance={4.5}
      enablePan={true}
      enableDamping={true}
      dampingFactor={0.06}
      rotateSpeed={0.7}
      zoomSpeed={1.2}
      maxPolarAngle={Math.PI * 0.96} // Prevents flipping upside down
    />
  );
}

function AnatomyScene({ models, localLighting, ar }: { models: ModelMeta[]; localLighting: boolean; ar?: AnatomyAR }) {
  const {
    bodyRegion,
    macroSystem,
    selectedModel,
    hoveredModel,
    isolatedModelId,
    hiddenModelIds,
    explodedView,
    activeLayers,
    showLabels,
    skinOpacity,
    tissueOpacity,
    sectionHeight,
    hologram,
    searchQuery,
    selectModel,
    hoverModel,
  } = useAnatomyStore();

  // Filter models based on current navigation state
  const visibleModels = useMemo(() => {
    return models.filter((m) => {
      if (!activeLayers.has(m.layer as AnatomicalLayer)) return false;

      // Isolate mode
      if (isolatedModelId && m.fileId !== isolatedModelId) return false;
      // Hidden
      if (hiddenModelIds.has(m.fileId)) return false;

      // Search query filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matches =
          m.name.toLowerCase().includes(q) ||
          m.latin.toLowerCase().includes(q) ||
          m.hindi.includes(q) ||
          m.system.toLowerCase().includes(q) ||
          m.region.toLowerCase().includes(q);
        if (!matches) return false;
      }

      // Body Region filter
      if (bodyRegion !== 'All' && m.region !== bodyRegion) {
        return false;
      }

      // Macro System filter
      if (macroSystem !== 'All') {
        if (macroSystem === 'Musculoskeletal') {
          if (m.system !== 'Musculoskeletal' && m.system !== 'Skeletal') return false;
        } else if (m.system !== macroSystem) {
          return false;
        }
      }

      return true;
    });
  }, [models, bodyRegion, macroSystem, isolatedModelId, hiddenModelIds, searchQuery, activeLayers]);

  const tracking = ar?.tracking;
  const meshes = visibleModels.map((m) => (
    <RealAnatomyMesh
      key={m.fileId}
      meta={m}
      isSelected={selectedModel?.fileId === m.fileId}
      isHovered={!tracking && hoveredModel?.fileId === m.fileId}
      exploded={explodedView}
      opacity={m.layer === 'Skin' ? skinOpacity : tissueOpacity}
      showLabel={showLabels && !tracking}
      lightweight={Boolean(tracking) || (localLighting && matchMedia('(pointer: coarse)').matches && !hologram)}
      sectionHeight={sectionHeight}
      hologram={hologram}
      onSelect={selectModel}
      onHover={hoverModel}
    />
  ));

  return (
    <>
      <SceneLighting shadows={!tracking && !localLighting} />
      {ar && tracking ? (
        <ARPlacement ar={ar} tracking={tracking} selectModel={selectModel}>{meshes}</ARPlacement>
      ) : (
        <>
          <CameraController />
          {!localLighting && <Environment preset="night" />}
          {!localLighting && <ContactShadows position={[0, -1.05, 0]} opacity={0.5} scale={3} blur={2.5} far={3} />}
          <Grid position={[0, -1.06, 0]} args={[6, 6]} cellSize={0.2} cellColor="#1E293B"
            sectionSize={1} sectionColor="#334155" fadeDistance={5} />
          {meshes}
          <GizmoHelper alignment="bottom-right" margin={[44, 44]}>
            <GizmoViewport axisColors={['#EF4444', '#10B981', '#3B82F6']} labelColor="white" />
          </GizmoHelper>
        </>
      )}
    </>
  );
}

function LoadingSpinner() {
  return (
    <Html center>
      <div
        style={{
          background: 'rgba(15, 23, 42, 0.95)',
          border: '1px solid rgba(245, 158, 11, 0.3)',
          borderRadius: '12px',
          padding: '24px 32px',
          color: '#F8FAFC',
          textAlign: 'center',
          backdropFilter: 'blur(12px)',
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.5)',
        }}
      >
        <div style={{ fontSize: '32px', marginBottom: '8px' }}>🫀</div>
        <div style={{ fontSize: '15px', fontWeight: 700, color: '#F59E0B' }}>
          Loading Authentic 3D Models...
        </div>
        <div style={{ fontSize: '11px', color: '#94A3B8', marginTop: '4px' }}>
          Parsing BodyParts3D meshes & anatomical coordinate transforms
        </div>
      </div>
    </Html>
  );
}

export function AtlasViewport({ localLighting = false, ar, models: sharedModels }: {
  localLighting?: boolean; ar?: AnatomyAR; models?: ModelMeta[];
}) {
  const [models, setModels] = useState<ModelMeta[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (sharedModels) return;
    const controller = new AbortController();
    fetch('/models_manifest.json', { signal: controller.signal })
      .then((res) => res.json())
      .then((data: ModelMeta[]) => {
        setModels(data);
        setLoading(false);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        console.error('Failed to load models manifest:', err);
        setLoading(false);
      });
    return () => controller.abort();
  }, [sharedModels]);

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <Canvas
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          logarithmicDepthBuffer: true,
        }}
        shadows={!localLighting}
        dpr={[1, localLighting ? 1.35 : 2]}
        onCreated={({ gl }) => { gl.localClippingEnabled = true; if (ar) ar.renderer.current = gl; }}
        camera={{ position: [0, 0.2, 2.4], fov: 50, near: 0.035, far: 50 }}
        style={{ background: ar?.tracking ? 'transparent' : '#090D16' }}
      >
        <Suspense fallback={<LoadingSpinner />}>
          {(sharedModels || !loading) && (
            <AnatomyScene models={sharedModels ?? models} localLighting={localLighting} ar={ar} />
          )}
        </Suspense>
      </Canvas>
    </div>
  );
}
