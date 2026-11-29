import * as THREE from 'three';
import { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { useStoryFrame, useHitTarget } from '../../engine/clock';
import { useCharacter, lookAt, type Character } from '../../engine/character';
import { solveTwoBone } from '../../engine/ik';
import { surface } from '../../engine/surface';
import { NarratorCamera } from '../../engine/camera';
import { publicUrl } from '../../engine/types';
import { Track, smoothstep, type Key } from '../../engine/timeline';
import { BlowingDust, PlainSky, Rain, fitProp, groundAt, useDustPlain } from '../../sets/dust-plain';
import { useRobot, type Robot as RobotModel } from '../../characters/robot';
import { CAMERA, CHOICE, DUST_AT, FACE, HANDS, HER, HER_CLIPS, HER_WATER, PLOT, RAIN, RAIN_FALL, ROBOT, S, STRIDE, WIND, weather } from './script';

const asset = (p: string) => publicUrl(`assets/${p}`);
type V3 = [number, number, number];
const [PX, PZ] = PLOT;
const plotY = () => groundAt(PX, PZ);

const mid = new THREE.Vector3();
/** Halfway between the two of them, where the sun's shadows are drawn. */
const follow = (t: number) => {
  const a = HER.at(t).p, b = ROBOT.at(t).p;
  return mid.set((a[0] + b[0]) / 2, groundAt(a[0], a[2]), (a[2] + b[2]) / 2);
};

export function Scene() {
  const set = useDustPlain();
  const robot = useRobot();
  // the whole plain darkens in the rain
  useStoryFrame(({ t }) => { set.terrain.uniforms.uWet.value = t >= RAIN.from ? S.at(t).wet * 0.8 : 0; });
  return (
    <>
      <NarratorCamera keys={CAMERA} shake={0.45} />
      <PlainSky at={weather} follow={follow} />
      <primitive object={set.group} />
      <BlowingDust amount={DUST_AT} wind={useMemo(() => new THREE.Vector3(...WIND), [])} />
      <Rain amount={(t) => RAIN_FALL.sample(t)} />
      <Robot robot={robot} />
      <Girl robot={robot} />
      <Plot />
      <SkyTarget />
    </>
  );
}

/** Sits a model on the ground at (x, z), tipped to the slope under its length and width. */
function onGround(o: THREE.Object3D, x: number, z: number, face: number, len = 1.2, wid = 0.8) {
  const fx = Math.sin(face), fz = Math.cos(face);
  const front = groundAt(x + fx * len / 2, z + fz * len / 2), back = groundAt(x - fx * len / 2, z - fz * len / 2);
  const left = groundAt(x + fz * wid / 2, z - fx * wid / 2), right = groundAt(x - fz * wid / 2, z + fx * wid / 2);
  o.position.set(x, (front + back + left + right) / 4, z);
  o.rotation.set(Math.atan2(back - front, len), face, Math.atan2(right - left, wid), 'YXZ');
}

/** A thin column of falling water. */
function waterStream() {
  return new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 1, 10, 1, true),
    new THREE.MeshPhysicalMaterial({ color: '#cfe0e6', transmission: 0.6, roughness: 0.05, transparent: true, opacity: 0.7 }));
}

/** Runs `stream` from `top` to `bottom`, `k` thick (0 hides it). */
function pour(stream: THREE.Mesh, top: THREE.Vector3, bottom: THREE.Vector3, k: number) {
  stream.visible = k > 0.02;
  if (!stream.visible) return;
  stream.position.copy(top).lerp(bottom, 0.5);
  stream.scale.set(k, top.distanceTo(bottom), k);
  stream.lookAt(bottom);
  stream.rotateX(Math.PI / 2);
}

function Robot({ robot }: { robot: RobotModel }) {
  const parts = useMemo(() => ({ stream: waterStream(), spark: new THREE.PointLight('#bfe0ff', 0, 3, 2) }), []);
  const hit = useMemo(() => new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.1, 1.4), new THREE.MeshBasicMaterial({ visible: false })), []);
  useHitTarget('robot', hit);
  const v = useMemo(() => new THREE.Vector3(), []);
  useStoryFrame(({ t, idle }) => {
    const s = S.at(t);
    const { p, face } = ROBOT.at(t);
    onGround(robot.root, p[0], p[2], face, 1.25, 0.95);
    hit.position.copy(robot.root.position).setY(robot.root.position.y + 0.55);
    hit.rotation.y = face;
    // the head looks about a little on its own, as if listening
    robot.head.rotation.set(s.headTilt + Math.sin(idle * 0.7) * 0.03 * (1 - s.age), s.headYaw + Math.sin(idle * 0.43 + 1) * 0.06 * (1 - s.age), 0, 'YXZ');
    robot.lamp.intensity = s.lamp * 14;
    const glow = Math.max(s.lamp, 0.12 * (1 - s.age) * (t < 106 || t > 199 ? 1 : 1 - smoothstep(106, 109.5, t)));
    (robot.lens.material as THREE.MeshBasicMaterial).color.set('#ffd9a0').multiplyScalar(glow * 6);
    robot.setAge(s.age);
    // the drain under its body, standing over the seed
    const drainY = robot.root.localToWorld(v.set(0, 0.22, 0.6)).y;
    pour(parts.stream, v.set(PX, drainY, PZ), new THREE.Vector3(PX, plotY(), PZ), s.drain);
    // the lamp shorting out in the rain
    const flick = s.spark > 0 && s.spark < 1 ? (Math.sin(t * 61) * Math.sin(t * 23.3) > 0.2 ? 1 : 0) : 0;
    parts.spark.intensity = flick * 6;
    parts.spark.position.copy(robot.head.localToWorld(robot.lens.position.clone()));
    if (flick) (robot.lens.material as THREE.MeshBasicMaterial).color.set('#cfe8ff').multiplyScalar(5);
  });
  return (
    <>
      <primitive object={robot.root} />
      <primitive object={hit} />
      <primitive object={parts.stream} />
      <primitive object={parts.spark} />
    </>
  );
}

/** Shared between the plot and her hands: the seed and the bundle it is wrapped in. */
const SEED = { obj: null as THREE.Object3D | null };

/** The hole, its spoil, the wet patch; the sprout in the other endings and the grown seedling in the original. */
function Plot() {
  const [mango, seedling] = useGLTF(['mango', 'seedling'].map((n) => asset(`props/${n}.glb`)));
  const p = useMemo(() => {
    const soilMat = surface(new THREE.MeshStandardMaterial({ color: '#8a6a4c', roughness: 1 }), 'ground031', { size: 0.8, detail: 0.8, relief: 0.8 });
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.13, 24), new THREE.MeshStandardMaterial({ color: '#3a281a', roughness: 1 }));
    hole.rotation.x = -Math.PI / 2;
    const spoil = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), soilMat);
    const mound = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), soilMat);
    for (const m of [spoil, mound]) m.castShadow = m.receiveShadow = true;
    const wet = new THREE.Mesh(new THREE.CircleGeometry(0.5, 32), new THREE.MeshStandardMaterial({ color: '#2b1d12', roughness: 0.35, transparent: true, opacity: 0, depthWrite: false }));
    wet.rotation.x = -Math.PI / 2;
    // a mango stone: the fruit's scan, pressed flat and dried to the husk's colour
    const seed = fitProp(mango.scene, 0.075);
    seed.scale.z *= 0.45;
    seed.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) { const mat = (m.material as THREE.MeshStandardMaterial).clone(); mat.color.set('#d8c49a'); mat.map = null; mat.roughness = 0.9; m.material = mat; }
    });
    // a young seedling: one stem and a few leaves, its stem planted in the middle of the mound
    const plant = (size: number) => {
      const o = fitProp(seedling.scene, size);
      o.children[0].position.x = o.children[0].position.z = 0;
      o.rotation.y = 2.2;
      return o;
    };
    const shoot = plant(0.24), young = plant(0.42);
    return { hole, spoil, mound, wet, seed, shoot, young, placed: false };
  }, [mango, seedling]);
  SEED.obj = p.seed;
  useStoryFrame(({ t }) => {
    const s = S.at(t), y = plotY();
    if (!p.placed) {
      // the ground under the vault is only known once the set has loaded
      p.placed = true;
      p.hole.position.set(PX, y + 0.012, PZ);
      p.spoil.position.set(PX - 0.3, y - 0.02, PZ - 0.1);
      p.mound.position.set(PX, y - 0.01, PZ);
      p.wet.position.set(PX + 0.03, y + 0.015, PZ);
      p.shoot.position.set(PX, y - 0.01, PZ);
      p.young.position.set(PX, y - 0.02, PZ);
    }
    // the hole widens with each scoop; the spoil heap grows beside it and goes back in
    p.hole.visible = s.dug > 0.03 && s.soil < 0.25 && t < 199;
    p.hole.scale.setScalar(0.35 + 0.65 * Math.min(1, s.dug));
    p.spoil.visible = s.dug > 0.03 && s.soil < 0.98;
    const heap = Math.min(1, s.dug) * (1 - s.soil);
    p.spoil.scale.set(0.4 + 0.6 * heap, 0.35 * heap + 0.02, 0.8 * (0.4 + 0.6 * heap));
    p.mound.visible = s.soil > 0.02;
    p.mound.scale.set(0.8 + 0.2 * s.soil, 0.06 + 0.2 * s.soil, 0.8 + 0.2 * s.soil);
    (p.wet.material as THREE.MeshStandardMaterial).opacity = Math.min(0.85, s.wet * 0.85);
    p.wet.visible = s.wet > 0.01 && s.tree < 0.5;
    p.shoot.visible = s.sprout > 0.5;
    p.young.visible = s.tree > 0.5;
  });
  return (
    <>
      <primitive object={p.hole} /><primitive object={p.spoil} /><primitive object={p.mound} />
      <primitive object={p.wet} /><primitive object={p.seed} /><primitive object={p.shoot} /><primitive object={p.young} />
    </>
  );
}

/** An invisible sky over the vault for the third choice ("Wait for rain"). */
function SkyTarget() {
  const m = useMemo(() => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(60, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), new THREE.MeshBasicMaterial({ visible: false, side: THREE.BackSide }));
    s.position.set(PX, 0, PZ);
    return s;
  }, []);
  useHitTarget('sky', m);
  return <primitive object={m} />;
}

const RB_BONES = {
  Head: 'Bip01_Head', neck_01: 'Bip01_Neck', pelvis: 'Bip01_Pelvis', spine: 'Bip01_Spine2',
  hand_l: 'Bip01_L_Hand', hand_r: 'Bip01_R_Hand', upperarm_l: 'Bip01_L_UpperArm', upperarm_r: 'Bip01_R_UpperArm',
  lowerarm_l: 'Bip01_L_Forearm', lowerarm_r: 'Bip01_R_Forearm',
};
const GIRL = {
  parts: [asset('characters/rb-seed-girl.glb')], boneMap: RB_BONES,
  animations: ['walk', 'idle', 'crouch-in', 'crouch', 'crouch-gesture', 'crouch-out', 'look', 'cough', 'hold', 'cheer', 'sad'].map((c) => asset(`animations/rb-girl-${c}.glb`)),
};

const STRIDE_SAMPLES = [-0.22, -0.11, 0, 0.11, 0.22];

/** Puts each foot on the ground under it, lowering her hips when a foot must reach down. */
function plantFeet(her: Character) {
  const legs = (['L', 'R'] as const).map((s) => {
    const foot = her.bone(`Bip01_${s}_Foot`), at = foot.getWorldPosition(new THREE.Vector3());
    return { s, foot, at, lift: groundAt(at.x, at.z) - her.root.position.y };
  });
  const drop = Math.min(0, ...legs.map((l) => l.lift));
  if (Math.max(...legs.map((l) => Math.abs(l.lift))) < 0.01) return;
  her.root.position.y += drop;
  her.root.updateMatrixWorld(true);
  const fwd = new THREE.Vector3(Math.sin(her.root.rotation.y), 0, Math.cos(her.root.rotation.y));
  for (const l of legs) {
    const thigh = her.bone(`Bip01_${l.s}_Thigh`), calf = her.bone(`Bip01_${l.s}_Calf`);
    const knee = calf.getWorldPosition(new THREE.Vector3()).addScaledVector(fwd, 0.5);
    solveTwoBone(thigh, calf, l.foot, l.at.clone().setY(l.at.y + l.lift), knee, 1);
  }
}

type K4 = Key<number[]>;
const H = HANDS;
/** Hand targets near the hole, as [dx, dy, dz, weight] from the hole and the ground there. */
const HOLE = [0, 0.05, 0], NEAR = [-0.02, 0.05, -0.13], LIFT = [-0.15, 0.2, -0.15], SPOIL = [-0.3, 0.09, -0.12], ABOVE = [-0.08, 0.16, 0.02];
const BRACE = [0.2, 0.05, -0.02], CLOTH_AT = [0.3, 0.03, -0.12];
/** Her right hand: scoops from the hole onto the heap, then pushes the heap back in. */
const RIGHT = new Track<number[]>([
  { t: H.dig - 0.3, v: [...LIFT, 0] },
  ...Array.from({ length: H.scoops }, (_, c): K4[] => {
    const t0 = H.dig + c * H.scoop;
    return [{ t: t0, v: [...HOLE, 1] }, { t: t0 + 0.45, v: [...NEAR, 1] }, { t: t0 + 0.75, v: [...LIFT, 1] }, { t: t0 + 1.0, v: [...SPOIL, 1] }, { t: t0 + 1.2, v: [...ABOVE, 1] }];
  }).flat(),
  { t: H.dig + H.scoops * H.scoop + 0.3, v: [...ABOVE, 0] },
  { t: H.sweep - 0.25, v: [-0.27, 0.07, -0.08, 0] }, { t: H.sweep, v: [-0.27, 0.07, -0.08, 1] },
  { t: H.sweep + 0.6, v: [-0.04, 0.06, 0, 1] }, { t: H.sweep + 0.9, v: [-0.25, 0.08, -0.06, 1] }, { t: H.sweep + 1.5, v: [-0.04, 0.06, 0, 1] },
  { t: H.swept, v: [-0.06, 0.14, -0.08, 1] }, { t: H.swept + 0.3, v: [-0.06, 0.14, -0.08, 0] },
]);
/** Her left hand: braced on the ground, then the seed from the cloth into the hole, then the soil. */
const LEFT = new Track<number[]>([
  { t: H.dig - 0.2, v: [...BRACE, 0] }, { t: H.dig + 0.2, v: [...BRACE, 1] }, { t: H.seedReach, v: [...BRACE, 1] },
  { t: H.seedGrab - 0.15, v: [CLOTH_AT[0], 0.06, CLOTH_AT[2], 1] }, { t: H.seedGrab, v: [CLOTH_AT[0], 0.06, CLOTH_AT[2], 1] },
  { t: H.seedOver, v: [0, 0.2, -0.02, 1] }, { t: H.seedDrop, v: [0, 0.07, 0, 1] }, { t: H.seedDrop + 0.4, v: [0.12, 0.16, -0.1, 1] },
  { t: H.sweep, v: [0.25, 0.07, 0.03, 1] }, { t: H.sweep + 0.6, v: [0.04, 0.06, 0.01, 1] }, { t: H.sweep + 0.9, v: [0.25, 0.08, 0.05, 1] },
  { t: H.sweep + 1.5, v: [0.04, 0.06, 0.01, 1] }, { t: H.swept, v: [0.08, 0.14, -0.08, 1] }, { t: H.swept + 0.3, v: [0.08, 0.14, -0.08, 0] },
]);
const fromHole = (v: number[], out: THREE.Vector3) => out.set(PX + v[0], plotY() + v[1], PZ + v[2]);
const ease = (a: number, b: number, t: number) => smoothstep(a, b, t);

/** When she sets the can down: once in each ending. */
const canDown = (t: number) => (t >= RAIN.from - 0.1 ? H.canDown[2] : t >= HER_WATER.from - 0.1 ? H.canDown[1] : H.canDown[0]);
/** Where the can is: on the robot's back, in her right hand, or on the ground where she set it. */
function canIs(t: number): 'deck' | 'hand' | 'ground' {
  if (t < H.canLift) return 'deck';
  // later on, it rides on the robot's back again
  if ((t >= 126 && t < HER_WATER.from - 0.1) || (t >= 222 && t < RAIN.from - 0.1)) return 'deck';
  return t < canDown(t) + 0.7 ? 'hand' : 'ground';
}
/** How far the can is tipped: over the hole, a few drops, a shake; upright again as she sets it down. */
function canTilt(t: number) {
  if (t < H.canTip) return 0;
  const down = canDown(t);
  const shake = t < CHOICE ? Math.sin((t - H.canShake) * 26) * 0.14 * smoothstep(H.canShake, H.canShake + 0.15, t) * (1 - smoothstep(CHOICE - 0.2, CHOICE, t)) : 0;
  return (smoothstep(H.canTip, H.canTip + 0.6, t) * 2.0 + shake) * (1 - smoothstep(down, down + 0.4, t));
}

/** Turns `bone` by `angle` about a world axis. */
const _q = new THREE.Quaternion(), _qp = new THREE.Quaternion(), _qw = new THREE.Quaternion();
function bendWorld(bone: THREE.Object3D, axis: THREE.Vector3, angle: number) {
  if (Math.abs(angle) < 1e-4) return;
  bone.getWorldQuaternion(_qw);
  _qw.premultiply(_q.setFromAxisAngle(axis, angle));
  bone.parent!.getWorldQuaternion(_qp);
  bone.quaternion.copy(_qw.premultiply(_qp.invert()));
  bone.updateMatrixWorld(true);
}

function Girl({ robot }: { robot: RobotModel }) {
  const her = useCharacter(GIRL);
  const [canteenSrc, canSrc] = useGLTF([asset('props/canteen.glb'), asset('props/jerrycan.glb')]);
  const bits = useMemo(() => {
    const canteen = fitProp(canteenSrc.scene, 0.2);
    const jerry = fitProp(canSrc.scene, 0.42);
    // the cloth the seed is wrapped in
    const cloth = new THREE.Mesh(new THREE.SphereGeometry(0.07, 18, 10), new THREE.MeshStandardMaterial({ color: '#b89a72', roughness: 1 }));
    cloth.scale.set(1.2, 0.5, 1.0);
    cloth.castShadow = true;
    return { canteen, jerry, cloth, stream: waterStream(), drops: waterStream() };
  }, [canteenSrc, canSrc]);
  const hit = useMemo(() => new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), new THREE.MeshBasicMaterial({ visible: false })), []);
  useHitTarget('canteen', hit);
  const v = useMemo(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), d: new THREE.Vector3(), e: new THREE.Vector3(), q: new THREE.Quaternion(), q2: new THREE.Quaternion() }), []);
  /** The can's handle and the canteen's waist, where a hand closes on them (in their own frames). */
  const GRIP = useMemo(() => new THREE.Vector3(0, 0.4, 0), []), CGRIP = useMemo(() => new THREE.Vector3(0, 0.1, 0), []);
  useStoryFrame(({ t, idle }) => {
    const s = S.at(t), y = plotY();
    const clips = HER_CLIPS.sample(t, idle).map((c) => (STRIDE[c.clip] ? { ...c, time: HER.walked(t) / STRIDE[c.clip] } : c));
    her.pose(clips);
    her.root.getObjectByName('Bip01')!.position.x = 0;
    her.root.getObjectByName('Bip01')!.position.z = 0;
    const { p, face } = HER.at(t);
    const fx = Math.sin(face), fz = Math.cos(face);
    let gy = 0;
    for (const d of STRIDE_SAMPLES) gy += groundAt(p[0] + fx * d, p[2] + fz * d);
    her.root.position.set(p[0], gy / STRIDE_SAMPLES.length, p[2]);
    her.root.rotation.set(0, face, 0);
    her.root.visible = !(t >= 126 && t < 138);
    her.root.updateMatrixWorld(true);
    plantFeet(her);

    const fwd = new THREE.Vector3(fx, 0, fz), side = new THREE.Vector3(fz, 0, -fx), up = new THREE.Vector3(0, 1, 0);
    // she leans in over the hole while she works it
    const lean = Math.min(smoothstep(H.dig - 0.6, H.dig, t), 1 - smoothstep(H.swept, H.swept + 0.6, t)) * 0.8
      + (canIs(t) === 'deck' ? 0 : Math.min(t >= HER_WATER.from - 0.1 ? 1 : smoothstep(H.canOver - 0.4, H.canOver, t), 1 - smoothstep(canDown(t) + 0.7, canDown(t) + 1.2, t)) * 0.25);
    for (const b of ['Bip01_Spine1', 'Bip01_Spine2']) bendWorld(her.bone(b), side, lean / 2);

    // where she looks
    robot.root.updateMatrixWorld(true);
    const head = robot.head.getWorldPosition(v.c);
    const hole = v.d.set(PX, y, PZ);
    let look: THREE.Vector3 | null = null;
    if (t > 12 && t < 21.5) look = bits.cloth.position;
    else if (t > 70 && t < H.seedReach) look = hole;
    else if (t >= H.seedReach && t < H.seedGrab + 0.1) look = bits.cloth.position;
    else if (t >= H.seedGrab + 0.1 && t < 83) look = hole;
    else if (t > 84.8 && t < 86.8) look = bits.jerry.position;
    else if (t > 89.2 && t < 94) look = hole;
    else if (t >= 94 && t < 113) look = head;
    else if (t > 200 && t < 208) look = hole;
    else if (t > 222 && t < 236) look = v.e.set(PX, y + 0.1, PZ);
    else if (t > 314 && t < 320) look = v.e.set(PX, 20, PZ + 6);
    else if (t > 320 && t < 344) look = head;
    if (look) {
      lookAt(her.bone('neck_01'), her.root, look, 0.5, 0.6);
      lookAt(her.bone('Head'), her.root, look, 0.7, 0.8);
    }

    const shoulderR = her.bone('upperarm_r').getWorldPosition(new THREE.Vector3());
    const shoulderL = her.bone('upperarm_l').getWorldPosition(new THREE.Vector3());
    const poleR = shoulderR.clone().addScaledVector(side, -0.35).addScaledVector(fwd, -0.1).addScaledVector(up, -0.35);
    const poleL = shoulderL.clone().addScaledVector(side, 0.35).addScaledVector(fwd, -0.1).addScaledVector(up, -0.35);
    const reach = (k: 'r' | 'l', target: THREE.Vector3, w: number) =>
      solveTwoBone(her.bone(`upperarm_${k}`), her.bone(`lowerarm_${k}`), her.bone(`hand_${k}`), target, k === 'r' ? poleR : poleL, w);
    const palm = (k: 'R' | 'L', out: THREE.Vector3) =>
      her.bone(`hand_${k.toLowerCase()}`).getWorldPosition(out).lerp(her.bone(`Bip01_${k}_Finger2`).getWorldPosition(new THREE.Vector3()), 0.6);

    // the bundle: carried at her chest in both hands all the way, then set down beside the hole
    const chest = shoulderR.clone().addScaledVector(side, 0.11).addScaledVector(fwd, 0.26).setY(shoulderR.y - 0.28);
    const ground = fromHole(CLOTH_AT, new THREE.Vector3());
    const setting = smoothstep(H.bundleDown, H.bundleDown + 0.8, t);
    const onGround = t >= H.bundleDown && t < 126 || t >= HER_WATER.from - 0.1 && t < 222 || t >= RAIN.from - 0.1;
    bits.cloth.visible = t < H.bundleDown + 0.8 || onGround;
    bits.cloth.position.copy(t < H.bundleDown ? chest : chest.clone().lerp(ground, t < H.bundleDown + 0.8 ? setting : 1));
    bits.cloth.rotation.set(0, face, 0);
    const carry = t < H.bundleDown + 0.8 ? 1 : 1 - smoothstep(H.bundleDown + 0.8, H.bundleDown + 1.0, t);
    if (carry > 0) for (const [k, sgn] of [['r', -1], ['l', 1]] as const) {
      reach(k, bits.cloth.position.clone().addScaledVector(side, sgn * 0.07).setY(bits.cloth.position.y - 0.04), carry);
    }

    // digging, the seed and the soil
    const r = RIGHT.sample(t), l = LEFT.sample(t);
    if (r[3] > 0) reach('r', fromHole(r, new THREE.Vector3()), r[3]);
    if (l[3] > 0) reach('l', fromHole(l, new THREE.Vector3()), l[3]);
    const seed = SEED.obj;
    if (seed) {
      seed.rotation.set(0, face, 0);
      if (t < H.seedGrab) {
        // in the cloth, seen when it is opened
        seed.visible = s.bundle > 0.3 && bits.cloth.visible;
        seed.position.copy(bits.cloth.position).setY(bits.cloth.position.y + 0.03 + s.bundle * 0.015);
      } else if (t < H.seedDrop) {
        seed.visible = true;
        palm('L', seed.position).y -= 0.035;
      } else {
        // let go just over the hole, it drops in and lies there until the soil covers it
        seed.visible = s.soil < 0.5 && t < 199;
        const fall = smoothstep(H.seedDrop, H.seedDrop + 0.15, t);
        seed.position.set(PX, y + 0.05 - fall * 0.07, PZ);
      }
    }

    // the can: lifted off the robot's back by its handle, carried at her side, tipped over the hole, set down
    const down = canDown(t), is = canIs(t);
    const can = bits.jerry;
    const deckAt = robot.deck.clone().applyMatrix4(robot.root.matrixWorld);
    const qDeck = v.q.setFromEuler(new THREE.Euler(robot.root.rotation.x, ROBOT.at(t).face + Math.PI / 2, robot.root.rotation.z, 'YXZ'));
    const qHand = v.q2.setFromEuler(new THREE.Euler(0, face + Math.PI / 2, canTilt(t), 'YXZ'));
    const setAt = new THREE.Vector3(PX - 0.45, y, PZ + 0.05);
    const handleOnDeck = deckAt.clone().add(GRIP.clone().applyQuaternion(qDeck));
    const handleSet = setAt.clone().add(GRIP);
    const atSide = shoulderR.clone().addScaledVector(side, -0.1).addScaledVector(fwd, 0.06).addScaledVector(up, -0.5);
    const overHole = new THREE.Vector3(PX + 0.02, y + 0.4, PZ - 0.05);
    const late = t >= HER_WATER.from - 0.1;
    let target: THREE.Vector3 | null = null, w = 0;
    if (!late && t >= H.canReach && t < H.canLift) { target = handleOnDeck; w = smoothstep(H.canReach, H.canLift - 0.1, t); }
    else if (!late && t >= H.canLift && t < H.canCarry) { target = handleOnDeck.clone().lerp(atSide, ease(H.canLift, H.canCarry, t)); w = 1; }
    else if (!late && t >= H.canCarry && t < H.canLower) { target = atSide; w = 1; }
    else if (!late && t >= H.canLower && t < H.canOver) { target = atSide.clone().lerp(overHole, ease(H.canLower, H.canOver, t)); w = 1; }
    else if (t >= H.canOver && t < down) { target = overHole; w = 1; }
    else if (t >= down && t < down + 0.7) { target = overHole.clone().lerp(handleSet, ease(down, down + 0.7, t)); w = 1; }
    else if (t >= down + 0.7 && t < down + 1.1) { target = handleSet; w = 1 - smoothstep(down + 0.7, down + 1.1, t); }
    if (target && w > 0) reach('r', target.clone().addScaledVector(up, 0.03), w);
    if (is === 'deck') {
      can.quaternion.copy(qDeck);
      can.position.copy(deckAt);
    } else if (is === 'hand') {
      // the handle stays in her palm; while she lifts it, it turns from the robot's heading to hers
      can.quaternion.copy(qDeck).slerp(qHand, ease(H.canLift, H.canCarry, t));
      if (late) can.quaternion.copy(qHand);
      can.position.copy(palm('R', new THREE.Vector3())).sub(GRIP.clone().applyQuaternion(can.quaternion));
    } else {
      can.quaternion.setFromEuler(new THREE.Euler(0, FACE.north + Math.PI / 2, 0, 'YXZ'));
      can.position.copy(setAt);
    }
    // her left hand steadies its base while it is tipped; a few drops come out
    const steady = Math.min(smoothstep(H.canTip - 0.2, H.canTip + 0.2, t), 1 - smoothstep(down, down + 0.3, t)) * (is === 'hand' && t >= H.canTip ? 1 : 0);
    can.updateMatrixWorld(true);
    if (steady > 0) reach('l', can.localToWorld(new THREE.Vector3(0, 0.06, 0)), steady);
    const mouth = can.localToWorld(new THREE.Vector3(0, 0.42, 0));
    pour(bits.drops, mouth, new THREE.Vector3(PX, y, PZ), t < 199 ? 0.3 * Math.min(smoothstep(H.canTip + 0.4, H.canTip + 0.5, t), 1 - smoothstep(H.canTip + 0.8, H.canTip + 1.0, t)) : 0);

    // a hand on the robot as it drains itself
    if (s.handOn > 0) reach('l', head.clone().setY(head.y + 0.02), s.handOn);

    // her canteen at her hip; in her right hand to pour over the seed
    const hip = her.bone('pelvis').getWorldPosition(new THREE.Vector3());
    const onHip = hip.clone().addScaledVector(side, -0.16).addScaledVector(fwd, 0.02).setY(hip.y - 0.18);
    const c0 = H.canteen;
    const overC = new THREE.Vector3(PX, y + 0.42, PZ - 0.08);
    let cw = 0, ct: THREE.Vector3 | null = null;
    if (t >= c0 && t < c0 + 0.6) { ct = onHip.clone().add(CGRIP); cw = smoothstep(c0, c0 + 0.5, t); }
    else if (t >= c0 + 0.6 && t < c0 + 1.3) { ct = onHip.clone().add(CGRIP).lerp(overC, ease(c0 + 0.6, c0 + 1.3, t)); cw = 1; }
    else if (t >= c0 + 1.3 && t < c0 + 5.8) { ct = overC; cw = 1; }
    else if (t >= c0 + 5.8 && t < c0 + 6.4) { ct = overC.clone().lerp(onHip.clone().add(CGRIP), ease(c0 + 5.8, c0 + 6.4, t)); cw = 1; }
    else if (t >= c0 + 6.4 && t < c0 + 6.8) { ct = onHip.clone().add(CGRIP); cw = 1 - smoothstep(c0 + 6.4, c0 + 6.8, t); }
    if (ct && cw > 0) reach('r', ct, cw);
    const tip = Math.min(smoothstep(c0 + 1.2, c0 + 1.8, t), 1 - smoothstep(c0 + 5.2, c0 + 5.8, t)) * 1.9;
    if (t >= c0 + 0.6 && t < c0 + 6.4) {
      bits.canteen.rotation.set(0, face, -tip, 'YXZ');
      bits.canteen.updateMatrixWorld();
      bits.canteen.position.copy(palm('R', new THREE.Vector3())).sub(CGRIP.clone().applyEuler(bits.canteen.rotation));
      bits.canteen.updateMatrixWorld();
      pour(bits.stream, bits.canteen.localToWorld(new THREE.Vector3(0, 0.2, 0)), new THREE.Vector3(PX, y, PZ), smoothstep(c0 + 1.6, c0 + 2.0, t) * (1 - smoothstep(c0 + 4.8, c0 + 5.2, t)) * 0.8);
    } else {
      bits.stream.visible = false;
      bits.canteen.position.copy(onHip);
      bits.canteen.rotation.set(0, face + Math.PI / 2, 0);
    }
    hit.position.copy(hip);
  });
  return (
    <>
      <primitive object={her.root} />
      <primitive object={bits.canteen} />
      <primitive object={bits.jerry} />
      <primitive object={bits.cloth} />
      <primitive object={bits.stream} />
      <primitive object={bits.drops} />
      <primitive object={hit} />
    </>
  );
}
