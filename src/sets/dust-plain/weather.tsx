import * as THREE from 'three';
import { useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import { useStoryFrame } from '../../engine/clock';
import { MOBILE } from '../../engine/Player';
import { rng } from '../../engine/random';

// Blowing dust and falling rain around the camera. Each grain or drop is placed from story
// time alone (wrapped in a box that travels with the camera), so every render matches.

const WRAP_GLSL = /* glsl */ `
uniform float uTime, uAmount;
uniform vec3 uCentre, uBox, uVel;
attribute vec4 seed;
vec3 wrapped() {
  vec3 p = seed.xyz * uBox + uVel * uTime * (0.7 + seed.w * 0.6);
  return uCentre + mod(p - uCentre + uBox * 0.5, uBox) - uBox * 0.5;
}`;

function seeds(n: number, s: number) {
  const r = rng(s), a = new Float32Array(n * 4);
  for (let i = 0; i < a.length; i++) a[i] = r();
  return a;
}

/** Blowing dust: soft grains streaming downwind, `amount(t)` 0..1, wind along `wind` (m/s). */
export function BlowingDust({ amount, wind }: { amount: (t: number) => number; wind: THREE.Vector3 }) {
  const { camera, gl } = useThree((s) => ({ camera: s.camera, gl: s.gl }));
  const px = useMemo(() => new THREE.Vector2(), []);
  const pts = useMemo(() => {
    const n = MOBILE ? 6000 : 14000;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seeds(n, 5), 4));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: true,
      uniforms: { ...THREE.UniformsLib.fog, uTime: { value: 0 }, uAmount: { value: 0 }, uCentre: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(30, 8, 30) }, uVel: { value: wind.clone() }, uColor: { value: new THREE.Color('#c8a477') }, uPx: { value: 1 } },
      vertexShader: WRAP_GLSL + `
        uniform float uPx;
        varying float vA;
        #include <fog_pars_vertex>
        void main() {
          vec3 p = wrapped();
          p.y = uCentre.y - 2.0 + seed.y * 8.0 + sin(uTime * 2.3 + seed.x * 40.0) * 0.2;
          vec4 mvPosition = viewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          gl_PointSize = min((0.012 + seed.w * 0.025) * 1100.0 / -mvPosition.z, 9.0) * uPx;
          vA = uAmount * step(seed.z, uAmount) * smoothstep(0.8, 3.0, -mvPosition.z);
          #include <fog_vertex>
        }`,
      fragmentShader: `
        uniform vec3 uColor; varying float vA;
        #include <fog_pars_fragment>
        void main() {
          float d = length(gl_PointCoord - 0.5);
          gl_FragColor = vec4(uColor, smoothstep(0.5, 0.0, d) * vA * 0.75);
          #include <fog_fragment>
        }`,
    });
    const p = new THREE.Points(g, m);
    p.frustumCulled = false;
    return p;
  }, [wind]);
  useStoryFrame(({ t }) => {
    const u = (pts.material as THREE.ShaderMaterial).uniforms;
    u.uTime.value = t; u.uAmount.value = amount(t);
    u.uCentre.value.copy(camera.position);
    // grains keep their size on screen at any resolution
    u.uPx.value = gl.getDrawingBufferSize(px).y / 1000;
    pts.visible = u.uAmount.value > 0.01;
  });
  return <primitive object={pts} />;
}

/** Rain: thin streaks falling past the camera, `amount(t)` 0..1. */
export function Rain({ amount }: { amount: (t: number) => number }) {
  const camera = useThree((s) => s.camera);
  const lines = useMemo(() => {
    const n = MOBILE ? 4000 : 9000;
    const g = new THREE.BufferGeometry();
    // two ends per drop: the same seed, the second flagged in `position.x`
    const pos = new Float32Array(n * 6), sd = seeds(n, 9), s2 = new Float32Array(n * 8);
    for (let i = 0; i < n; i++) { pos[i * 6 + 3] = 1; s2.set(sd.subarray(i * 4, i * 4 + 4), i * 8); s2.set(sd.subarray(i * 4, i * 4 + 4), i * 8 + 4); }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('seed', new THREE.BufferAttribute(s2, 4));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: true,
      uniforms: { ...THREE.UniformsLib.fog, uTime: { value: 0 }, uAmount: { value: 0 }, uCentre: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(24, 14, 24) }, uVel: { value: new THREE.Vector3(0.8, -9, 0.4) } },
      vertexShader: WRAP_GLSL + `
        uniform float uPx;
        varying float vA;
        #include <fog_pars_vertex>
        void main() {
          vec3 p = wrapped() - uVel * position.x * 0.035;
          vec4 mvPosition = viewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          vA = uAmount * step(seed.z, uAmount) * smoothstep(0.4, 2.5, -mvPosition.z);
          #include <fog_vertex>
        }`,
      fragmentShader: `
        varying float vA;
        #include <fog_pars_fragment>
        void main() {
          gl_FragColor = vec4(vec3(0.78, 0.8, 0.84), vA * 0.35);
          #include <fog_fragment>
        }`,
    });
    const l = new THREE.LineSegments(g, m);
    l.frustumCulled = false;
    return l;
  }, []);
  useStoryFrame(({ t }) => {
    const u = (lines.material as THREE.ShaderMaterial).uniforms;
    u.uTime.value = t; u.uAmount.value = amount(t);
    u.uCentre.value.copy(camera.position);
    lines.visible = u.uAmount.value > 0.01;
  });
  return <primitive object={lines} />;
}
