import * as THREE from 'three';
import { surface } from '../../engine/surface';
import { noise2 } from '../../engine/random';

// The plain itself: cracked flat ground near the track, rising into low dunes and ridges
// towards the horizon. One mesh, its grid fine near the middle and coarse far out.

/** Half the width of the plain, in metres. */
export const EXTENT = 420;
/** The middle of the walk, where the ground mesh is finest. */
export const CENTRE = new THREE.Vector2(0, -30);

/** Height of the bare ground at world (x, z). */
export function plainAt(x: number, z: number) {
  const dx = x - CENTRE.x, dz = z - CENTRE.y;
  const far = Math.min(1, Math.max(0, (Math.hypot(dx * 0.8, dz * 0.5) - 45) / 160));
  // gentle swells underfoot, dunes and ridges further out
  const near = noise2(x * 0.06, z * 0.06) * 0.35 + noise2(x * 0.21 + 7, z * 0.19) * 0.06;
  const dunes = noise2(x * 0.018 + 3, z * 0.014) * 4 + Math.max(0, noise2(x * 0.007, z * 0.009 + 5)) * 14;
  return near + dunes * far * far;
}

/** Warps a grid coordinate in [-1, 1] so cells are small near 0 and large at the edges. */
const warp = (u: number) => Math.sign(u) * Math.abs(u) ** 1.7;

export interface TerrainUniforms {
  /** How wet the ground is (0 dry, 1 soaked): darker and glossier. */
  uWet: { value: number };
}

/** The ground mesh. `extra(x, z)` lifts it locally (e.g. under a mound) and is added to plainAt. */
export function buildTerrain(extra: (x: number, z: number) => number = () => 0, cells = 320) {
  const g = new THREE.PlaneGeometry(2, 2, cells, cells);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(p.count * 3);
  const dust = new THREE.Color('#c39a6c'), crack = new THREE.Color('#a77f58'), pale = new THREE.Color('#d8bb92');
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = CENTRE.x + warp(p.getX(i)) * EXTENT, z = CENTRE.y + warp(p.getZ(i)) * EXTENT;
    p.setXYZ(i, x, plainAt(x, z) + extra(x, z), z);
    // pale wind-blown sand in drifts over the darker crusted ground
    const k = THREE.MathUtils.smoothstep(noise2(x * 0.09 + 11, z * 0.07 - 4), -0.2, 0.6);
    c.copy(crack).lerp(dust, k).lerp(pale, THREE.MathUtils.smoothstep(noise2(x * 0.03, z * 0.04 + 9), 0.3, 0.9) * 0.6);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const uniforms: TerrainUniforms = { uWet: { value: 0 } };
  const mat = surface(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 'ground031', { size: 5, detail: 0.55, relief: 0.6 });
  const prev = mat.onBeforeCompile.bind(mat);
  mat.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    sh.uniforms.uWet = uniforms.uWet;
    sh.fragmentShader = 'uniform float uWet;\n' + sh.fragmentShader
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.35, uWet);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        diffuseColor.rgb *= mix(1.0, 0.55, uWet);`);
  };
  const mesh = new THREE.Mesh(g, mat);
  mesh.receiveShadow = true;
  mesh.name = 'terrain';
  return { mesh, uniforms };
}
