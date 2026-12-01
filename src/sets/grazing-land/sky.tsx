import * as THREE from 'three';
import { useMemo, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { useStoryFrame } from '../../engine/clock';
import { MOBILE } from '../../engine/Player';

// Evening over the grazing land, from the last gold light through dusk to a night of stars.
// One dome draws the sky; the same dome lights the scene (image-based light rebuilt as the
// sun sinks), with a sun lamp that hands over to moonlight.

export interface Evening {
  /** Sun height above the horizon in degrees (below zero after sunset) and its compass bearing (0 = +z, 90 = +x). */
  sunUp: number;
  sunBearing: number;
  /** One star that can be made to stand out: its direction, and how bright (0 = like the rest). */
  star?: THREE.Vector3;
  starGlow?: number;
}

const C = (hex: string) => new THREE.Color(hex);
const ZENITH = { gold: C('#5f86bd'), dusk: C('#2b4a84'), night: C('#060a18') };
const TOWARDS = { gold: C('#ffc98a'), dusk: C('#f0914e'), night: C('#1a2140') };
const AWAY = { gold: C('#b9b3ad'), dusk: C('#465c86'), night: C('#0e1428') };
const SUN = { gold: C('#ffd9a8'), dusk: C('#ffb483') };
const MOON = C('#a9bdff');

const DOME = {
  vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }',
  fragmentShader: /* glsl */ `
    uniform vec3 uZenith, uTowards, uAway, uSun, uGlow, uStar;
    uniform float uNight, uTime, uStarGlow;
    varying vec3 vDir;
    float h(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
    float stars(vec3 d, float scale, float keep){
      vec3 p = d * scale, i = floor(p), f = fract(p) - 0.5;
      float r = h(i);
      vec3 o = (vec3(h(i + 1.3), h(i + 2.7), h(i + 4.1)) - 0.5) * 0.6;
      float twinkle = 0.75 + 0.25 * sin(uTime * (1.5 + r * 3.0) + r * 40.0);
      return step(keep, r) * smoothstep(0.11, 0.0, length(f - o)) * (0.4 + (r - keep) / (1.0 - keep)) * twinkle;
    }
    void main(){
      vec3 d = normalize(vDir);
      float up = clamp(d.y, 0.0, 1.0);
      vec2 flat_ = normalize(d.xz + 1e-5), sun = normalize(uSun.xz + 1e-5);
      float side = pow(dot(flat_, sun) * 0.5 + 0.5, 4.0) * (1.0 - up * 0.6);
      vec3 c = mix(mix(uAway, uTowards, side), uZenith, pow(up, 0.45));
      // the last light pooled low where the sun went down
      c += uGlow * (pow(max(dot(d, normalize(uSun)), 0.0), 8.0) * 0.5 + pow(max(dot(d, normalize(uSun)), 0.0), 400.0) * 4.0);
      float s = (stars(d, 70.0, 0.86) + stars(d, 130.0, 0.9) * 0.7 + stars(d, 240.0, 0.93) * 0.4) * uNight * smoothstep(0.03, 0.3, d.y);
      c += vec3(0.85, 0.9, 1.0) * s * 2.2;
      float a = max(dot(d, normalize(uStar)), 0.0);
      c += vec3(1.0, 0.86, 0.6) * (pow(a, 30000.0) * 2.5 + pow(a, 2500.0) * 0.8 * uStarGlow + pow(a, 200.0) * 0.12 * uStarGlow) * (0.3 * uNight + uStarGlow);
      gl_FragColor = vec4(c, 1.0);
    }`,
};

/**
 * Sky, sun, moon and haze for evening `at(t)`. `follow(t)` is where shadows are needed (the
 * characters): the shadow cameras stay centred on it.
 */
export function EveningSky({ at, follow }: { at: (t: number) => Evening; follow: (t: number) => THREE.Vector3 }) {
  const { scene, gl } = useThree((s) => ({ scene: s.scene, gl: s.gl }));
  const { sky, envScene, pmrem, uniforms } = useMemo(() => {
    const uniforms = {
      uZenith: { value: new THREE.Color() }, uTowards: { value: new THREE.Color() }, uAway: { value: new THREE.Color() },
      uSun: { value: new THREE.Vector3(0, 1, 0) }, uGlow: { value: new THREE.Color() }, uStar: { value: new THREE.Vector3(0, 1, 0) },
      uNight: { value: 0 }, uTime: { value: 0 }, uStarGlow: { value: 0 },
    };
    const material = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms, ...DOME });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), material);
    sky.frustumCulled = false;
    const envScene = new THREE.Scene();
    envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), material));
    return { sky, envScene, pmrem: new THREE.PMREMGenerator(gl), uniforms };
  }, [gl]);
  const sun = useRef<THREE.DirectionalLight>(null), moon = useRef<THREE.DirectionalLight>(null), hemi = useRef<THREE.HemisphereLight>(null);
  const sunAim = useMemo(() => new THREE.Object3D(), []), moonAim = useMemo(() => new THREE.Object3D(), []);
  const st = useMemo(() => ({ key: '', env: null as THREE.WebGLRenderTarget | null, d: new THREE.Vector3(), low: new THREE.Vector3(), c: new THREE.Color() }), []);
  useMemo(() => {
    scene.fog = new THREE.FogExp2('#b9b3ad', 0.003);
    scene.add(sunAim, moonAim);
  }, [scene, sunAim, moonAim]);

  useStoryFrame(({ t, idle }) => {
    const e = at(t);
    const el = THREE.MathUtils.degToRad(e.sunUp), az = THREE.MathUtils.degToRad(e.sunBearing);
    const dir = st.d.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
    const gold = THREE.MathUtils.smoothstep(e.sunUp, 0, 8), night = THREE.MathUtils.smoothstep(-e.sunUp, 2, 12);
    const blend = (k: { gold: THREE.Color; dusk: THREE.Color; night: THREE.Color }, out: THREE.Color) => out.copy(k.dusk).lerp(k.gold, gold).lerp(k.night, night);
    blend(ZENITH, uniforms.uZenith.value); blend(TOWARDS, uniforms.uTowards.value); blend(AWAY, uniforms.uAway.value);
    uniforms.uSun.value.copy(dir);
    uniforms.uGlow.value.copy(SUN.dusk).lerp(SUN.gold, gold).multiplyScalar(THREE.MathUtils.smoothstep(e.sunUp, -9, 1));
    uniforms.uNight.value = THREE.MathUtils.smoothstep(-e.sunUp, 0.5, 9);
    uniforms.uTime.value = idle;
    if (e.star) uniforms.uStar.value.copy(e.star);
    uniforms.uStarGlow.value = e.starGlow ?? 0;
    // rebuild the image-based light only when the light has changed enough to show
    const key = String(Math.round(e.sunUp * 3));
    if (key !== st.key) {
      st.key = key;
      st.env?.dispose();
      st.env = pmrem.fromScene(envScene, 0, 0.1, 100);
      scene.environment = st.env.texture;
    }
    const fog = scene.fog as THREE.FogExp2;
    fog.color.copy(uniforms.uAway.value).lerp(uniforms.uTowards.value, 0.1);
    fog.density = 0.0028 + night * 0.0012;
    const up = THREE.MathUtils.smoothstep(e.sunUp, -3, 2);
    sun.current!.color.copy(SUN.dusk).lerp(SUN.gold, gold);
    sun.current!.intensity = (1.3 + gold * 2.2) * up;
    // the bright star lends the night a little of its light
    moon.current!.intensity = (0.6 + (e.starGlow ?? 0) * 0.6) * night;
    hemi.current!.color.copy(uniforms.uZenith.value).lerp(uniforms.uAway.value, 0.5).lerp(uniforms.uTowards.value, 0.35 * (1 - night)).lerp(st.c.set('#8fa4e8'), night * 0.7);
    hemi.current!.groundColor.set('#5a4532').lerp(st.c.set('#1c2238'), night);
    hemi.current!.intensity = 0.55 + night * 0.25;
    scene.environmentIntensity = 0.9 + night * 0.5;
    const p = follow(t);
    sunAim.position.copy(p);
    moonAim.position.copy(p);
    // a sun on the horizon would throw endless shadows: the lamp never drops below fifteen degrees or so
    sun.current!.position.copy(p).addScaledVector(st.low.set(dir.x, Math.max(dir.y, 0.28), dir.z).normalize(), 80);
    moon.current!.position.set(p.x + 30, p.y + 70, p.z - 25);
  });
  const shadow = { 'shadow-mapSize': (MOBILE ? [1024, 1024] : [2048, 2048]) as [number, number], 'shadow-bias': -0.0003, 'shadow-normalBias': 0.02,
    'shadow-camera-left': -22, 'shadow-camera-right': 22, 'shadow-camera-top': 22, 'shadow-camera-bottom': -22, 'shadow-camera-near': 1, 'shadow-camera-far': 220 };
  return (
    <>
      <primitive object={sky} />
      <hemisphereLight ref={hemi} args={['#b9b3ad', '#5a4532', 0.5]} />
      <directionalLight ref={sun} target={sunAim} castShadow {...shadow} />
      <directionalLight ref={moon} target={moonAim} color={MOON} castShadow {...shadow} />
    </>
  );
}
