import * as THREE from 'three';
import { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { publicUrl } from '../engine/types';
import { bendWorld, solveTwoBone } from '../engine/ik';
import { noise1 } from '../engine/random';
import { smoothstep } from '../engine/timeline';
import type { Ways } from '../engine/ways';

// Goats: Microsoft Rocketbox's brown and white goats (MIT). The models come rigged but with
// no clips, so they are walked in code: each hoof is planted on the ground where the path
// puts it and stays there until it lifts, so nothing slides however the goat turns or stops.

export type Coat = 'brown' | 'white';
export interface GoatSpec {
  coat: Coat;
  /** Multiplies the coat's colour, to tell goats of one coat apart. */
  tint?: THREE.ColorRepresentation;
  /** 1 is a grown nanny, about 0.75 m at the shoulder. */
  size?: number;
}

type Ground = (x: number, z: number) => number;

/** Metres a goat covers in one full cycle of its legs, by speed: short steps grazing, long ones at a trot. */
const stride = (speed: number) => 0.44 + 0.5 * smoothstep(1.2, 2.8, speed);
/** Share of each cycle a hoof spends on the ground. */
const DUTY = 0.6;
/** Metres of step per radian turned on the spot. */
const TURN_STEP = 0.3;
const STEP = 1 / 30;

/**
 * A goat's steps along a path: how far through its leg cycle it is at any time. The cycle
 * only advances when the goat moves or turns, so a standing goat's hooves stay put.
 */
export class Gait {
  private t0: number;
  private phases: Float32Array;
  /** Times the path jumps (a cut to another place): hooves are never planted across one. */
  private cuts: number[];
  constructor(public ways: Ways) {
    const w = ways.ways;
    this.t0 = w[0].t;
    this.cuts = w.filter((x, i) => i > 0 && x.t - w[i - 1].t < 0.05).map((x) => x.t);
    const n = Math.ceil((w[w.length - 1].t - this.t0) / STEP) + 2;
    this.phases = new Float32Array(n);
    let prev = ways.at(this.t0);
    for (let i = 1; i < n; i++) {
      const t = this.t0 + i * STEP, now = ways.at(t);
      const ds = ways.walked(t) - ways.walked(t - STEP);
      const jumped = Math.hypot(now.p[0] - prev.p[0], now.p[2] - prev.p[2]) > 1;
      const turned = jumped ? 0 : Math.abs(Math.atan2(Math.sin(now.face - prev.face), Math.cos(now.face - prev.face)));
      this.phases[i] = this.phases[i - 1] + ds / stride(ds / STEP) + (turned * TURN_STEP) / stride(0);
      prev = now;
    }
  }
  phase(t: number) {
    const f = Math.min(this.phases.length - 1, Math.max(0, (t - this.t0) / STEP)), i = Math.min(this.phases.length - 2, Math.floor(f));
    return this.phases[i] + (this.phases[i + 1] - this.phases[i]) * (f - i);
  }
  /** The first time the cycle reaches `phase`. */
  timeAt(phase: number) {
    const p = this.phases;
    if (phase <= p[0]) return this.t0;
    let lo = 0, hi = p.length - 1;
    if (phase >= p[hi]) return this.t0 + hi * STEP;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (p[mid] < phase) lo = mid; else hi = mid; }
    return this.t0 + (lo + (phase - p[lo]) / (p[hi] - p[lo] || 1)) * STEP;
  }
  /** The stretch of time around `t` with no jump in it. */
  take(t: number): [number, number] {
    let from = -Infinity, to = Infinity;
    for (const c of this.cuts) { if (c <= t) from = c; else { to = c - 0.05; break; } }
    return [from, to];
  }
  /** Metres a second, averaged over a moment either side. */
  speed(t: number) { return (this.ways.walked(t + 0.2) - this.ways.walked(t - 0.2)) / 0.4; }
}

export interface GoatPose {
  /** Head down to the grass, 0..1. */
  graze?: number;
  /** A world point to turn its head to, and how much (0..1). */
  look?: THREE.Vector3 | null;
  lookWeight?: number;
  /** Mouth open, 0..1 (a bleat). */
  bleat?: number;
  /** Time that never stops, for ears, tail and chewing. */
  idle: number;
}

export interface Goat {
  root: THREE.Group;
  bone(name: string): THREE.Bone;
  /** Where its muzzle is, in world space (after `walk`). */
  muzzle(out: THREE.Vector3): THREE.Vector3;
  /** Poses it at story time `t` on its path, hooves planted on `ground`. */
  walk(gait: Gait, t: number, ground: Ground, pose: GoatPose): void;
}

interface Leg {
  front: boolean;
  /** Where in the cycle this hoof comes down. */
  offset: number;
  scapula?: THREE.Bone;
  upper: THREE.Bone; lower: THREE.Bone; end: THREE.Bone;
  /** The end joint (knee or hock) at rest, in the goat's own space. */
  home: THREE.Vector3;
  endRest: THREE.Quaternion;
}

const UP = new THREE.Vector3(0, 1, 0);
const model = (coat: Coat) => publicUrl(`assets/characters/rb-goat-${coat}.glb`);

function build(src: THREE.Object3D, spec: GoatSpec, seed: number): Goat {
  const root = new THREE.Group();
  const body = cloneSkinned(src) as THREE.Group;
  const size = spec.size ?? 1;
  body.scale.multiplyScalar(size);
  root.add(body);
  body.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isMesh) return;
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    if (spec.tint) { m.material = (m.material as THREE.MeshStandardMaterial).clone(); (m.material as THREE.MeshStandardMaterial).color.set(spec.tint); }
  });
  root.updateMatrixWorld(true);
  const bones = new Map<string, THREE.Bone>();
  body.traverse((o) => { if ((o as THREE.Bone).isBone) bones.set(o.name.replace(/^goat_/, ''), o as THREE.Bone); });
  const bone = (n: string) => { const b = bones.get(n); if (!b) throw new Error(`goat has no bone ${n}`); return b; };
  const rest = [...bones.values()].map((b) => ({ b, q: b.quaternion.clone(), p: b.position.clone() }));
  const world = (b: THREE.Object3D) => b.getWorldPosition(new THREE.Vector3());
  const leg = (front: boolean, side: 'L' | 'R', offset: number): Leg => {
    const [upper, lower, end] = (front ? ['UpperArm', 'Forearm', 'Hand'] : ['Thigh', 'Calf', 'Foot']).map((n) => bone(`${side}_${n}`));
    return { front, offset, upper, lower, end, scapula: front ? bone(`${side}_Clavicle`) : undefined, home: world(end), endRest: end.getWorldQuaternion(new THREE.Quaternion()) };
  };
  // a walk in lateral sequence: left hind, left fore, right hind, right fore
  const legs = [leg(false, 'L', 0), leg(true, 'L', 0.28), leg(false, 'R', 0.5), leg(true, 'R', 0.78)];
  const shoulders = legs.flatMap((l) => (l.scapula ? [l.scapula] : []));
  const mouth = bone('Xtra_Mouth');
  const v = { a: new THREE.Vector3(), b: new THREE.Vector3(), fwd: new THREE.Vector3(), side: new THREE.Vector3(), q: new THREE.Quaternion() };

  /** Where hoof `l` stands for cycle `n`: under its shoulder or hip as that step begins, reaching half a step ahead. */
  const plant = (gait: Gait, l: Leg, n: number, t: number, out: THREE.Vector3) => {
    const [from, to] = gait.take(t);
    const clampT = (x: number) => Math.min(to, Math.max(from, x));
    const t0 = clampT(gait.timeAt(n + l.offset)), t1 = clampT(gait.timeAt(n + l.offset + DUTY));
    const at = gait.ways.at(t0), reach = Math.min(0.42, Math.max(0, gait.ways.walked(t1) - gait.ways.walked(t0))) / 2;
    const s = Math.sin(at.face), c = Math.cos(at.face);
    return out.set(at.p[0] + c * l.home.x + s * (l.home.z + reach), 0, at.p[2] - s * l.home.x + c * (l.home.z + reach));
  };

  return {
    root, bone,
    muzzle: (out) => mouth.getWorldPosition(out),
    walk(gait, t, ground, pose) {
      for (const r of rest) { r.b.quaternion.copy(r.q); r.b.position.copy(r.p); }
      const { p, face } = gait.ways.at(t);
      const s = Math.sin(face), c = Math.cos(face);
      const fwd = v.fwd.set(s, 0, c), side = v.side.set(c, 0, -s);
      const moving = Math.min(1, gait.speed(t) / 0.35), trot = smoothstep(1.4, 2.6, gait.speed(t));
      const cycle = gait.phase(t), graze = pose.graze ?? 0;
      // the body rides level with the ground under its shoulders and hips, a little lower when it reaches
      const gf = ground(p[0] + s * 0.3 * size, p[2] + c * 0.3 * size), gb = ground(p[0] - s * 0.35 * size, p[2] - c * 0.35 * size);
      const bob = Math.sin(cycle * Math.PI * 4) * 0.006 * moving * (1 + trot);
      root.position.set(p[0], (gf + gb) / 2 - (0.018 + trot * 0.02 + graze * 0.015) * size + bob, p[2]);
      root.rotation.set(Math.atan2(gb - gf, 0.65 * size) + graze * 0.05, face, Math.sin(cycle * Math.PI * 2) * 0.015 * moving, 'YXZ');
      root.updateMatrixWorld(true);
      const rootQ = root.getWorldQuaternion(new THREE.Quaternion());
      // the spine swings a little from side to side with the hind legs
      bendWorld(bone('Spine1'), UP, Math.sin(cycle * Math.PI * 2) * 0.04 * moving);

      // the neck goes down to the grass and nods with each step; the shoulders hang from it in
      // the rig, so they are put back where the body holds them before the legs are placed
      const pull = graze * (1 + Math.sin(pose.idle * 5.3 + seed) * 0.04 + Math.max(0, noise1(pose.idle * 1.7, seed)) * 0.06);
      const nod = Math.sin(cycle * Math.PI * 4 + 0.6) * 0.035 * moving * (1 - graze);
      const neck = bone('Neck');
      const held = shoulders.map((b) => ({ b, p: b.getWorldPosition(new THREE.Vector3()), q: b.getWorldQuaternion(new THREE.Quaternion()) }));
      bendWorld(neck, side, pull * 0.7 + nod);
      const neckQ = neck.getWorldQuaternion(new THREE.Quaternion()).invert();
      for (const h of held) {
        h.b.position.copy(neck.worldToLocal(h.p));
        h.b.quaternion.copy(neckQ).multiply(h.q);
        h.b.updateMatrixWorld(true);
      }

      for (const l of legs) {
        const k = cycle - l.offset, n = Math.floor(k), u = k - n;
        const foot = plant(gait, l, n, t, v.a);
        let lift = 0;
        if (u >= DUTY) {
          const w = (u - DUTY) / (1 - DUTY), e = w * w * (3 - 2 * w);
          foot.lerp(plant(gait, l, n + 1, t, v.b), e);
          lift = Math.sin(Math.PI * w) * moving;
        }
        const h = l.home.y;
        // in the air the cannon bone folds back under the leg, so the knee or hock leads
        const fold = lift * (l.front ? 0.75 : 0.45) * (1 + trot * 0.4);
        const target = new THREE.Vector3(foot.x, ground(foot.x, foot.z) + lift * (0.045 + trot * 0.05) * size, foot.z)
          .addScaledVector(UP, h * Math.cos(fold)).addScaledVector(fwd, h * Math.sin(fold));
        const hip = l.upper.getWorldPosition(new THREE.Vector3());
        if (l.scapula) {
          // the shoulder blade swings with the leg, which is where a goat's reach comes from
          bendWorld(l.scapula, side, THREE.MathUtils.clamp(target.clone().sub(hip).dot(fwd) / size, -0.2, 0.2) * -1.3);
          l.upper.getWorldPosition(hip);
        }
        const pole = hip.clone().addScaledVector(fwd, l.front ? -1 : 1).addScaledVector(UP, -0.2);
        solveTwoBone(l.upper, l.lower, l.end, target, pole, 1);
        // below the knee or hock the leg hangs as it stood, folded by the lift
        v.q.copy(rootQ).multiply(l.endRest);
        l.end.quaternion.copy(l.end.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(v.q));
        l.end.updateMatrixWorld(true);
        bendWorld(l.end, side, fold);
      }

      // the rest of the neck and the head follow, turned to what it watches
      bendWorld(bone('Neck1'), side, pull * 0.3);
      bendWorld(bone('Neck2'), side, pull * 0.15 - nod * 0.5);
      bendWorld(bone('Head'), side, pull * -0.1);
      const w = (pose.lookWeight ?? 1) * (1 - graze);
      if (pose.look && w > 0) {
        const head = bone('Head').getWorldPosition(new THREE.Vector3());
        const to = pose.look.clone().sub(head), flat = Math.hypot(to.x, to.z);
        const yaw = THREE.MathUtils.clamp(Math.atan2(Math.sin(Math.atan2(to.x, to.z) - face), Math.cos(Math.atan2(to.x, to.z) - face)), -1.3, 1.3) * w;
        const pitch = THREE.MathUtils.clamp(-Math.atan2(to.y, flat) - 0.1, -0.5, 0.7) * w;
        for (const [n, share] of [['Neck1', 0.3], ['Neck2', 0.3], ['Head', 0.4]] as const) {
          bendWorld(bone(n), UP, yaw * share);
          bendWorld(bone(n), v.b.copy(side).applyAxisAngle(UP, yaw * share), pitch * share);
        }
      }
      if (pose.bleat) bendWorld(mouth, side, pose.bleat * 0.5);
      // ears flick and the tail twitches on their own
      for (const [n, sgn] of [['Ear_L', 1], ['Ear_R', -1]] as const) {
        const flick = Math.max(0, noise1(pose.idle * 2.3 + sgn * 9, seed) - 0.55) * 2.2;
        bendWorld(bone(n), fwd, sgn * (flick * 0.6 + graze * 0.15));
      }
      bendWorld(bone('Tail'), fwd, Math.sin(pose.idle * 9 + seed) * 0.35 * Math.max(0, noise1(pose.idle * 0.9, seed + 3)));
    },
  };
}

/** A herd, one goat for each spec. */
export function useGoats(specs: GoatSpec[]): Goat[] {
  const [brown, white] = useGLTF([model('brown'), model('white')]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => specs.map((s, i) => build((s.coat === 'brown' ? brown : white).scene, s, i * 7.3 + 1)), [brown, white]);
}
