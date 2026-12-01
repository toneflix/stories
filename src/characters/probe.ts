import * as THREE from 'three';
import { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { publicUrl } from '../engine/types';

// The probe: "Scifi Drone 1.1" by Jj.Mmhh (CC BY 4.0), kept folded shut as a black orb with
// one orange eye. It hovers, turns its eye on things and glows; it never unfolds.

/** The orb's width in metres. */
export const PROBE_SIZE = 0.34;

export interface Probe {
  /** The orb, centred on its own origin, its eye looking along +z. */
  root: THREE.Group;
  /** The light its eye throws on whatever is near. */
  light: THREE.PointLight;
  /** How brightly the eye burns, 0 (dead) to 1, and the colour of its light. */
  glow(k: number, colour?: THREE.ColorRepresentation): void;
}

export function useProbe(): Probe {
  const src = useGLTF(publicUrl('assets/props/probe.glb'));
  return useMemo(() => {
    const body = cloneSkinned(src.scene) as THREE.Group;
    // the first frame of its clip is the orb folded shut
    const mixer = new THREE.AnimationMixer(body);
    const fold = mixer.clipAction(src.animations[0]);
    fold.play();
    fold.time = 0;
    mixer.update(0);
    body.updateMatrixWorld(true);
    const box = new THREE.Box3(), materials: THREE.MeshStandardMaterial[] = [];
    body.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (!m.isSkinnedMesh) return;
      m.computeBoundingBox();
      box.union(m.boundingBox!.clone().applyMatrix4(m.matrixWorld));
      m.castShadow = true;
      m.frustumCulled = false;
      m.material = (m.material as THREE.MeshStandardMaterial).clone();
      materials.push(m.material as THREE.MeshStandardMaterial);
    });
    const size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3());
    const k = PROBE_SIZE / Math.max(size.x, size.y, size.z);
    body.scale.multiplyScalar(k);
    body.position.copy(centre).multiplyScalar(-k);
    const root = new THREE.Group();
    const light = new THREE.PointLight('#ff9a4a', 0, 7, 2);
    light.position.set(0, 0, PROBE_SIZE * 0.6);
    root.add(body, light);
    return {
      root, light,
      glow(g, colour = '#ff9a4a') {
        for (const m of materials) m.emissiveIntensity = 0.02 + g * 3;
        light.color.set(colour);
        light.intensity = g * 2.2;
      },
    };
  }, [src]);
}
