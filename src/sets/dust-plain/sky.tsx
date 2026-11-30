import * as THREE from 'three';
import { useMemo, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { Sky } from 'three/addons/objects/Sky.js';
import { useStoryFrame } from '../../engine/clock';
import { MOBILE } from '../../engine/Player';

// Daylight over the plain: a hazy sky dome, an unseen scattering sky that lights the scene (image-based light
// rebuilt as the sun moves or the weather turns), a sun lamp that casts the shadows, and
// haze. Dust and cloud darken all three together.

export interface Weather {
  /** Sun height above the horizon, in degrees, and its compass bearing (0 = +z, 90 = +x). */
  sunUp: number;
  sunBearing: number;
  /** Blowing dust, 0..1: haze closes in, the sun dims and turns orange. */
  dust: number;
  /** Cloud cover, 0..1. Rain needs cloud. */
  cloud: number;
}

const DUST_FOG = new THREE.Color('#a8855c'), CLEAR_FOG = new THREE.Color('#d9c3a5'), CLOUD_FOG = new THREE.Color('#7c7f86');
/** The sky overhead: washed-out haze on a clear day, low grey under storm cloud. */
const CLEAR_TOP = new THREE.Color('#aeaa9c'), CLOUD_TOP = new THREE.Color('#5e6268');
const DUST_SUN = new THREE.Color('#ffb070'), LOW_SUN = new THREE.Color('#ffc58c'), HIGH_SUN = new THREE.Color('#fff2de');

/**
 * Sky, sun and haze for weather `at(t)`. `follow(t)` is where the sun's shadows are needed
 * (the characters): the shadow camera stays centred on it.
 */
export function PlainSky({ at, follow }: { at: (t: number) => Weather; follow: (t: number) => THREE.Vector3 }) {
  const { scene, gl } = useThree((s) => ({ scene: s.scene, gl: s.gl }));
  const { sky, envSky, envScene, pmrem } = useMemo(() => {
    const make = () => {
      const s = new Sky();
      s.scale.setScalar(1000);
      const u = s.material.uniforms;
      u.turbidity.value = 6; u.rayleigh.value = 1.6; u.mieCoefficient.value = 0.008; u.mieDirectionalG.value = 0.86;
      u.cloudCoverage.value = 0.25; u.cloudDensity.value = 0.45; u.cloudScale.value = 0.0003;
      // the scattering model is far brighter than the lit scene: bring it down to match
      s.material.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('gl_FragColor = vec4( texColor, 1.0 );', 'gl_FragColor = vec4( texColor * 0.11, 1.0 );'); };
      return s;
    };
    const envSky = make(), envScene = new THREE.Scene();
    envScene.add(envSky);
    // the sky we see: a hazy dome that is exactly the fog's colour at the horizon, so the far ground
    // melts into it, paler and cooler overhead, with a soft glow round the sun and faint dust streaks
    const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        uHorizon: { value: new THREE.Color() }, uZenith: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() },
        uSun: { value: new THREE.Vector3(0, 1, 0) }, uStreak: { value: 0 },
      },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }',
      fragmentShader: `uniform vec3 uHorizon; uniform vec3 uZenith; uniform vec3 uGlow; uniform vec3 uSun; uniform float uStreak; varying vec3 vDir;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main(){
          vec3 d = normalize(vDir);
          float up = clamp(d.y, 0.0, 1.0);
          vec3 c = mix(uHorizon, uZenith, pow(smoothstep(0.0, 1.0, up), 0.6));
          // long low streaks of dust lying along the horizon
          vec2 q = vec2(atan(d.x, d.z) * 3.0, up * 14.0);
          float s = n(q * vec2(1.0, 2.5)) * 0.6 + n(q * vec2(2.3, 6.0)) * 0.4;
          c *= 1.0 + (s - 0.5) * uStreak * (1.0 - smoothstep(0.05, 0.5, up));
          float g = max(dot(d, normalize(uSun)), 0.0);
          c += uGlow * (pow(g, 6.0) * 0.35 + pow(g, 60.0) * 0.6);
          gl_FragColor = vec4(c, 1.0);
        }`,
    }));
    sky.frustumCulled = false;
    return { sky, envSky, envScene, pmrem: new THREE.PMREMGenerator(gl) };
  }, [gl]);
  const sun = useRef<THREE.DirectionalLight>(null), hemi = useRef<THREE.HemisphereLight>(null);
  const target = useMemo(() => new THREE.Object3D(), []);
  const st = useMemo(() => ({ key: '', env: null as THREE.WebGLRenderTarget | null, d: new THREE.Vector3(), c: new THREE.Color() }), []);
  useMemo(() => {
    scene.fog = new THREE.FogExp2('#d9c3a5', 0.004);
    scene.add(target);
  }, [scene, target]);

  useStoryFrame(({ t }) => {
    const w = at(t);
    const el = THREE.MathUtils.degToRad(w.sunUp), az = THREE.MathUtils.degToRad(w.sunBearing);
    const dir = st.d.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
    const murk = Math.max(w.dust, w.cloud * 0.8);
    const eu = envSky.material.uniforms;
    eu.sunPosition.value.copy(dir);
    eu.cloudCoverage.value = 0.25 + w.cloud * 0.7;
    eu.cloudDensity.value = 0.45 + w.cloud * 0.5;
    eu.turbidity.value = 6 + w.dust * 8;
    // rebuild the image-based light only when the light has changed enough to show
    const key = [w.sunUp, w.sunBearing, w.dust, w.cloud].map((v) => Math.round(v * 20)).join();
    if (key !== st.key) {
      st.key = key;
      st.env?.dispose();
      st.env = pmrem.fromScene(envScene as unknown as THREE.Scene, 0, 0.1, 1000);
      scene.environment = st.env.texture;
    }
    const fog = scene.fog as THREE.FogExp2;
    fog.color.copy(CLEAR_FOG).lerp(DUST_FOG, w.dust).lerp(CLOUD_FOG, w.cloud * (1 - w.dust)).multiplyScalar(1 - w.cloud * 0.35);
    fog.density = 0.0035 + w.dust ** 1.5 * 0.075 + w.cloud * 0.004;
    const low = 1 - THREE.MathUtils.smoothstep(dir.y, 0.05, 0.6);
    sun.current!.color.copy(HIGH_SUN).lerp(LOW_SUN, low).lerp(DUST_SUN, w.dust);
    sun.current!.intensity = (2.6 - low * 0.8) * (1 - murk * 0.85);
    hemi.current!.intensity = 0.3 + low * 0.3 + murk * 0.4;
    hemi.current!.color.copy(fog.color);
    scene.environmentIntensity = (1.3 + low * 0.6) * (1 - murk * 0.45);
    // even on a clear day the air over the plain holds dust: pale and washed out overhead, never a deep blue;
    // in the storm the dust closes the sky down to the colour of the haze
    const su = (sky.material as THREE.ShaderMaterial).uniforms;
    su.uHorizon.value.copy(fog.color);
    su.uZenith.value.copy(CLEAR_TOP).lerp(st.c.copy(fog.color).multiplyScalar(0.82), Math.min(1, w.dust * 1.4)).lerp(CLOUD_TOP, w.cloud);
    su.uGlow.value.copy(sun.current!.color).multiplyScalar(0.55 * (1 - murk * 0.75));
    su.uSun.value.copy(dir);
    su.uStreak.value = 0.12 + w.dust * 0.15;
    const p = follow(t);
    target.position.copy(p);
    sun.current!.position.copy(p).addScaledVector(dir, 80);
  });
  return (
    <>
      <primitive object={sky} />
      <hemisphereLight ref={hemi} args={['#d9c3a5', '#5a4532', 0.35]} />
      <directionalLight ref={sun} target={target} castShadow
        shadow-mapSize={MOBILE ? [1024, 1024] : [2048, 2048]} shadow-bias={-0.0003} shadow-normalBias={0.02}
        shadow-camera-left={-20} shadow-camera-right={20} shadow-camera-top={20} shadow-camera-bottom={-20} shadow-camera-near={1} shadow-camera-far={200} />
    </>
  );
}
