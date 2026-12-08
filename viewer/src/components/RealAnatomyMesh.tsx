import { useEffect, useState, useRef, useMemo } from 'react';
import * as THREE from 'three';
import { loadAnatomyGeometry } from '../data/anatomyGeometry';
import { createTissueMaterial } from './tissueMaterial';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';

export interface ModelMeta {
  fileId: string;
  fileName: string;
  name: string;
  latin: string;
  hindi: string;
  region: 'Head' | 'Trunk' | 'Upper Limbs' | 'Lower Limbs';
  system: string;
  layer: string;
  color: string;
  conceptId: string;
  representationId: string;
  volume_cm3: number;
  bounds_min: string;
  bounds_max: string;
  size_kb: number;
}

interface RealAnatomyMeshProps {
  meta: ModelMeta;
  isSelected: boolean;
  isHovered: boolean;
  exploded: boolean;
  opacity?: number;
  showLabel?: boolean;
  lightweight?: boolean;
  sectionHeight?: number;
  hologram?: boolean;
  onSelect: (meta: ModelMeta) => void;
  onHover: (meta: ModelMeta | null) => void;
}

export function RealAnatomyMesh({
  meta,
  isSelected,
  isHovered,
  exploded,
  opacity = 1.0,
  showLabel = true,
  lightweight = false,
  sectionHeight,
  hologram = false,
  onSelect,
  onHover,
}: RealAnatomyMeshProps) {
  const groupRef = useRef<THREE.Group>(null);
  const [modelGroup, setModelGroup] = useState<THREE.Object3D | null>(null);
  const [centroid, setCentroid] = useState<THREE.Vector3>(new THREE.Vector3());

  useEffect(() => {
    let active = true;
    const mobile = matchMedia('(pointer: coarse)').matches && !isSelected;
    void loadAnatomyGeometry(meta.fileId, meta.fileName, mobile).then(({ clone, center }) => {
      if (!active) return;
      setCentroid(center);
      setModelGroup(clone);
    }).catch((error) => console.warn(`Failed to load ${meta.fileName}`, error));
    return () => { active = false; };
  }, [meta.fileId, meta.fileName, isSelected]);

  const section = useMemo(() => new THREE.Plane(), []);
  const { material, baseColor, hologram: rim } = useMemo(
    () => createTissueMaterial(meta, lightweight, section), [meta, lightweight, section],
  );
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => {
    material.color.copy(baseColor);
    if (isSelected) material.color.lerp(new THREE.Color('#e3ae6e'), 0.34);
    else if (isHovered) material.color.lerp(new THREE.Color('#e1dfd5'), 0.2);
    material.opacity = opacity;
    material.transparent = opacity < 1;
    material.depthWrite = opacity === 1;
    material.clippingPlanes = sectionHeight === undefined ? null : [section];
    material.needsUpdate = true;
    rim.value = Number(hologram);
  }, [material, baseColor, isSelected, isHovered, opacity, section, sectionHeight, hologram, rim]);

  useEffect(() => {
    if (!modelGroup) return;
    modelGroup.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.material = material;
      child.castShadow = !lightweight;
      child.receiveShadow = !lightweight;
      const raycast = THREE.Mesh.prototype.raycast;
      child.raycast = function (ray, intersections) {
        const start = intersections.length;
        raycast.call(this, ray, intersections);
        if (material.clippingPlanes) {
          for (let i = intersections.length - 1; i >= start; i--) {
            if (section.distanceToPoint(intersections[i].point) < 0) intersections.splice(i, 1);
          }
        }
      };
    });
  }, [modelGroup, material, lightweight, section]);

  const explodedOffset = useMemo(() => new THREE.Vector3(
    centroid.x * 1.5, centroid.y * 0.22, centroid.z * 1.6,
  ), [centroid]);
  useFrame((_, delta) => {
    if (!groupRef.current) return;
    if (sectionHeight !== undefined && groupRef.current.parent) {
      const parent = groupRef.current.parent;
      parent.updateWorldMatrix(true, false);
      section.normal.set(0, -1, 0);
      section.constant = sectionHeight;
      section.applyMatrix4(parent.matrixWorld);
    }
    const position = groupRef.current.position;
    const step = 1 - Math.exp(-8 * delta);
    if (exploded) position.lerp(explodedOffset, step);
    else position.multiplyScalar(1 - step);
  });

  if (!modelGroup) return null;

  return (
    <group
      ref={groupRef}
      userData={{ anatomy: meta }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(meta);
      }}
      onPointerEnter={(e) => {
        e.stopPropagation();
        onHover(meta);
        document.body.style.cursor = 'pointer';
      }}
      onPointerLeave={() => {
        onHover(null);
        document.body.style.cursor = 'default';
      }}
    >
      <primitive object={modelGroup} />

      {/* Interactive Leader-Line Label when selected or hovered */}
      {showLabel && (isSelected || isHovered) && (
        <Html
          position={[
            centroid.x + (centroid.x >= 0 ? 0.08 : -0.08),
            Math.min(centroid.y, sectionHeight ?? Infinity) + 0.04,
            centroid.z + 0.08
          ]}
          center
          distanceFactor={3}
          style={{ pointerEvents: 'none' }}
        >
          <div
            style={{
              background: 'rgba(15, 23, 42, 0.94)',
              border: `1.5px solid ${isSelected ? '#F59E0B' : '#06B6D4'}`,
              borderRadius: '8px',
              padding: '6px 12px',
              color: '#FFFFFF',
              fontFamily: "'Inter', sans-serif",
              whiteSpace: 'nowrap',
              boxShadow: isSelected ? '0 0 16px rgba(245, 158, 11, 0.4)' : '0 4px 12px rgba(0,0,0,0.5)',
              backdropFilter: 'blur(8px)',
              pointerEvents: 'none',
              animation: 'fadeIn 0.15s ease-out',
            }}
          >
            <div style={{ fontSize: '12px', fontWeight: 700, color: isSelected ? '#F59E0B' : '#38BDF8' }}>
              {meta.name}
            </div>
            <div style={{ fontSize: '10px', color: '#94A3B8', fontStyle: 'italic' }}>
              {meta.latin}
            </div>
            <div style={{ fontSize: '11px', color: '#CBD5E1', marginTop: '2px' }}>
              {meta.hindi}
            </div>
            {/* Leader dot */}
            <div
              style={{
                position: 'absolute',
                bottom: '-5px',
                left: centroid.x >= 0 ? '12px' : 'calc(100% - 12px)',
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                background: isSelected ? '#F59E0B' : '#06B6D4',
                boxShadow: `0 0 8px ${isSelected ? '#F59E0B' : '#06B6D4'}`,
              }}
            />
          </div>
        </Html>
      )}
    </group>
  );
}
