import * as THREE from 'three';
import { surface } from '../../engine/surface';
import { noise2 } from '../../engine/random';

// The land itself: dry-season grazing with a worn footpath, a long low ridge to the west with
// a hollow behind it, a rocky rise to the east and low hills on the horizon. One mesh, its
// grid fine near the middle and coarse far out.

/** Half the width of the land, in metres. */
export const EXTENT = 460;
/** The middle of the grazing, where the ground mesh is finest. */
export const CENTRE = new THREE.Vector2(-8, 12);
/** The hollow behind the ridge, and the rocky rise. */
export const HOLLOW: [number, number] = [-30, 16];
export const RISE: [number, number] = [36, 30];

const bump = (x: number, z: number, cx: number, cz: number, r: number) => Math.exp(-(((x - cx) / r) ** 2 + ((z - cz) / r) ** 2));

/** How far west of the footpath's line a point is, the path wandering a little as it runs north. */
export const offPath = (x: number, z: number) => x - (Math.sin(z * 0.045) * 1.6 + Math.sin(z * 0.013 + 1) * 3);

/** Height of the bare ground at world (x, z). */
export function landAt(x: number, z: number) {
  const dx = x - CENTRE.x, dz = z - CENTRE.y;
  const far = Math.min(1, Math.max(0, (Math.hypot(dx, dz) - 90) / 220));
  const swell = noise2(x * 0.05, z * 0.05) * 0.45 + noise2(x * 0.17 + 7, z * 0.15) * 0.07;
  // the ridge runs north to south, its crest wandering, lower towards its ends
  const crest = -17 + noise2(z * 0.04, 3) * 2.5;
  const ridge = Math.exp(-(((x - crest) / 6.5) ** 2)) * 2.4 * Math.exp(-(((z - 14) / 60) ** 2));
  const hollow = -0.55 * bump(x, z, HOLLOW[0], HOLLOW[1], 6);
  const rise = 3.2 * bump(x, z, RISE[0], RISE[1], 15);
  const hills = noise2(x * 0.012 + 3, z * 0.01) * 6 + Math.max(0, noise2(x * 0.006, z * 0.007 + 5)) * 22;
  return swell + ridge + hollow + rise + hills * far * far;
}

/** Warps a grid coordinate in [-1, 1] so cells are small near 0 and large at the edges. */
const warp = (u: number) => Math.sign(u) * Math.abs(u) ** 1.8;

/** How thick the grass stands at (x, z), 0..1: thin on the footpath and the stony rise. */
export function grassAt(x: number, z: number) {
  const path = THREE.MathUtils.smoothstep(Math.abs(offPath(x, z)), 0.5, 1.6);
  const stony = 1 - bump(x, z, RISE[0], RISE[1], 11);
  const patchy = THREE.MathUtils.smoothstep(noise2(x * 0.11 + 5, z * 0.09 - 2), -0.75, 0.2);
  return path * stony * patchy;
}

const SOIL = new THREE.Color('#8f5f3f'), STRAW = new THREE.Color('#b0945a'), GREEN = new THREE.Color('#77803f');

/** The ground's colour at (x, z): straw-dry grass, greener in the low ground, red earth on the path and where the grass is thin. */
export function landColour(x: number, z: number, out: THREE.Color) {
  const low = THREE.MathUtils.smoothstep(noise2(x * 0.03, z * 0.04 + 9), 0.1, 0.9);
  return out.copy(SOIL).lerp(STRAW, grassAt(x, z) * 0.85 + 0.1).lerp(GREEN, low * 0.45 * grassAt(x, z));
}

const groundMaterial = () => surface(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 'ground037', { size: 3.2, detail: 0.6, relief: 0.8 });

/** The ground mesh. `extra(x, z)` lifts or dents it locally and is added to landAt. */
export function buildTerrain(extra: (x: number, z: number) => number = () => 0, cells = 340) {
  const g = new THREE.PlaneGeometry(2, 2, cells, cells);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = CENTRE.x + warp(p.getX(i)) * EXTENT, z = CENTRE.y + warp(p.getZ(i)) * EXTENT;
    p.setXYZ(i, x, landAt(x, z) + extra(x, z), z);
    landColour(x, z, c);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, groundMaterial());
  mesh.receiveShadow = true;
  mesh.name = 'terrain';
  return { mesh };
}

/** A round of finely modelled ground laid into the land, for marks too small for the ground mesh. */
export interface Patch {
  at: [number, number];
  radius: number;
  /** Recolours the ground inside it. */
  tint?: (x: number, z: number, colour: THREE.Color) => void;
}

/** The mesh of a patch: `height(x, z)` inside, its rim tucked under the land around it. */
export function buildPatch(patch: Patch, height: (x: number, z: number) => number, cells = 56) {
  const g = new THREE.PlaneGeometry(2, 2, cells, cells);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute, colors = new Float32Array(p.count * 3), c = new THREE.Color();
  const [cx, cz] = patch.at, r = patch.radius;
  for (let i = 0; i < p.count; i++) {
    // the square grid pulled into a disc
    const u = p.getX(i), v = p.getZ(i), k = Math.max(Math.abs(u), Math.abs(v)) / (Math.hypot(u, v) || 1);
    const x = cx + u * k * r, z = cz + v * k * r, d = Math.hypot(x - cx, z - cz);
    p.setXYZ(i, x, height(x, z) - 0.25 * THREE.MathUtils.smoothstep(d, r * 0.8, r), z);
    landColour(x, z, c);
    patch.tint?.(x, z, c);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, groundMaterial());
  mesh.receiveShadow = true;
  return mesh;
}

/** How far the land is pushed down to make room for a patch. */
export const underPatch = (patch: Patch, x: number, z: number) => 0.15 * (1 - THREE.MathUtils.smoothstep(Math.hypot(x - patch.at[0], z - patch.at[1]), patch.radius * 0.6, patch.radius));
