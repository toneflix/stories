import * as THREE from 'three';
import type { Character } from '../engine/character';
import { solveTwoBone } from '../engine/ik';

// Shared by every Microsoft Rocketbox person (MIT): the names of their bones, and feet that
// stand on uneven ground.

/** Rocketbox bones for the names scenes ask for (see CharacterSpec.boneMap). */
export const RB_BONES = {
  Head: 'Bip01_Head', neck_01: 'Bip01_Neck', pelvis: 'Bip01_Pelvis', spine: 'Bip01_Spine2',
  hand_l: 'Bip01_L_Hand', hand_r: 'Bip01_R_Hand', upperarm_l: 'Bip01_L_UpperArm', upperarm_r: 'Bip01_R_UpperArm',
  lowerarm_l: 'Bip01_L_Forearm', lowerarm_r: 'Bip01_R_Forearm',
};

/** Puts each foot on the ground under it, lowering the hips when a foot must reach down. */
export function plantFeet(who: Character, ground: (x: number, z: number) => number) {
  const legs = (['L', 'R'] as const).map((s) => {
    const foot = who.bone(`Bip01_${s}_Foot`), at = foot.getWorldPosition(new THREE.Vector3());
    return { s, foot, at, lift: ground(at.x, at.z) - who.root.position.y };
  });
  const drop = Math.min(0, ...legs.map((l) => l.lift));
  if (Math.max(...legs.map((l) => Math.abs(l.lift))) < 0.01) return;
  who.root.position.y += drop;
  who.root.updateMatrixWorld(true);
  const fwd = new THREE.Vector3(Math.sin(who.root.rotation.y), 0, Math.cos(who.root.rotation.y));
  for (const l of legs) {
    const thigh = who.bone(`Bip01_${l.s}_Thigh`), calf = who.bone(`Bip01_${l.s}_Calf`);
    const knee = calf.getWorldPosition(new THREE.Vector3()).addScaledVector(fwd, 0.5);
    solveTwoBone(thigh, calf, l.foot, l.at.clone().setY(l.at.y + l.lift), knee, 1);
  }
}
