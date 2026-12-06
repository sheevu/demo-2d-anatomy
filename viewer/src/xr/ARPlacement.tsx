import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Group, Matrix4, Object3D, Quaternion, Raycaster, Vector3 } from 'three';
import type { AnatomyAR, ARTracking } from './useAnatomyAR';
import type { ModelMeta } from '../components/RealAnatomyMesh';

const up = new Vector3(0, 1, 0);

export function ARPlacement({ ar, tracking, selectModel, children }: {
  ar: AnatomyAR;
  tracking: ARTracking;
  selectModel: (model: ModelMeta) => void;
  children: ReactNode;
}) {
  const gl = useThree((state) => state.gl);
  const model = useRef<Group>(null);
  const reticle = useRef<Group>(null);
  const placement = useMemo(() => ({
    canPlace: false,
    anchor: null as XRAnchor | null,
    generation: 0,
    position: new Vector3(),
    normal: new Vector3(),
    surfaceRotation: new Quaternion(),
    preview: new Object3D(),
    surfaceMatrix: new Matrix4(),
    placed: false,
    wall: false,
    ray: new Raycaster(),
    rayRotation: new Quaternion(),
  }), []);

  const { session, hits } = tracking;
  const { resetCount, setPlaced } = ar;

  useEffect(() => {
    if (model.current) model.current.visible = false;
    return () => {
      placement.generation++;
      placement.anchor?.delete();
      placement.anchor = null;
      placement.placed = false;
      placement.canPlace = false;
    };
  }, [placement, resetCount]);

  useEffect(() => {
    function select(event: XRInputSourceEvent) {
      const space = gl.xr.getReferenceSpace();
      if (!space || !model.current) return;
      if (!placement.placed) {
        if (!placement.canPlace) return;
        placement.position.copy(placement.preview.position);
        placement.placed = true;
        setPlaced(true);
        const generation = placement.generation;
        const { x, y, z } = placement.position;
        const transform = new XRRigidTransform({ x, y, z });
        void event.frame.createAnchor?.(transform, space).then((anchor) => {
          if (generation === placement.generation) placement.anchor = anchor;
          else anchor.delete();
        }).catch(() => undefined);
        return;
      }

      const pose = event.frame.getPose(event.inputSource.targetRaySpace, space);
      if (!pose) return;
      const { position, orientation } = pose.transform;
      placement.ray.ray.origin.set(position.x, position.y, position.z);
      placement.rayRotation.set(orientation.x, orientation.y, orientation.z, orientation.w);
      placement.ray.ray.direction.set(0, 0, -1).applyQuaternion(placement.rayRotation);
      for (const intersection of placement.ray.intersectObject(model.current, true)) {
        let object: Object3D | null = intersection.object;
        while (object && object !== model.current) {
          const meta: ModelMeta | undefined = object.userData.anatomy;
          if (meta) {
            selectModel(meta);
            return;
          }
          object = object.parent;
        }
      }
    }

    session.addEventListener('select', select);
    return () => session.removeEventListener('select', select);
  }, [gl, placement, selectModel, session, setPlaced]);

  useFrame((_, __, frame) => {
    const space = gl.xr.getReferenceSpace();
    const marker = reticle.current;
    const group = model.current;
    if (!frame || !space || !marker || !group) return;
    if (placement.placed) {
      marker.visible = false;
      if (placement.anchor) {
        const pose = frame.getPose(placement.anchor.anchorSpace, space);
        if (pose) {
          const { x, y, z } = pose.transform.position;
          placement.position.set(x, y, z);
        }
      }
      group.visible = true;
      group.position.copy(placement.position);
      if (placement.wall) group.position.addScaledVector(placement.normal, 0.14 * ar.scale);
      group.quaternion.copy(placement.surfaceRotation);
      group.rotateY(ar.angle * Math.PI / 180);
      return;
    }

    group.visible = false;
    placement.canPlace = false;
    marker.visible = false;
    const viewer = frame.getViewerPose(space);
    if (!viewer) return;
    const camera = viewer.transform.position;
    for (const hit of frame.getHitTestResults(hits)) {
      const pose = hit.getPose(space);
      if (!pose) continue;
      placement.surfaceMatrix.fromArray(pose.transform.matrix);
      placement.preview.position.setFromMatrixPosition(placement.surfaceMatrix);
      placement.preview.quaternion.setFromRotationMatrix(placement.surfaceMatrix);
      placement.normal.copy(up).applyQuaternion(placement.preview.quaternion);
      placement.wall = Math.abs(placement.normal.y) < 0.35;
      if (!placement.wall && placement.normal.y < 0.75) continue;
      const { x, z } = placement.preview.position;
      const yaw = placement.wall
        ? Math.atan2(placement.normal.x, placement.normal.z)
        : Math.atan2(camera.x - x, camera.z - z);
      placement.surfaceRotation.setFromAxisAngle(up, yaw);
      placement.canPlace = true;
      marker.position.copy(placement.preview.position);
      marker.quaternion.copy(placement.preview.quaternion);
      marker.visible = true;
      break;
    }
  });

  return (
    <>
      <group ref={reticle} visible={false}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.055, 0.067, 32]} />
          <meshBasicMaterial color="#6bfde0" depthWrite={false} />
        </mesh>
      </group>
      <group ref={model} visible={false}>
        <group scale={ar.scale}>
          <group position={[0, placement.wall ? 0 : 1, 0]}>{children}</group>
        </group>
      </group>
    </>
  );
}
