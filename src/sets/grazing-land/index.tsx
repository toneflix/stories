import * as THREE from 'three';
import { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { publicUrl } from '../../engine/types';
import { fitProp, HeightGrid } from '../../engine/props';
import { rng } from '../../engine/random';
import { useStoryFrame } from '../../engine/clock';
import { buildPatch, buildTerrain, grassAt, landAt, RISE, underPatch, type Patch } from './terrain';

export * from './terrain';
export * from './sky';

// Grazing land at the edge of a village: dry grass and red earth, a footpath running north to
// a herder's compound (a round mud hut and a goat pen), acacias, termite mounds, a long ridge
// to the west with a hollow behind it and a rocky rise to the east. Every prop is a real
// scanned or modelled object (see assets/CREDITS.md).

type V3 = [number, number, number];
export interface Placement { at: V3; turn: number; size: number; sink?: number }

/** The compound: the hut, and the middle of the pen. */
export const HOME = { hut: [13, 0, 92] as V3, pen: [3, 0, 86] as V3, penRadius: 4.6, gate: Math.PI };

/** Where things stand. `size` is the prop's real height in metres (width for the rock rise). */
export const PLACES = {
  acacias: [
    { at: [7, 0, -6], turn: 0.4, size: 6.4, sink: 0.1 }, { at: [-10, 0, 33], turn: 2.2, size: 5.4, sink: 0.1 },
    { at: [-38, 0, 25], turn: 4.0, size: 6.8, sink: 0.1 }, { at: [24, 0, 52], turn: 1.1, size: 6.0, sink: 0.1 },
    { at: [20, 0, 96], turn: 5.2, size: 7.2, sink: 0.1 }, { at: [-52, 0, -14], turn: 3.1, size: 6.2, sink: 0.1 },
    { at: [52, 0, -24], turn: 0.9, size: 7.0, sink: 0.1 }, { at: [-70, 0, 66], turn: 2.7, size: 7.5, sink: 0.1 },
    { at: [-24, 0, 120], turn: 1.7, size: 6.6, sink: 0.1 }, { at: [70, 0, 84], turn: 4.4, size: 7.8, sink: 0.1 },
    { at: [-96, 0, 10], turn: 0.2, size: 8.2, sink: 0.1 }, { at: [-58, 0, 118], turn: 5.6, size: 7.0, sink: 0.1 },
  ] as Placement[],
  boulders: [
    { at: [-19, 0, 8], turn: 0.3, size: 0.9, sink: 0.1 }, { at: [-34.5, 0, 11.5], turn: 2.0, size: 0.7, sink: 0.08 },
    { at: [4, 0, 24], turn: 4.1, size: 0.6, sink: 0.08 }, { at: [-13, 0, 44], turn: 1.4, size: 1.2, sink: 0.15 },
    { at: [-26, 0, 22.5], turn: 5.0, size: 0.5, sink: 0.06 }, { at: [16, 0, 4], turn: 3.3, size: 0.8, sink: 0.1 },
  ] as Placement[],
  mounds: [{ at: [-23, 0, 28], turn: 1.0, size: 2.6, sink: 0.4 }, { at: [17, 0, 15], turn: 3.6, size: 2.0, sink: 0.35 }] as Placement[],
  rocks: { at: [RISE[0], 0, RISE[1]], turn: 0.7, size: 30, sink: 1.5 } as Placement,
  hut: { at: HOME.hut, turn: -2.2, size: 3.7, sink: 0.05 } as Placement,
};

const prop = (name: string) => publicUrl(`assets/props/${name}.glb`);

let dent: (x: number, z: number) => number = () => 0;
let rocks: HeightGrid | null = null;

/** Height of whatever anyone stands on at world (x, z): the land, or the rocks of the rise. */
export function groundAt(x: number, z: number) {
  const g = landAt(x, z) + dent(x, z);
  return rocks ? Math.max(g, rocks.at(x, z)) : g;
}

function place(o: THREE.Object3D, p: Placement) {
  o.position.set(p.at[0], landAt(p.at[0], p.at[2]) - (p.sink ?? 0), p.at[2]);
  o.rotation.y = p.turn;
  return o;
}

/** Each clump of a grass model as its own geometry: standing on its base at the origin, one unit tall. */
function clumps(src: THREE.Object3D) {
  src.updateMatrixWorld(true);
  const out: { geometry: THREE.BufferGeometry; material: THREE.Material }[] = [];
  src.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const g = m.geometry.clone();
    // positions come quantized: unpack to floats before baking the node's transform
    for (const name of ['position', 'normal']) {
      const a = g.getAttribute(name) as THREE.BufferAttribute | undefined;
      if (!a) continue;
      const f = new Float32Array(a.count * 3);
      for (let i = 0; i < a.count; i++) { f[i * 3] = a.getX(i); f[i * 3 + 1] = a.getY(i); f[i * 3 + 2] = a.getZ(i); }
      g.setAttribute(name, new THREE.BufferAttribute(f, 3));
    }
    g.applyMatrix4(m.matrixWorld);
    g.computeBoundingBox();
    const b = g.boundingBox!, c = b.getCenter(new THREE.Vector3()), k = 1 / (b.max.y - b.min.y);
    g.translate(-c.x, -b.min.y, -c.z);
    g.scale(k, k, k);
    out.push({ geometry: g, material: m.material as THREE.Material });
  });
  return out;
}

/** Dry grass in clumps over the grazing, thick where `grassAt` says, bending in the evening air. */
function grass(src: THREE.Object3D, count: number, bare: Patch[]) {
  const group = new THREE.Group(), time = { value: 0 };
  const kinds = clumps(src), r = rng(11);
  const per = Math.ceil(count / kinds.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), tint = new THREE.Color();
  for (const kind of kinds) {
    const mat = (kind.material as THREE.MeshStandardMaterial).clone();
    mat.alphaTest = 0.4; mat.transparent = false; mat.side = THREE.DoubleSide; mat.roughness = 1; mat.metalness = 0;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = time;
      sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float bendAt = instanceMatrix[3].x * 0.31 + instanceMatrix[3].z * 0.27;
        float bend = (sin(uTime * 1.3 + bendAt) + sin(uTime * 2.9 + bendAt * 1.7) * 0.4) * 0.05 * position.y * position.y;
        transformed.x += bend; transformed.z += bend * 0.5;`)
        // lit like the ground it stands on
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n objectNormal = normalize(vec3(0.0, 1.0, 0.0) + objectNormal * 0.5);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);').replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb = mix(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)) * vec3(1.2, 1.0, 0.6), diffuseColor.rgb, 0.3);`);
    };
    const mesh = new THREE.InstancedMesh(kind.geometry, mat, per);
    let n = 0;
    for (let tries = 0; n < per && tries < per * 12; tries++) {
      const x = -50 + r() * 76, z = -28 + r() * 84;
      if (r() > grassAt(x, z) || bare.some((b) => Math.hypot(x - b.at[0], z - b.at[1]) < b.radius * 0.8)) continue;
      const tall = 0.32 + r() * 0.38;
      m4.compose(new THREE.Vector3(x, groundAt(x, z) - 0.03, z), q.setFromAxisAngle(up, r() * Math.PI * 2), new THREE.Vector3(tall * (0.9 + r() * 0.5), tall, tall * (0.9 + r() * 0.5)));
      mesh.setMatrixAt(n, m4);
      mesh.setColorAt(n, tint.setHSL(0.12 + r() * 0.04, 0.3 + r() * 0.15, 0.6 + r() * 0.2).multiplyScalar(1.6));
      n++;
    }
    mesh.count = n;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  return { group, time };
}

/** The pen: fence panels set in a ring, with a gap for the gate. */
function pen(src: THREE.Object3D) {
  const group = new THREE.Group();
  const panel = fitProp(src, 1.25);
  const box = new THREE.Box3().setFromObject(panel), wide = box.max.x - box.min.x;
  const n = Math.round((2 * Math.PI * HOME.penRadius) / wide);
  for (let i = 0; i < n; i++) {
    const a = HOME.gate + ((i + 1) / (n + 1)) * Math.PI * 2;
    const p = panel.clone(true), x = HOME.pen[0] + Math.sin(a) * HOME.penRadius, z = HOME.pen[2] + Math.cos(a) * HOME.penRadius;
    p.position.set(x, landAt(x, z) - 0.05, z);
    p.rotation.y = a;
    group.add(p);
  }
  return group;
}

export interface GrazingLand { group: THREE.Group }
export interface LandMarks {
  /** Dents or lifts the ground for a story. */
  dent?: (x: number, z: number) => number;
  /** Where the dents are too small for the ground mesh and need ground of their own. */
  patches?: Patch[];
  tufts?: number;
}

/** The whole set, built once its models have loaded. */
export function useGrazingLand({ dent: extra = () => 0, patches = [], tufts = 5200 }: LandMarks = {}): GrazingLand {
  const [acacia, rock, boulder, mound, hut, tuft, fence] = useGLTF(['acacia', 'rock-outcrop', 'boulder', 'termite-mound', 'mud-hut', 'grass-patches', 'wooden-fence'].map(prop));
  const land = useMemo(() => {
    dent = extra;
    const group = new THREE.Group();
    group.add(buildTerrain((x, z) => extra(x, z) - patches.reduce((a, p) => a + underPatch(p, x, z), 0)).mesh);
    for (const p of patches) group.add(buildPatch(p, (x, z) => landAt(x, z) + extra(x, z)));
    for (const p of PLACES.acacias) group.add(place(fitProp(acacia.scene, p.size), p));
    for (const p of PLACES.boulders) group.add(place(fitProp(boulder.scene, p.size), p));
    for (const p of PLACES.mounds) group.add(place(fitProp(mound.scene, p.size), p));
    group.add(place(fitProp(hut.scene, PLACES.hut.size), PLACES.hut));
    group.add(pen(fence.scene));
    const r = place(fitProp(rock.scene, PLACES.rocks.size, 'x'), PLACES.rocks);
    group.add(r);
    group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(r);
    rocks = new HeightGrid(new THREE.Vector2(box.min.x, box.min.z), new THREE.Vector2(box.max.x, box.max.z), 0.5, r);
    const g = grass(tuft.scene, tufts, patches);
    group.add(g.group);
    return { group, time: g.time };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [acacia, rock, boulder, mound, hut, tuft, fence]);
  useStoryFrame(({ idle }) => { land.time.value = idle; });
  return land;
}
