import * as THREE from 'three';

// Helpers for placing real models in a set.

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

/** Heights of a mesh's top surface on a grid, found by casting rays straight down. */
export class HeightGrid {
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
