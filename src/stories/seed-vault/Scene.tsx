import * as THREE from 'three';
import { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { useStoryFrame, useHitTarget } from '../../engine/clock';
import { useCharacter, lookAt, type Character } from '../../engine/character';
import { solveTwoBone } from '../../engine/ik';
import { surface } from '../../engine/surface';
import { NarratorCamera } from '../../engine/camera';
import { publicUrl } from '../../engine/types';
import { smoothstep } from '../../engine/timeline';
import { BlowingDust, PlainSky, Rain, fitProp, groundAt, useDustPlain } from '../../sets/dust-plain';
import { useRobot, type Robot as RobotModel } from '../../characters/robot';
import { CAMERA, DUST_AT, HER, HER_CLIPS, PLOT, RAIN, RAIN_FALL, ROBOT, S, STRIDE, WIND, weather } from './script';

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

/** The jerrycan: on the robot's back, or in her hand. */
const CAN = { obj: null as THREE.Object3D | null };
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

/** Her canteen, on a strap at her hip, or in her hand. */
const CANTEEN = { obj: null as THREE.Object3D | null };

function Robot({ robot }: { robot: RobotModel }) {
  const [can, tree] = useGLTF(['jerrycan', 'mango-tree'].map((n) => asset(`props/${n}.glb`)));
  const parts = useMemo(() => {
    const jerry = fitProp(can.scene, 0.42);
    CAN.obj = jerry;
    // water from its drain, falling onto the seed
    const stream = waterStream();
    const spark = new THREE.PointLight('#bfe0ff', 0, 3, 2);
    // years later: the mango tree over the plot
    const grown = fitProp(tree.scene, 3.6);
    grown.position.set(PX - 0.2, plotY() - 0.05, PZ + 0.1);
    grown.visible = false;
    // the scan's leaves are near black in our light: lift them a little
    grown.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m?.color) m.color.multiply(new THREE.Color(1.25, 1.1, 0.8)); });
    return { jerry, stream, spark, grown };
  }, [can, tree]);
  const hit = useMemo(() => new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.1, 1.4), new THREE.MeshBasicMaterial({ visible: false })), []);
  useHitTarget('robot', hit);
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
    // the can rides on its back until she lifts it
    if (s.canHand <= 0) {
      robot.root.updateMatrixWorld(true);
      parts.jerry.position.copy(robot.deck).applyMatrix4(robot.root.matrixWorld);
      parts.jerry.rotation.set(robot.root.rotation.x, face + Math.PI / 2, robot.root.rotation.z, 'YXZ');
    }
    // the drain under its body
    pour(parts.stream, robot.root.localToWorld(new THREE.Vector3(0, 0.22, 0.6)), new THREE.Vector3(PX + 0.05, plotY(), PZ), s.drain);
    // the lamp shorting out in the rain
    const flick = s.spark > 0 && s.spark < 1 ? (Math.sin(t * 61) * Math.sin(t * 23.3) > 0.2 ? 1 : 0) : 0;
    parts.spark.intensity = flick * 6;
    parts.spark.position.copy(robot.head.localToWorld(robot.lens.position.clone()));
    if (flick) (robot.lens.material as THREE.MeshBasicMaterial).color.set('#cfe8ff').multiplyScalar(5);
    parts.grown.visible = s.tree > 0.5;
  });
  return (
    <>
      <primitive object={robot.root} />
      <primitive object={hit} />
      <primitive object={parts.jerry} />
      <primitive object={parts.stream} />
      <primitive object={parts.spark} />
      <primitive object={parts.grown} />
    </>
  );
}

/** The hole, its spoil, the seed and the wet patch; the sprout in the other endings. */
function Plot() {
  const [mango, seedling] = useGLTF(['mango', 'seedling'].map((n) => asset(`props/${n}.glb`)));
  const p = useMemo(() => {
    const y = plotY();
    const soilMat = surface(new THREE.MeshStandardMaterial({ color: '#8a6a4c', roughness: 1 }), 'ground031', { size: 0.8, detail: 0.8, relief: 0.8 });
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.16, 24), new THREE.MeshStandardMaterial({ color: '#3a281a', roughness: 1 }));
    hole.rotation.x = -Math.PI / 2;
    hole.position.set(PX, y + 0.012, PZ);
    const spoil = new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), soilMat);
    spoil.position.set(PX + 0.27, y - 0.02, PZ + 0.05);
    spoil.scale.set(1, 0.35, 0.8);
    const mound = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), soilMat);
    mound.position.set(PX, y - 0.01, PZ);
    mound.scale.set(1, 0.25, 1);
    for (const m of [spoil, mound]) m.castShadow = m.receiveShadow = true;
    const wet = new THREE.Mesh(new THREE.CircleGeometry(0.55, 32), new THREE.MeshStandardMaterial({ color: '#2b1d12', roughness: 0.35, transparent: true, opacity: 0, depthWrite: false }));
    wet.rotation.x = -Math.PI / 2;
    wet.position.set(PX + 0.05, y + 0.015, PZ);
    // a mango stone: the fruit's scan, pressed flat and dried to the husk's colour
    const seed = fitProp(mango.scene, 0.06);
    seed.scale.z *= 0.45;
    seed.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) { const mat = (m.material as THREE.MeshStandardMaterial).clone(); mat.color.set('#d8c49a'); mat.map = null; mat.roughness = 0.9; m.material = mat; }
    });
    // a young seedling: one stem and a few leaves, its stem planted in the middle of the mound
    const shoot = fitProp(seedling.scene, 0.24);
    shoot.children[0].position.x = shoot.children[0].position.z = 0;
    shoot.position.set(PX, y - 0.01, PZ);
    shoot.rotation.y = 2.2;
    return { hole, spoil, mound, wet, seed, shoot, y };
  }, [mango, seedling]);
  useStoryFrame(({ t }) => {
    const s = S.at(t);
    p.hole.visible = s.dug > 0.05 && s.soil < 0.6 && t < 199;
    p.hole.scale.setScalar(Math.min(1, s.dug * 1.5));
    p.spoil.visible = s.dug > 0.05;
    p.spoil.scale.set(Math.min(1, s.dug), 0.35 * Math.min(1, s.dug) * (1 - s.soil * 0.7), 0.8 * Math.min(1, s.dug));
    p.mound.visible = s.soil > 0.3;
    (p.wet.material as THREE.MeshStandardMaterial).opacity = Math.min(0.85, s.wet * 0.85);
    p.wet.visible = s.wet > 0.01 && s.tree < 0.5;
    // the seed lies in the cloth until it goes into the hole
    p.seed.visible = (t > 12 && t < 21.5) || (s.seedIn > 0 && s.soil < 0.5 && t < 199);
    if (s.seedIn > 0) p.seed.position.set(PX, p.y + 0.12 - s.seedIn * 0.15, PZ);
    p.shoot.visible = s.sprout > 0.5;
    (p.seed.userData as { inCloth?: boolean }).inCloth = t < 21.5;
  });
  SEED.obj = p.seed;
  return (
    <>
      <primitive object={p.hole} /><primitive object={p.spoil} /><primitive object={p.mound} />
      <primitive object={p.wet} /><primitive object={p.seed} /><primitive object={p.shoot} />
    </>
  );
}
const SEED = { obj: null as THREE.Object3D | null };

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

function Girl({ robot }: { robot: RobotModel }) {
  const her = useCharacter(GIRL);
  const [canteenSrc] = useGLTF([asset('props/canteen.glb')]);
  const bits = useMemo(() => {
    const canteen = fitProp(canteenSrc.scene, 0.2);
    CANTEEN.obj = canteen;
    // the cloth the seed is wrapped in
    const cloth = new THREE.Mesh(new THREE.SphereGeometry(0.07, 18, 10), new THREE.MeshStandardMaterial({ color: '#b89a72', roughness: 1 }));
    cloth.scale.set(1.2, 0.5, 1.0);
    cloth.castShadow = true;
    return { canteen, cloth, stream: waterStream() };
  }, [canteenSrc]);
  const hit = useMemo(() => new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), new THREE.MeshBasicMaterial({ visible: false })), []);
  useHitTarget('canteen', hit);
  const v = useMemo(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3() }), []);
  useStoryFrame(({ t, idle }) => {
    const s = S.at(t);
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

    // where she looks
    const head = robot.head.getWorldPosition(v.c);
    let look: THREE.Vector3 | null = null;
    if (t > 12 && t < 21.5) look = v.a.copy(bits.cloth.position);
    else if (t > 27 && t < 35) look = v.a.copy(head);
    else if (t > 70 && t < 92) look = v.a.set(PX, plotY(), PZ);
    else if (t > 92 && t < 113) look = v.a.copy(head);
    else if (t > 200 && t < 210) look = v.a.set(PX, plotY(), PZ);
    else if (t > 222 && t < 236) look = v.a.set(PX, plotY() + 0.1, PZ);
    else if (t > 312 && t < 320) look = v.a.set(PX, 20, PZ + 6);
    else if (t > 320 && t < 344) look = v.a.copy(head);
    if (look) {
      lookAt(her.bone('neck_01'), her.root, look, 0.5, 0.6);
      lookAt(her.bone('Head'), her.root, look, 0.7, 0.8);
    }

    const shoulderR = her.bone('upperarm_r').getWorldPosition(v.b);
    const fwd = new THREE.Vector3(fx, 0, fz), side = new THREE.Vector3(fz, 0, -fx);
    // the bundle held at her chest, both hands under it
    bits.cloth.visible = t > 11.5 && t < 22;
    if (bits.cloth.visible) {
      const at = shoulderR.clone().addScaledVector(side, 0.11).addScaledVector(fwd, 0.26).setY(shoulderR.y - 0.28);
      bits.cloth.position.copy(at);
      bits.cloth.rotation.set(0, face, 0);
      const w = smoothstep(11.5, 12.6, t) * (1 - smoothstep(21.2, 22, t));
      for (const [k, sgn] of [['r', -1], ['l', 1]] as const) {
        const target = at.clone().addScaledVector(side, sgn * 0.07).setY(at.y - 0.04);
        const pole = her.bone(`upperarm_${k}`).getWorldPosition(new THREE.Vector3()).addScaledVector(side, sgn * 0.3).setY(at.y - 0.4);
        solveTwoBone(her.bone(`upperarm_${k}`), her.bone(`lowerarm_${k}`), her.bone(`hand_${k}`), target, pole, w);
      }
      if (SEED.obj) {
        SEED.obj.position.copy(at).setY(at.y + 0.03 + s.bundle * 0.015);
        SEED.obj.rotation.set(0, face, 0);
        SEED.obj.visible = s.bundle > 0.3;
      }
    }
    // the jerrycan in her right hand, tipped to pour
    if (CAN.obj && s.canHand > 0) {
      const hold = shoulderR.clone().addScaledVector(fwd, 0.32).setY(shoulderR.y - 0.25 + s.canTilt * 0.08);
      const pole = shoulderR.clone().addScaledVector(side, -0.4).setY(shoulderR.y - 0.5);
      solveTwoBone(her.bone('upperarm_r'), her.bone('lowerarm_r'), her.bone('hand_r'), hold, pole, smoothstep(0, 0.5, s.canHand));
      const hand = her.bone('hand_r').getWorldPosition(new THREE.Vector3());
      robot.root.updateMatrixWorld(true);
      const deck = robot.deck.clone().applyMatrix4(robot.root.matrixWorld);
      CAN.obj.position.copy(deck).lerp(hand.setY(hand.y - 0.4), smoothstep(0.3, 1, s.canHand));
      CAN.obj.rotation.set(0, face + Math.PI / 2, s.canTilt * 1.1, 'YXZ');
    }
    // a hand on the robot as it drains itself
    if (s.handOn > 0) {
      const top = head.clone().setY(head.y + 0.02);
      const pole = her.bone('upperarm_l').getWorldPosition(new THREE.Vector3()).addScaledVector(side, 0.4).setY(top.y - 0.5);
      solveTwoBone(her.bone('upperarm_l'), her.bone('lowerarm_l'), her.bone('hand_l'), top, pole, s.handOn);
    }
    // her canteen at her hip; in her hand to pour over the seed
    const hip = her.bone('pelvis').getWorldPosition(new THREE.Vector3());
    if (s.canteenPour > 0) {
      const over = new THREE.Vector3(PX, plotY() + 0.35, PZ);
      const pole = shoulderR.clone().addScaledVector(side, -0.4).setY(shoulderR.y - 0.5);
      solveTwoBone(her.bone('upperarm_r'), her.bone('lowerarm_r'), her.bone('hand_r'), over, pole, smoothstep(0, 0.6, s.canteenPour));
      bits.canteen.position.copy(her.bone('hand_r').getWorldPosition(new THREE.Vector3())).setY(over.y - 0.1);
      bits.canteen.rotation.set(0, face, -s.canteenPour * 1.9, 'YXZ');
      const mouth = bits.canteen.localToWorld(new THREE.Vector3(0, 0.1, 0));
      pour(bits.stream, mouth, new THREE.Vector3(PX, plotY(), PZ), smoothstep(0.6, 1, s.canteenPour) * 0.8);
    } else {
      bits.stream.visible = false;
      bits.canteen.position.copy(hip).addScaledVector(side, -0.16).addScaledVector(fwd, 0.02).setY(hip.y - 0.18);
      bits.canteen.rotation.set(0, face + Math.PI / 2, 0);
    }
    hit.position.copy(hip);
  });
  return (
    <>
      <primitive object={her.root} />
      <primitive object={bits.canteen} />
      <primitive object={bits.cloth} />
      <primitive object={bits.stream} />
      <primitive object={hit} />
    </>
  );
}
