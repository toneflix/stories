import * as THREE from 'three';
import { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { NarratorCamera } from '../../engine/camera';
import { useCharacter, lookAt } from '../../engine/character';
import { useStoryFrame, useHitTarget } from '../../engine/clock';
import { solveTwoBone } from '../../engine/ik';
import { fitProp } from '../../engine/props';
import { rng } from '../../engine/random';
import { pulse, smoothstep } from '../../engine/timeline';
import { publicUrl } from '../../engine/types';
import { Gait, useGoats } from '../../characters/goat';
import { useProbe } from '../../characters/probe';
import { RB_BONES, plantFeet } from '../../characters/rocketbox';
import { EveningSky, groundAt, useGrazingLand, type Patch } from '../../sets/grazing-land';
import {
  BLEATS, BOY, BOY_CLIPS, CALLS, CAMERA, CRASH, ESCORTS, HERD, HERD_BLEATS, HERO, HERO_GRAZE, LAUNCHES, MAP, PROBE, PROBE_BLEATS, S, SIGHTS, STAR_DIR, STRIDE,
  TAKE_HOME, evening, type Sight,
} from './script';

const asset = (p: string) => publicUrl(`assets/${p}`);
const UP = new THREE.Vector3(0, 1, 0);
const [CX, , CZ] = CRASH;

/** The crater the probe made: a bowl with a low rim of thrown earth. */
const crater = (x: number, z: number) => {
  const d = Math.hypot(x - CX, z - CZ);
  return -0.2 * Math.exp(-((d / 0.5) ** 2)) + 0.06 * Math.exp(-(((d - 0.9) / 0.28) ** 2));
};
const SCORCH = new THREE.Color('#2a211c');
const MARKS: { dent: typeof crater; patches: Patch[] } = {
  dent: crater,
  patches: [{ at: [CX, CZ], radius: 3.2, tint: (x, z, c) => c.lerp(SCORCH, 0.85 * Math.exp(-((Math.hypot(x - CX, z - CZ) / 1.1) ** 2))) }],
};

/** Where the thing falls from, and how long it takes. */
const FALL = { from: 19.3, to: 22.0, start: new THREE.Vector3(CX - 43, 131, CZ + 49) };

const side = (face: number, out: THREE.Vector3) => out.set(Math.cos(face), 0, -Math.sin(face));
const ahead = (face: number, out: THREE.Vector3) => out.set(Math.sin(face), 0, Math.cos(face));

/** What the three of them know of each other, written as each is posed. */
const seen = { boyHead: new THREE.Vector3(), goatHead: new THREE.Vector3(), goatSkull: new THREE.Vector3() };

const _f = new THREE.Vector3(), _s = new THREE.Vector3();
/** Where the probe hangs at story time t. */
function probeAt(t: number, idle: number, out: THREE.Vector3) {
  const [x, z, h] = PROBE.sample(t);
  out.set(x, groundAt(x, z) + h, z);
  for (const [from, to, who, fadeIn, fadeOut] of ESCORTS) {
    if (t < from || t >= to) continue;
    const { p, face } = (who === 'boy' ? BOY : HERO).at(t);
    ahead(face, _f); side(face, _s);
    const beside = who === 'boy'
      ? new THREE.Vector3(p[0], groundAt(p[0], p[2]) + 1.3, p[2]).addScaledVector(_s, -0.55).addScaledVector(_f, 0.4)
      : new THREE.Vector3(p[0], groundAt(p[0], p[2]) + 1.05, p[2]).addScaledVector(_f, -0.8).addScaledVector(_s, 0.3);
    const w = (fadeIn ? smoothstep(from, from + fadeIn, t) : 1) * (fadeOut ? 1 - smoothstep(to - fadeOut, to, t) : 1);
    out.lerp(beside, w);
  }
  // it bobs in the air once it has lifted off
  const hover = t > 199 ? 1 : smoothstep(46, 47.5, t);
  out.y += Math.sin(idle * 1.7) * 0.025 * hover;
  out.x += Math.sin(idle * 1.1 + 2) * 0.012 * hover;
  for (const at of LAUNCHES) if (t > at && t < at + 40) out.addScaledVector(STAR_DIR, 150 * (t - at) ** 2.4);
  return out;
}

/** Whether story time `t` is in one of the takes at home, where the goats are penned. */
const penned = (t: number) => (t >= 112 && t < 199) || (t >= 216 && t < 299);

export function Scene() {
  const land = useGrazingLand(MARKS);
  const centre = useMemo(() => new THREE.Vector3(), []);
  // shadows are drawn around the boy
  const follow = (t: number) => { const { p } = BOY.at(t); return centre.set(p[0], groundAt(p[0], p[2]), p[2]); };
  return (
    <>
      <NarratorCamera keys={CAMERA} shake={0.45} />
      <EveningSky at={evening} follow={follow} />
      <primitive object={land.group} />
      <Boy />
      <Goats />
      <Visitor />
      <Fall />
      <StarMap />
      <SkyTarget />
    </>
  );
}

const BOY_SPEC = {
  parts: [asset('characters/rb-herder.glb')], boneMap: RB_BONES,
  animations: ['walk', 'stroll', 'run', 'crouch-in', 'crouch', 'crouch-out', 'idle', 'wave'].map((c) => asset(`animations/rb-herder-${c}.glb`)),
};
const STEP_SAMPLES = [-0.18, -0.09, 0, 0.09, 0.18];

type Regard = 'ahead' | 'goat' | 'fall' | 'crash' | 'probe' | 'map' | 'star';
/** What the boy is looking at, from each time. */
const BOY_LOOKS: { t: number; on: Regard }[] = [
  { t: 0, on: 'ahead' }, { t: 12, on: 'goat' }, { t: 19.6, on: 'fall' }, { t: 24.6, on: 'goat' }, { t: 26, on: 'ahead' }, { t: 34.0, on: 'crash' },
  { t: 44.5, on: 'probe' }, { t: 69.5, on: 'map' }, { t: 74.5, on: 'probe' }, { t: 79.0, on: 'star' }, { t: 85.5, on: 'probe' }, { t: 112, on: 'ahead' }, { t: 120.6, on: 'star' },
  { t: 200, on: 'probe' }, { t: 204, on: 'ahead' }, { t: 216, on: 'probe' },
  { t: 300, on: 'goat' }, { t: 319, on: 'probe' },
];

function Boy() {
  const boy = useCharacter(BOY_SPEC);
  const v = useMemo(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), probe: new THREE.Vector3(), f: new THREE.Vector3(), s: new THREE.Vector3() }), []);
  useStoryFrame(({ t, idle }) => {
    const clips = BOY_CLIPS.sample(t, idle).map((c) => (STRIDE[c.clip] ? { ...c, time: BOY.walked(t) / STRIDE[c.clip] } : c));
    boy.pose(clips);
    const hips = boy.root.getObjectByName('Bip01')!;
    hips.position.x = 0; hips.position.z = 0;
    const { p, face } = BOY.at(t);
    const fwd = ahead(face, v.f), right = side(face, v.s);
    let gy = 0;
    for (const d of STEP_SAMPLES) gy += groundAt(p[0] + fwd.x * d, p[2] + fwd.z * d);
    boy.root.position.set(p[0], gy / STEP_SAMPLES.length, p[2]);
    boy.root.rotation.set(0, face, 0);
    boy.root.updateMatrixWorld(true);
    plantFeet(boy, groundAt);

    const head = boy.bone('Head').getWorldPosition(seen.boyHead);
    const probe = probeAt(t, idle, v.probe);
    const point = (on: Regard, out: THREE.Vector3) => {
      if (on === 'goat') return out.copy(seen.goatHead);
      if (on === 'fall') return out.copy(FALL.start).lerp(v.b.set(CX, groundAt(CX, CZ) + 6, CZ), smoothstep(FALL.from, FALL.to, t));
      if (on === 'crash') return out.set(CX, groundAt(CX, CZ), CZ);
      if (on === 'probe') return out.copy(probe);
      if (on === 'map') return out.set(MAP[0], groundAt(MAP[0], MAP[2]), MAP[2]);
      if (on === 'star') return out.copy(head).addScaledVector(STAR_DIR, 40);
      return out.copy(head).addScaledVector(fwd, 6);
    };
    let i = 0;
    while (i < BOY_LOOKS.length - 1 && BOY_LOOKS[i + 1].t <= t) i++;
    const look = point(BOY_LOOKS[i].on, v.a);
    // his eyes move from one thing to the next rather than jump (except across a cut)
    const since = t - BOY_LOOKS[i].t;
    if (i > 0 && since < 0.7 && BOY.walked(t) - BOY.walked(BOY_LOOKS[i].t) < 3) look.lerpVectors(point(BOY_LOOKS[i - 1].on, new THREE.Vector3()), look, smoothstep(0, 0.7, since));
    lookAt(boy.bone('neck_01'), boy.root, look, 0.5, 0.7);
    lookAt(boy.bone('Head'), boy.root, look, 0.75, 0.9);

    // his arm out along the line to the star
    const k = S.at(t).point;
    if (k > 0) {
      const shoulder = boy.bone('upperarm_r').getWorldPosition(new THREE.Vector3());
      const reach = shoulder.distanceTo(boy.bone('lowerarm_r').getWorldPosition(v.b)) + v.b.distanceTo(boy.bone('hand_r').getWorldPosition(new THREE.Vector3()));
      const target = shoulder.clone().addScaledVector(STAR_DIR, reach * 0.97);
      const pole = shoulder.clone().addScaledVector(right, -0.3).addScaledVector(UP, -0.4);
      solveTwoBone(boy.bone('upperarm_r'), boy.bone('lowerarm_r'), boy.bone('hand_r'), target, pole, k);
    }
    boy.bone('Head').getWorldPosition(seen.boyHead);
  });
  return <primitive object={boy.root} />;
}

/** The bell on the late goat's neck: a real bell on a leather collar. */
function useBell() {
  const src = useGLTF(asset('props/cowbell.glb'));
  return useMemo(() => {
    // the model lies on its side: stood up here, loop uppermost, and aged from toy yellow to old brass
    const lying = new THREE.Group();
    lying.add(src.scene.clone(true));
    lying.rotation.x = -Math.PI / 2;
    const bell = fitProp(lying, 0.07);
    bell.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.material = new THREE.MeshStandardMaterial({ color: '#8a6a2c', metalness: 0.85, roughness: 0.42 }); });
    const collar = new THREE.Mesh(new THREE.TorusGeometry(1, 0.11, 8, 28), new THREE.MeshStandardMaterial({ color: '#4a2f1d', roughness: 0.9 }));
    collar.castShadow = true;
    return { bell, collar };
  }, [src]);
}

const HERD_SPECS = [
  { coat: 'brown' as const },
  { coat: 'white' as const, size: 1.04 }, { coat: 'brown' as const, tint: '#b9a48f', size: 0.95 }, { coat: 'white' as const, tint: '#e6d9c4', size: 0.9 }, { coat: 'brown' as const, tint: '#8d8378', size: 0.72 },
];

function Goats() {
  const goats = useGoats(HERD_SPECS);
  const gaits = useMemo(() => [new Gait(HERO), ...HERD.map((w) => new Gait(w))], []);
  const { bell, collar } = useBell();
  const hit = useMemo(() => new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.0, 1.3), new THREE.MeshBasicMaterial({ visible: false })), []);
  useHitTarget('goat', hit);
  const v = useMemo(() => ({ probe: new THREE.Vector3(), look: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3(), q: new THREE.Quaternion() }), []);
  useStoryFrame(({ t, idle }) => {
    const probe = probeAt(t, idle, v.probe);
    const bleat = Math.max(...BLEATS.map((b) => pulse(t, b, b + 0.8, 0.15)), ...CALLS.map((b) => pulse(t, b, b + 0.9, 0.12)));
    // the late goat watches the sky fall, then whatever came out of it
    const falling = pulse(t, 18.6, 24.4, 0.5);
    const watching = Math.max(pulse(t, 44.2, 111.9, 0.4), pulse(t, 199.9, 203.9, 0.1), pulse(t, 216, 238, 0.1), pulse(t, 299.9, 300.8, 0.3), pulse(t, 317, 342, 1));
    const look = falling > 0 ? v.look.set(CX, groundAt(CX, CZ) + 9, CZ) : probe;
    const hero = goats[0];
    hero.walk(gaits[0], t, groundAt, { graze: t < 112 ? HERO_GRAZE.sample(t) : 0, look, lookWeight: Math.max(falling, watching) * 0.9, bleat, idle });
    hero.muzzle(seen.goatHead);
    hero.bone('Head').getWorldPosition(seen.goatSkull);
    hit.position.copy(hero.root.position).setY(hero.root.position.y + 0.5);
    hit.rotation.y = hero.root.rotation.y;

    // the collar sits round the base of its neck, the bell hanging under it
    const low = hero.bone('Neck').getWorldPosition(v.a), high = hero.bone('Neck1').getWorldPosition(v.b);
    const axis = high.clone().sub(low).normalize();
    collar.position.copy(low).lerp(high, 0.7);
    collar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis);
    collar.scale.setScalar(0.076);
    const down = new THREE.Vector3(0, -1, 0).addScaledVector(axis, axis.y).normalize();
    bell.position.copy(collar.position).addScaledVector(down, 0.085).addScaledVector(UP, -0.07);
    bell.rotation.set(Math.sin(gaits[0].phase(t) * Math.PI * 4) * 0.25 * Math.min(1, gaits[0].speed(t)), hero.root.rotation.y, 0, 'YXZ');

    goats.slice(1).forEach((g, i) => {
      const gait = gaits[i + 1], seed = i * 3.7;
      const still = gait.speed(t) < 0.05 && !penned(t);
      // heads down to graze for a while, up to chew and look about
      const graze = still ? smoothstep(-0.25, 0.1, Math.sin(idle * (0.21 + i * 0.03) + seed)) : 0;
      const mine = HERD_BLEATS.filter((h) => h[1] === i);
      const bleat = Math.max(0, ...mine.map(([b]) => pulse(t, b, b + 0.9, 0.15)));
      // a goat lifts its head to bleat
      const up = Math.max(0, ...mine.map(([b]) => pulse(t, b - 0.7, b + 1.3, 0.6)));
      g.walk(gait, t, groundAt, { graze: graze * (1 - up), look: probe, lookWeight: t >= 216.5 && t < TAKE_HOME.to ? 0.7 : 0, bleat, idle });
    });
  });
  return (
    <>
      {goats.map((g, i) => <primitive key={i} object={g.root} />)}
      <primitive object={bell} />
      <primitive object={collar} />
      <primitive object={hit} />
    </>
  );
}

/** A soft round glow, bright in the middle. */
function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!, grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.25, 'rgba(255,255,255,0.45)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
/** A streak: bright at one end, fading to nothing at the other. */
function tailTexture() {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 128;
  const g = c.getContext('2d')!, grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(255,255,255,0)'); grad.addColorStop(1, 'rgba(255,255,255,1)');
  g.fillStyle = grad; g.fillRect(0, 0, 4, 128);
  return new THREE.CanvasTexture(c);
}
const light = (map: THREE.Texture, colour: THREE.ColorRepresentation, gain = 1) =>
  new THREE.MeshBasicMaterial({ map, color: new THREE.Color(colour).multiplyScalar(gain), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide });

/** A tail of light behind something moving fast: a cone from `head` back along `dir`. */
function trail(tail: THREE.Mesh, head: THREE.Vector3, dir: THREE.Vector3, length: number, width: number) {
  tail.position.copy(head).addScaledVector(dir, -length / 2);
  tail.quaternion.setFromUnitVectors(UP, dir);
  tail.scale.set(width, length, width);
}
const tailMesh = (map: THREE.Texture, colour: THREE.ColorRepresentation, gain: number) => new THREE.Mesh(new THREE.CylinderGeometry(1, 0.05, 1, 12, 1, true), light(map, colour, gain));

/** The probe. */
function Visitor() {
  const probe = useProbe();
  const parts = useMemo(() => {
    const tail = tailMesh(tailTexture(), '#ffb070', 3);
    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), new THREE.MeshBasicMaterial({ visible: false }));
    return { tail, hit, aim: new THREE.Object3D(), from: new THREE.Quaternion(), to: new THREE.Vector3() };
  }, []);
  useHitTarget('probe', parts.hit);
  useStoryFrame(({ t, idle }) => {
    const at = probeAt(t, idle, probe.root.position);
    // it comes as close as a touch to the goat, never through it
    for (const [part, clear] of [[seen.goatHead, 0.24], [seen.goatSkull, 0.33]] as const) {
      const d = at.distanceTo(part);
      if (d < clear && d > 1e-3) at.sub(part).multiplyScalar(clear / d).add(part);
    }
    parts.hit.position.copy(at);
    const { p, face } = BOY.at(t);
    const target = (on: Sight, out: THREE.Vector3) => {
      if (on === 'goat') return out.copy(seen.goatHead);
      if (on === 'boy') return out.copy(seen.boyHead);
      if (on === 'map') return out.set(MAP[0], groundAt(MAP[0], MAP[2]), MAP[2]);
      if (on === 'star') return out.copy(at).addScaledVector(STAR_DIR, 30);
      // searching: round and round the whole sky
      if (on === 'sky') return out.copy(at).add(_f.set(Math.sin(t * 1.5) * 0.6, 0.8, Math.cos(t * 1.5) * 0.6));
      if (on === 'ahead') return out.set(p[0], groundAt(p[0], p[2]) + 0.9, p[2]).addScaledVector(ahead(face, _f), 7);
      return out.copy(at).add(_f.set(0.45, 0.8, 0.35));
    };
    const facing = (on: Sight, out: THREE.Quaternion) => {
      parts.aim.position.copy(at);
      parts.aim.lookAt(target(on, parts.to));
      return out.copy(parts.aim.quaternion);
    };
    let i = 0;
    while (i < SIGHTS.length - 1 && SIGHTS[i + 1].t <= t) i++;
    facing(SIGHTS[i].on, probe.root.quaternion);
    if (i > 0 && t - SIGHTS[i].t < 0.9) probe.root.quaternion.copy(facing(SIGHTS[i - 1].on, parts.from).slerp(facing(SIGHTS[i].on, new THREE.Quaternion()), smoothstep(0, 0.9, t - SIGHTS[i].t)));

    // its eye: brighter as it speaks
    const speaking = Math.max(...PROBE_BLEATS.map((b) => pulse(t, b, b + 0.8, 0.1)));
    probe.glow(S.at(t).glow * (1 + speaking * 0.6 * (0.6 + 0.4 * Math.sin(t * 38))));
    // over the pen it burns like a lamp for the whole herd
    const lamp = t >= 216 && t < TAKE_HOME.to;
    probe.light.distance = lamp ? 16 : 7;
    if (lamp) probe.light.intensity *= 5;

    const leaving = LAUNCHES.find((l) => t > l && t < l + 6);
    parts.tail.visible = leaving !== undefined;
    probe.root.visible = !LAUNCHES.some((l) => t > l + 6 && t < l + 40);
    if (leaving !== undefined) trail(parts.tail, at, STAR_DIR, Math.min(60, 150 * (t - leaving) ** 2.4), 0.05 + (t - leaving) * 0.25);
  });
  return (
    <>
      <primitive object={probe.root} />
      <primitive object={parts.tail} />
      <primitive object={parts.hit} />
    </>
  );
}

/** The thing falling out of the evening sky, and the flash behind the ridge where it lands. */
function Fall() {
  const parts = useMemo(() => {
    const glow = glowTexture();
    const head = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color('#fff0d8').multiplyScalar(6), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
    const tail = tailMesh(tailTexture(), '#ffc890', 2.5);
    const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: '#ffe2b8', blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false, transparent: true }));
    const lamp = new THREE.PointLight('#ffd9a8', 0, 120, 1.5);
    return { head, tail, flash, lamp, dir: new THREE.Vector3(), land: new THREE.Vector3() };
  }, []);
  useStoryFrame(({ t }) => {
    const { head, tail, flash, lamp, dir, land } = parts;
    land.set(CX, groundAt(CX, CZ), CZ);
    const k = (t - FALL.from) / (FALL.to - FALL.from);
    head.visible = tail.visible = k > 0 && k < 1;
    if (head.visible) {
      head.position.copy(FALL.start).lerp(land, k * (0.75 + 0.25 * k));
      head.scale.setScalar(5);
      dir.copy(land).sub(FALL.start).normalize();
      trail(tail, head.position, dir, 38, 1.1);
    }
    const f = S.at(t).flash;
    flash.visible = f > 0.01;
    flash.position.copy(land).setY(land.y + 2);
    flash.scale.setScalar(14 + 26 * f);
    (flash.material as THREE.SpriteMaterial).opacity = f;
    (flash.material as THREE.SpriteMaterial).color.set('#ffe2b8').multiplyScalar(0.6 + f);
    lamp.position.copy(land).setY(land.y + 5);
    lamp.intensity = f * 300;
  });
  return (
    <>
      <primitive object={parts.head} />
      <primitive object={parts.tail} />
      <primitive object={parts.flash} />
      <primitive object={parts.lamp} />
    </>
  );
}

const DOTS = 46;
/** The probe's own sky, drawn in points of light on the ground: its star is the one that beats. */
function StarMap() {
  const parts = useMemo(() => {
    const glow = glowTexture();
    const dots = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), light(glow, '#ffb060', 2.2), DOTS);
    dots.frustumCulled = false;
    const r = rng(5);
    const where = Array.from({ length: DOTS }, (_, i) => {
      const a = r() * Math.PI * 2, d = i === 0 ? 0.25 : Math.sqrt(r()) * 1.05;
      return { x: MAP[0] + Math.cos(a) * d, z: MAP[2] + Math.sin(a) * d * 0.8, size: i === 0 ? 0.2 : 0.035 + r() * 0.06, at: i === 0 ? 0.7 : r() * 0.75 };
    });
    return { dots, where, flat: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2) };
  }, []);
  const v = useMemo(() => ({ m4: new THREE.Matrix4(), p: new THREE.Vector3(), s: new THREE.Vector3() }), []);
  useStoryFrame(({ t, idle }) => {
    const k = S.at(t).map;
    parts.dots.visible = k > 0.001;
    if (k <= 0.001) return;
    parts.where.forEach((d, i) => {
      // each point comes on in its turn; the home star beats
      const on = smoothstep(d.at, d.at + 0.12, k) * (i === 0 ? 0.8 + 0.2 * Math.sin(idle * 4) : 0.85 + 0.15 * Math.sin(idle * 2 + i));
      const size = d.size * on * Math.min(1, k * 8);
      parts.dots.setMatrixAt(i, v.m4.compose(v.p.set(d.x, groundAt(d.x, d.z) + 0.025, d.z), parts.flat, v.s.set(size, size, size)));
    });
    parts.dots.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <primitive object={parts.dots} />
    </>
  );
}

/** The sky over the hollow, for the first choice ("Show it the star"). */
function SkyTarget() {
  const m = useMemo(() => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(60, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.4), new THREE.MeshBasicMaterial({ visible: false, side: THREE.BackSide }));
    s.position.set(CX, groundAt(CX, CZ), CZ);
    return s;
  }, []);
  useHitTarget('sky', m);
  return <primitive object={m} />;
}
