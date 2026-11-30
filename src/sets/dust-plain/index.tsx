import * as THREE from 'three';
import { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { publicUrl } from '../../engine/types';
import { buildTerrain, plainAt } from './terrain';

export * from './terrain';
export * from './sky';
export * from './weather';

// A dust plain at the end of the world: cracked ground, a dead tree, two wrecked cars, and on
// a sandy rise an old concrete bunker, the vault. The track runs north (+z) from the tree to
// the vault. Every prop is a real scanned or modelled object (see assets/CREDITS.md).

type V3 = [number, number, number];
export interface Placement { at: V3; turn: number; size: number; sink?: number }

/** Where things stand on the plain. `size` is the prop's real height (or length for cars), in metres. */
export const PLACES = {
  tree: { at: [4.5, 0, -80], turn: 0.6, size: 5.2, sink: 0.15 } as Placement,
  wreck: { at: [-6.5, 0, -63], turn: 2.1, size: 4.4, sink: 0.25 } as Placement,
  rusted: { at: [7.5, 0, -51], turn: -0.5, size: 4.2, sink: 0.3 } as Placement,
  vault: { at: [3, 0, 34], turn: Math.PI, size: 11.5, sink: 2.2 } as Placement,
};

const prop = (name: string) => publicUrl(`assets/props/${name}.glb`);

/** A copy of `src` scaled to `size` along `axis`, standing on its own base at the origin. */
export function fitProp(src: THREE.Object3D, size: number, axis: 'x' | 'y' | 'z' = 'y') {
  const o = src.clone(true);
  o.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(o), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
  const k = size / s[axis];
  o.scale.multiplyScalar(k);
  o.position.set(-c.x * k, -b.min.y * k, -c.z * k);
  const holder = new THREE.Group();
  holder.add(o);
  holder.traverse((m) => { if ((m as THREE.Mesh).isMesh) m.castShadow = m.receiveShadow = true; });
  return holder;
}

function place(o: THREE.Object3D, p: Placement) {
  o.position.set(p.at[0], plainAt(p.at[0], p.at[2]) - (p.sink ?? 0), p.at[2]);
  o.rotation.y = p.turn;
  return o;
}

/** Heights of a mesh's top surface on a grid, found by casting rays straight down. */
class HeightGrid {
  data: Float32Array;
  constructor(public min: THREE.Vector2, public max: THREE.Vector2, public step: number, obj: THREE.Object3D) {
    const nx = Math.ceil((max.x - min.x) / step) + 1, nz = Math.ceil((max.y - min.y) / step) + 1;
    this.data = new Float32Array(nx * nz).fill(-Infinity);
    const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), o = new THREE.Vector3();
    obj.updateMatrixWorld(true);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      ray.set(o.set(min.x + i * step, 200, min.y + j * step), down);
      const hit = ray.intersectObject(obj, true)[0];
      if (hit) this.data[j * nx + i] = hit.point.y;
    }
  }
  at(x: number, z: number) {
    const nx = Math.ceil((this.max.x - this.min.x) / this.step) + 1, nz = this.data.length / nx;
    const fx = (x - this.min.x) / this.step, fz = (z - this.min.y) / this.step;
    if (fx < 0 || fz < 0 || fx > nx - 1 || fz > nz - 1) return -Infinity;
    const i = Math.min(nx - 2, Math.floor(fx)), j = Math.min(nz - 2, Math.floor(fz)), u = fx - i, v = fz - j;
    const d = this.data, h = (a: number, b: number) => d[b * nx + a];
    const corners = [h(i, j), h(i + 1, j), h(i, j + 1), h(i + 1, j + 1)];
    if (corners.some((c) => c === -Infinity)) return Math.max(...corners);
    return (corners[0] * (1 - u) + corners[1] * u) * (1 - v) + (corners[2] * (1 - u) + corners[3] * u) * v;
  }
}

let vaultGround: HeightGrid | null = null;

/** Height of whatever anyone stands on at world (x, z): the plain, or the vault's rise. */
export function groundAt(x: number, z: number) {
  const g = plainAt(x, z);
  return vaultGround ? Math.max(g, vaultGround.at(x, z)) : g;
}

export interface DustPlain {
  group: THREE.Group;
  terrain: ReturnType<typeof buildTerrain>;
  vault: THREE.Object3D;
}

/** The whole set, built once its models have loaded. */
export function useDustPlain(): DustPlain {
  const [tree, wreck, rusted, vault] = useGLTF(['dead-tree', 'car-wreck', 'rusted-car', 'vault-bunker'].map(prop));
  return useMemo(() => {
    const group = new THREE.Group();
    const terrain = buildTerrain();
    group.add(terrain.mesh);
    group.add(place(fitProp(tree.scene, PLACES.tree.size), PLACES.tree));
    group.add(place(fitProp(wreck.scene, PLACES.wreck.size, 'z'), PLACES.wreck));
    group.add(place(fitProp(rusted.scene, PLACES.rusted.size, 'x'), PLACES.rusted));
    const v = place(fitProp(vault.scene, PLACES.vault.size), PLACES.vault);
    group.add(v);
    group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(v);
    vaultGround = new HeightGrid(new THREE.Vector2(box.min.x, box.min.z), new THREE.Vector2(box.max.x, box.max.z), 0.5, v);
    return { group, terrain, vault: v };
  }, [tree, wreck, rusted, vault]);
}
