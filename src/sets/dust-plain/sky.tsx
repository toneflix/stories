import * as THREE from 'three';
import { useMemo, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { Sky } from 'three/addons/objects/Sky.js';
import { useStoryFrame } from '../../engine/clock';
import { MOBILE } from '../../engine/Player';

// Daylight over the plain: a scattering sky that also lights the scene (image-based light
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
/** The standing haze over the plain: its colour, brightness against the lit ground, and least thickness. */
const HAZE = new THREE.Color('#cdb495'), HAZE_LIGHT = 1.0, HAZE_FLOOR = 0.55;
const DUST_SUN = new THREE.Color('#ffb070'), LOW_SUN = new THREE.Color('#ffc58c'), HIGH_SUN = new THREE.Color('#fff2de');

/**
 * Sky, sun and haze for weather `at(t)`. `follow(t)` is where the sun's shadows are needed
 * (the characters): the shadow camera stays centred on it.
 */
export function PlainSky({ at, follow }: { at: (t: number) => Weather; follow: (t: number) => THREE.Vector3 }) {
  const { scene, gl } = useThree((s) => ({ scene: s.scene, gl: s.gl }));
  const { sky, envSky, envScene, pmrem, veil } = useMemo(() => {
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
    const sky = make(), envSky = make(), envScene = new THREE.Scene();
    envScene.add(envSky);
    // dust and storm cloud drawn over the sky, thickest at the horizon
    const veil = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, transparent: true, depthWrite: false, fog: false,
      uniforms: { uColor: { value: new THREE.Color() }, uAmount: { value: 0 }, uHaze: { value: new THREE.Color() } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }',
      // a band of haze in the fog's colour always sits on the horizon, so the far ground meets the sky
      fragmentShader: `uniform vec3 uColor; uniform vec3 uHaze; uniform float uAmount; varying vec3 vDir;
        void main(){
          float a = clamp(uAmount * (1.0 - smoothstep(-0.05, 0.7, vDir.y) * 0.45), 0.0, 1.0);
          float b = 1.0 - smoothstep(-0.02, 0.16, vDir.y);
          float o = 1.0 - (1.0 - a) * (1.0 - b);
          gl_FragColor = vec4((uColor * a + uHaze * b * (1.0 - a)) / max(o, 1e-4), o);
        }`,
    }));
    veil.frustumCulled = false;
    return { sky, envSky, envScene, pmrem: new THREE.PMREMGenerator(gl), veil };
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
    for (const s of [sky, envSky]) {
      const u = s.material.uniforms;
      u.sunPosition.value.copy(dir);
      u.cloudCoverage.value = 0.25 + w.cloud * 0.7;
      u.cloudDensity.value = 0.45 + w.cloud * 0.5;
      u.turbidity.value = 6 + w.dust * 8;
    }
    // rebuild the image-based light only when the light has changed enough to show
    const key = [w.sunUp, w.sunBearing, w.dust, w.cloud].map((v) => Math.round(v * 20)).join();
    if (key !== st.key) {
      st.key = key;
      st.env?.dispose();
      st.env = pmrem.fromScene(envScene as unknown as THREE.Scene, 0, 0.1, 1000);
      scene.environment = st.env.texture;
    }
    const vm = veil.material as THREE.ShaderMaterial;
    // even on a clear day the air over the plain holds dust: a pale warm haze, never a deep blue
    vm.uniforms.uColor.value.copy(HAZE).lerp(DUST_FOG, Math.min(1, w.dust * 1.5)).lerp(CLOUD_FOG, w.cloud).multiplyScalar(HAZE_LIGHT * (1 - w.cloud * 0.35) * (1 - w.dust * 0.4));
    vm.uniforms.uAmount.value = Math.min(1, HAZE_FLOOR + w.dust * 1.15 + w.cloud * 0.85);
    const fog = scene.fog as THREE.FogExp2;
    fog.color.copy(CLEAR_FOG).lerp(DUST_FOG, w.dust).lerp(CLOUD_FOG, w.cloud * (1 - w.dust)).multiplyScalar(1 - w.cloud * 0.35);
    fog.density = 0.0035 + w.dust ** 1.5 * 0.075 + w.cloud * 0.004;
    const low = 1 - THREE.MathUtils.smoothstep(dir.y, 0.05, 0.6);
    sun.current!.color.copy(HIGH_SUN).lerp(LOW_SUN, low).lerp(DUST_SUN, w.dust);
    sun.current!.intensity = (2.6 - low * 0.8) * (1 - murk * 0.85);
    hemi.current!.intensity = 0.3 + low * 0.3 + murk * 0.4;
    hemi.current!.color.copy(fog.color);
    scene.environmentIntensity = (1.3 + low * 0.6) * (1 - murk * 0.45);
    vm.uniforms.uHaze.value.copy(fog.color);
    const p = follow(t);
    target.position.copy(p);
    sun.current!.position.copy(p).addScaledVector(dir, 80);
  });
  return (
    <>
      <primitive object={sky} />
      <primitive object={veil} />
      <hemisphereLight ref={hemi} args={['#d9c3a5', '#5a4532', 0.35]} />
      <directionalLight ref={sun} target={target} castShadow
        shadow-mapSize={MOBILE ? [1024, 1024] : [2048, 2048]} shadow-bias={-0.0003} shadow-normalBias={0.02}
        shadow-camera-left={-20} shadow-camera-right={20} shadow-camera-top={20} shadow-camera-bottom={-20} shadow-camera-near={1} shadow-camera-far={200} />
    </>
  );
}
