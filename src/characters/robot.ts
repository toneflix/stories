import * as THREE from 'three';
import { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { publicUrl } from '../engine/types';
import { fitProp } from '../sets/dust-plain';

// Grandpa's robot in Seed Vault: "Wasteland Robot" by luddepubde (CC BY 4.0), a small tracked
// scavenger with a lamp head on a raised arm. The model is one mesh; its head is cut free at
// load (every piece above the arm's top) so it can look about, and a lamp shines from its lens.

/** Height of the robot to the top of its head, in metres. */
export const ROBOT_HEIGHT = 1.05;
/** Pieces whose lowest point is above this share of the height belong to the head. */
const HEAD_FROM = 0.765;

export interface Robot {
  root: THREE.Group;
  /** Turns with the head: yaw about y, then tilt about x. Front is +z. */
  head: THREE.Group;
  /** The lens, in head space, and the light it throws. */
  lamp: THREE.SpotLight;
  lens: THREE.Mesh;
  /** Where the jerrycan rides, in robot space. */
  deck: THREE.Vector3;
  /** Rust and dust over everything (0 as found, 1 years later). */
  setAge(k: number): void;
}

/** Splits a mesh's triangles by connected piece: `pick(min y of piece)` says which go to the second mesh. */
function split(mesh: THREE.Mesh, pick: (minY: number) => boolean) {
  const g = mesh.geometry.index ? mesh.geometry : mesh.geometry.toNonIndexed();
  const p = g.attributes.position as THREE.BufferAttribute, idx = g.index ? Array.from(g.index.array) : Array.from({ length: p.count }, (_, i) => i);
  const parent = Int32Array.from({ length: p.count }, (_, i) => i);
  const find = (x: number): number => { while (parent[x] !== x) x = parent[x] = parent[parent[x]]; return x; };
  const seen = new Map<string, number>();
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
    const j = seen.get(k);
    if (j === undefined) seen.set(k, i); else parent[find(i)] = find(j);
  }
  for (let t = 0; t < idx.length; t += 3) { parent[find(idx[t + 1])] = find(idx[t]); parent[find(idx[t + 2])] = find(idx[t]); }
  const low = new Map<number, number>();
  for (let i = 0; i < p.count; i++) { const r = find(i); low.set(r, Math.min(low.get(r) ?? Infinity, p.getY(i))); }
  const a: number[] = [], b: number[] = [];
  for (let t = 0; t < idx.length; t += 3) (pick(low.get(find(idx[t]))!) ? b : a).push(idx[t], idx[t + 1], idx[t + 2]);
  const ga = g.clone(), gb = g.clone();
  ga.setIndex(a); gb.setIndex(b);
  return [ga, gb];
}

/** Bounds of the vertices a geometry's triangles actually use. */
function usedBox(g: THREE.BufferGeometry) {
  const p = g.attributes.position as THREE.BufferAttribute, box = new THREE.Box3(), v = new THREE.Vector3();
  for (const i of g.index!.array) box.expandByPoint(v.fromBufferAttribute(p, i));
  return box;
}

export function useRobot(): Robot {
  const gltf = useGLTF(publicUrl('assets/props/wasteland-robot.glb'));
  return useMemo(() => {
    const fitted = fitProp(gltf.scene, ROBOT_HEIGHT);
    fitted.updateMatrixWorld(true);
    // bake the fit into one mesh in robot space, so the cut works in metres
    let src: THREE.Mesh | null = null;
    fitted.traverse((o) => { if ((o as THREE.Mesh).isMesh && !src) src = o as THREE.Mesh; });
    const mesh = src! as THREE.Mesh;
    const geo = mesh.geometry.clone();
    // positions and normals come quantized: unpack to floats, or baking the fit clamps them
    for (const name of ['position', 'normal']) {
      const a = geo.getAttribute(name) as THREE.BufferAttribute | undefined;
      if (!a) continue;
      const f = new Float32Array(a.count * 3);
      for (let i = 0; i < a.count; i++) { f[i * 3] = a.getX(i); f[i * 3 + 1] = a.getY(i); f[i * 3 + 2] = a.getZ(i); }
      geo.setAttribute(name, new THREE.BufferAttribute(f, 3));
    }
    geo.applyMatrix4(mesh.matrixWorld);
    const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
    const [bodyGeo, headGeo] = split(new THREE.Mesh(geo), (y) => y > ROBOT_HEIGHT * HEAD_FROM);
    const box = usedBox(headGeo);
    // the head pivots where it sits on the arm: the bottom of the head, at its back
    const pivot = new THREE.Vector3((box.min.x + box.max.x) / 2, box.min.y, box.min.z + (box.max.z - box.min.z) * 0.3);
    headGeo.translate(-pivot.x, -pivot.y, -pivot.z);

    const root = new THREE.Group();
    const body = new THREE.Mesh(bodyGeo, mat);
    const head = new THREE.Group();
    head.position.copy(pivot);
    const headMesh = new THREE.Mesh(headGeo, mat);
    head.add(headMesh);
    root.add(body, head);
    for (const m of [body, headMesh]) m.castShadow = m.receiveShadow = true;

    // the lens: a glowing disc at the front of the head, and its beam
    const front = new THREE.Vector3(0, (box.max.y - box.min.y) * 0.45, box.max.z - pivot.z + 0.005);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.035, 24), new THREE.MeshBasicMaterial({ color: '#000', toneMapped: false }));
    lens.position.copy(front);
    head.add(lens);
    const lamp = new THREE.SpotLight('#ffe2b0', 0, 14, 0.5, 0.6, 1.5);
    lamp.position.copy(front);
    lamp.target.position.copy(front).add(new THREE.Vector3(0, -0.3, 1));
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(512, 512);
    lamp.shadow.bias = -0.001;
    head.add(lamp, lamp.target);

    const bb = usedBox(bodyGeo);
    const deck = new THREE.Vector3(0, bb.max.y * 0.52, bb.min.z + (bb.max.z - bb.min.z) * 0.22);

    // years in the sun: paint fades, rust and dust come up
    const fresh = mat.color.clone(), aged = new THREE.Color('#9a6a48');
    const setAge = (k: number) => { mat.color.copy(fresh).lerp(aged, k * 0.7); mat.roughness = 0.6 + k * 0.4; };
    return { root, head, lamp, lens, deck, setAge };
  }, [gltf]);
}
