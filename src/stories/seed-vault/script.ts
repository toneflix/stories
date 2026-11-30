import { beats } from '../../engine/beats';
import { ClipTrack } from '../../engine/clips';
import type { CameraKey } from '../../engine/camera';
import type { Cue, Ending } from '../../engine/types';
import { Ways } from '../../engine/ways';
import type { Weather } from '../../sets/dust-plain';
import { Track } from '../../engine/timeline';

// The whole film on one page, in story seconds. The original runs 0-138; the two other
// endings sit after it on the same clock and are reached only from the choice at 92.

export const DURATION = 138;
export const CHOICE = 92;
/** Where each alternate ending starts and stops on the story clock. */
export const HER_WATER = { from: 200, to: 236 };
export const RAIN = { from: 300, to: 344 };

export const ENDINGS: Ending[] = [
  { id: 'her-water', ...HER_WATER, card: { from: 228.5, to: 234.5, title: 'Seed Vault', byline: 'A Toneflix Story' } },
  { id: 'rain', ...RAIN, card: { from: 336.5, to: 342.5, title: 'Seed Vault', byline: 'A Toneflix Story' } },
];

type V3 = [number, number, number];
/** The seed's hole, in the vault's shade on the west side of its rise. */
export const PLOT: [number, number] = [-6.2, 29.5];

const sfx = (at: number, id: string): Cue => ({ at, type: 'sfx', id });

export const CUES: Cue[] = [
  // the robot rolls beside her; the storm comes and goes
  sfx(0.2, 'roll'), sfx(30.5, 'storm'), sfx(62, 'roll'), sfx(71.5, 'servo'), sfx(91.8, 'servo'),
  // the robot's water
  sfx(94.0, 'servo'), sfx(94.6, 'nudge'), sfx(95.8, 'servo'), sfx(96.6, 'drain'), sfx(99.0, 'servo'), sfx(102.4, 'servo'),
  // her water
  sfx(201.6, 'servo'), sfx(203.6, 'pour'), sfx(210, 'roll'),
  // the rain
  sfx(309.5, 'thunder'), sfx(311.5, 'rain'), sfx(319.5, 'sputter'), sfx(322.0, 'servo'),
  { at: 2.5, type: 'voice', id: 'r1' },
  { at: 13.0, type: 'voice', id: 'r2' },
  { at: 49.5, type: 'voice', id: 'r3' },
  {
    at: CHOICE, type: 'choice', prompt: 'The can is empty.', options: [
      { label: "The robot's water", target: 'robot' },
      { label: 'Her water', target: 'canteen', to: HER_WATER.from },
      { label: 'Wait for rain', target: 'sky', to: RAIN.from },
    ],
  },
  { at: 128.5, type: 'voice', id: 'r4' },
  { at: 223.0, type: 'voice', id: 'r5' },
  { at: 330.0, type: 'voice', id: 'r6' },
];

/** One hazy morning: the sun climbs slowly, dust comes and goes; storm cloud and rain in the third ending. */
const SUN_UP = new Track<number>([{ t: 0, v: 8 }, { t: 138, v: 22 }, { t: 200, v: 18 }, { t: 236, v: 20 }, { t: 300, v: 18 }, { t: 344, v: 18 }]);
const SUN_BEARING = new Track<number>([{ t: 0, v: 80 }, { t: 344, v: 84 }]);
const DUST = new Track<number>([{ t: 0, v: 0.04 }, { t: 25, v: 0.06 }, { t: 32, v: 0.85 }, { t: 53, v: 0.9 }, { t: 61, v: 0.08 }, { t: 70, v: 0.03 }]);
const CLOUD = new Track<number>([{ t: 0, v: 0.05 }, { t: 300, v: 0.15 }, { t: 312, v: 0.9 }, { t: 327.99, v: 1 }, { t: 328, v: 0.35 }, { t: 344, v: 0.3 }]);
export const DUST_AT = (t: number) => DUST.sample(t);
export const weather = (t: number): Weather => ({ sunUp: SUN_UP.sample(t), sunBearing: SUN_BEARING.sample(t), dust: DUST.sample(t), cloud: CLOUD.sample(t) });
export const RAIN_FALL = new Track<number>([{ t: 300, v: 0 }, { t: 311, v: 0 }, { t: 314, v: 1 }, { t: 327.99, v: 1 }, { t: 328, v: 0 }]);
/** Wind for the blowing dust: out of the east. */
export const WIND: V3 = [-7, 0, 1.5];

/** What her hands do at the vault, in story seconds. */
export const HANDS = {
  /** She sets the bundle down beside her. */
  bundleDown: 71.0,
  /** She digs with her right hand, a scoop every `scoop` seconds. */
  dig: 72.0, scoop: 1.4, scoops: 4,
  /** Her left hand takes the seed from the cloth, lowers it into the hole and lets go. */
  seedReach: 77.6, seedGrab: 78.3, seedOver: 79.0, seedDrop: 79.4,
  /** Both hands push the soil back. */
  sweep: 80.2, swept: 82.0,
  /** She lifts the can off the robot's back, carries it to the hole and, standing, tips it. */
  canReach: 85.9, canLift: 86.5, canCarry: 87.0, canLower: 89.4, canOver: 90.4, canTip: 90.6, canShake: 91.4,
  /** She squats and sets the can down beside her: once in each ending. */
  canDown: [92.6, 200.6, 300.6],
  /** Her water: the canteen off her hip, poured, and back. */
  canteen: 202.0,
};

/** Scalar beats, seeked to story time every frame. */
export const S = beats({
  dug: 0, soil: 0,
  lamp: 0, headYaw: 0, headTilt: 0, pipe: 0, drain: 0, wet: 0, handOn: 0, age: 0, tree: 0, sprout: 0, spark: 0,
}, (tl, s) => {
  // in the storm the lamp comes on to light her way
  tl.fromTo(s, { lamp: 0 }, { lamp: 1, duration: 0.4 }, 30.5).fromTo(s, { lamp: 1 }, { lamp: 0, duration: 0.6 }, 61);
  // at the vault: she digs while the robot lights the hole, the seed goes in and is covered
  tl.fromTo(s, { headTilt: 0 }, { headTilt: 0.7, duration: 1.2 }, 71.5).fromTo(s, { lamp: 0 }, { lamp: 0.7, duration: 0.5 }, 72);
  tl.fromTo(s, { dug: 0 }, { dug: 1, duration: HANDS.scoop * HANDS.scoops, ease: 'none' }, HANDS.dig);
  tl.fromTo(s, { soil: 0 }, { soil: 1, duration: HANDS.swept - HANDS.sweep, ease: 'none' }, HANDS.sweep);
  tl.fromTo(s, { lamp: 0.7 }, { lamp: 0, duration: 0.6 }, 83.0);
  // the can is empty: the robot looks up at the sky
  tl.fromTo(s, { headTilt: 0.7 }, { headTilt: -0.6, duration: 1.6 }, 91.8);

  // the original: the robot rolls over the seed, drains its own water onto it and stays
  tl.fromTo(s, { headTilt: -0.6 }, { headTilt: 0.8, duration: 1.4 }, 94.0);
  // a drain pipe slides out of its front and over the hole, runs, and slides back in
  tl.fromTo(s, { pipe: 0 }, { pipe: 1, duration: 0.7, ease: 'power1.inOut' }, 95.8).fromTo(s, { pipe: 1 }, { pipe: 0, duration: 0.7, ease: 'power1.inOut' }, 105.7);
  tl.fromTo(s, { drain: 0 }, { drain: 1, duration: 0.4 }, 96.6).fromTo(s, { drain: 1 }, { drain: 0, duration: 1.2 }, 104.2);
  tl.fromTo(s, { wet: 0 }, { wet: 1, duration: 5 }, 96.8);
  tl.fromTo(s, { handOn: 0 }, { handOn: 1, duration: 0.8 }, 97.2).fromTo(s, { handOn: 1 }, { handOn: 0, duration: 0.7 }, 101.4);
  tl.fromTo(s, { headYaw: 0 }, { headYaw: 0.8, duration: 0.8 }, 99.0).fromTo(s, { headYaw: 0.8 }, { headYaw: 0.15, duration: 1.6 }, 102.4);
  tl.fromTo(s, { lamp: 0 }, { lamp: 0.6, duration: 0.3 }, 104.5).fromTo(s, { lamp: 0.6 }, { lamp: 0, duration: 3.5, ease: 'power2.in' }, 106.0);
  tl.fromTo(s, { headTilt: 0.8 }, { headTilt: 0.35, duration: 3.5 }, 106.0);
  // years later: the mango tree, grown
  tl.fromTo(s, { age: 0 }, { age: 1, duration: 0.01 }, 126.0).fromTo(s, { tree: 0 }, { tree: 1, duration: 0.01 }, 126.0);
  tl.fromTo(s, { headTilt: 0.35 }, { headTilt: 0.2, duration: 0.01 }, 126.0);

  // each alternate ending picks up from the moment of the choice
  const atChoice = { dug: 1, soil: 1, lamp: 0, headYaw: 0, headTilt: -0.6, pipe: 0, drain: 0, wet: 0, handOn: 0, age: 0, tree: 0, sprout: 0, spark: 0 };
  tl.set(s, atChoice, 199.9).set(s, atChoice, 299.9);

  // her water: she pours her canteen over the seed
  tl.fromTo(s, { headTilt: -0.6 }, { headTilt: 0.6, duration: 1.2 }, 201.6);
  tl.fromTo(s, { wet: 0 }, { wet: 0.7, duration: 4 }, 204.0);
  tl.fromTo(s, { sprout: 0 }, { sprout: 1, duration: 0.01 }, 222);

  // the rain: the robot's lamp shorts out in the wet
  tl.fromTo(s, { wet: 0 }, { wet: 1, duration: 8 }, 313);
  tl.fromTo(s, { lamp: 0 }, { lamp: 0.6, duration: 0.4 }, 316);
  tl.fromTo(s, { spark: 0 }, { spark: 1, duration: 3.2, ease: 'none' }, 319.5);
  tl.fromTo(s, { lamp: 0.6 }, { lamp: 0, duration: 0.2 }, 322.6);
  tl.fromTo(s, { headTilt: -0.6 }, { headTilt: 0.5, duration: 2.5, ease: 'power2.in' }, 322.0);
  tl.fromTo(s, { sprout: 0 }, { sprout: 1, duration: 0.01 }, 328);
});

const fl = (x: number, z: number): V3 => [x, 0, z];
/** Facing angles about +y (0 = north, +z). */
export const FACE = { north: 0, south: Math.PI, west: -Math.PI / 2, east: Math.PI / 2 };
const [PX, PZ] = PLOT;

/** Where she crouches at the hole, facing it. */
export const KNEEL = fl(PX + 0.19, PZ - 0.15);
/** Where the robot parks beside the plot, and where it rolls to drain itself over the seed. */
const PARK = fl(PX + 1.2, PZ + 0.05), OVER = fl(PX + 0.72, PZ + 0.3);
/** Her path round the robot's south side to its back, where the can rides. */
const ROUND = fl(PX + 1.1, PZ - 0.85), BACK = fl(PX + 2.0, PZ + 0.32);

/** Her moves. The plain runs north from the dead tree to the vault; she walks it without stopping. */
export const HER = new Ways([
  { t: 0, p: fl(-0.5, -106) },
  { t: 61.99, p: fl(-0.4, -48) },
  // the vault: up to the shady side of the rise
  { t: 62, p: fl(-5.8, 21.5) },
  { t: 70, p: KNEEL, face: FACE.north },
  { t: 83.6, p: KNEEL, face: FACE.north },
  // round the robot to the can on its back, and back to the hole with it
  { t: 84.7, p: ROUND },
  { t: 85.9, p: BACK, face: FACE.west },
  { t: 87.0, p: BACK, face: FACE.west },
  { t: 88.2, p: ROUND },
  { t: 89.4, p: KNEEL, face: FACE.north },
  // the robot's water, then home alone, looking back once
  { t: 113.0, p: KNEEL, face: FACE.north },
  { t: 113.005, p: KNEEL, face: FACE.south },
  { t: 118.5, p: fl(PX - 1.4, PZ - 5.9), face: FACE.south },
  { t: 120.5, p: fl(PX - 1.4, PZ - 5.9), face: FACE.south },
  { t: 125.9, p: fl(PX - 2.6, PZ - 11.2) },
  { t: 125.91, p: fl(-60, -60) },
  { t: 138, p: fl(-60, -60) },
  // her water: the walk home together; weeks later, back by the vault
  { t: 200, p: KNEEL, face: FACE.north },
  { t: 209.99, p: KNEEL, face: FACE.north },
  { t: 210, p: fl(-3, -20) },
  { t: 221.99, p: fl(-1.5, -31) },
  { t: 222, p: fl(PX - 0.6, PZ - 0.7), face: FACE.north + 0.4 },
  { t: 236, p: fl(PX - 0.6, PZ - 0.7), face: FACE.north + 0.4 },
  // the rain: she waits against the vault wall, steps out into the rain, then stays by the robot
  { t: 300, p: KNEEL, face: FACE.north },
  { t: 303.2, p: KNEEL, face: FACE.north },
  { t: 304.5, p: fl(PX - 0.4, PZ + 0.85) },
  { t: 305.9, p: fl(PX + 1.4, PZ + 0.9), face: FACE.west },
  { t: 314.1, p: fl(PX + 1.4, PZ + 0.9), face: FACE.west },
  { t: 315.3, p: fl(PX + 0.25, PZ + 1.0), face: FACE.west },
  { t: 323.5, p: fl(PX + 0.25, PZ + 1.0), face: FACE.west },
  { t: 324.6, p: fl(PX + 1.3, PZ + 0.95), face: FACE.west },
  { t: 344, p: fl(PX + 1.3, PZ + 0.95), face: FACE.west },
]);

export const HER_CLIPS = new ClipTrack([
  { clip: 'Walk_Loop', at: 0 },
  { clip: 'Idle_Loop', at: 69.7, fade: 0.4 },
  { clip: 'Walk_Loop', at: 83.6, fade: 0.4 },
  { clip: 'Idle_Loop', at: 85.9, fade: 0.4 },
  { clip: 'Walk_Loop', at: 87.0, fade: 0.4 },
  { clip: 'Idle_Loop', at: 89.4, fade: 0.4 },
  { clip: 'Crouch_In', at: 92.2, fade: 0.3 },
  { clip: 'Crouch_Out', at: 93.6, fade: 0.3 },
  { clip: 'Idle_Loop', at: 95.2, fade: 0.5 },
  { clip: 'Sad_Loop', at: 101.5, fade: 0.8 },
  { clip: 'Walk_Loop', at: 113.005, fade: 0 },
  { clip: 'Look_Around', at: 118.5, fade: 0.4 },
  { clip: 'Walk_Loop', at: 120.5, fade: 0.5 },
  { clip: 'Idle_Loop', at: 125.91, fade: 0 },
  { clip: 'Idle_Loop', at: 200, fade: 0 },
  { clip: 'Crouch_In', at: 200.2, fade: 0.3 },
  { clip: 'Crouch_Idle_Loop', at: 201.5, fade: 0.5 },
  { clip: 'Crouch_Out', at: 208.9, fade: 0.3 },
  { clip: 'Walk_Loop', at: 210, fade: 0 },
  { clip: 'Crouch_Idle_Loop', at: 222, fade: 0 },
  { clip: 'Idle_Loop', at: 300, fade: 0 },
  { clip: 'Crouch_In', at: 300.2, fade: 0.3 },
  { clip: 'Crouch_Out', at: 301.6, fade: 0.3 },
  { clip: 'Walk_Loop', at: 303.2, fade: 0.4 },
  { clip: 'Crouch_In', at: 305.9, fade: 0.4 },
  { clip: 'Crouch_Idle_Loop', at: 307.2, fade: 0.5 },
  { clip: 'Crouch_Out', at: 312.5, fade: 0.3 },
  { clip: 'Walk_Loop', at: 314.1, fade: 0.4 },
  { clip: 'Cheer', at: 315.3, fade: 0.5 },
  { clip: 'Idle_Loop', at: 320.5, fade: 0.8 },
  { clip: 'Walk_Loop', at: 323.5, fade: 0.4 },
  { clip: 'Crouch_In', at: 324.6, fade: 0.4 },
  { clip: 'Crouch_Idle_Loop', at: 325.9, fade: 0.5 },
]);
/** Metres the walk clip carries her per second of its own time (scaled to her size). */
export const STRIDE: Record<string, number> = { Walk_Loop: 1.089 };

/** The robot: rolls on her east side, the windward side in the storm. */
export const ROBOT = new Ways([
  { t: 0, p: fl(0.9, -105.3) },
  { t: 61.99, p: fl(0.9, -47.3) },
  { t: 62, p: fl(-4.5, 20.8) },
  { t: 70.5, p: PARK, face: FACE.west },
  // it rolls up over the seed to drain itself
  { t: 94.6, p: PARK, face: FACE.west },
  { t: 96.0, p: OVER, face: FACE.west },
  { t: 125.9, p: OVER, face: FACE.west },
  // later: back beside the young tree
  { t: 125.91, p: fl(PX + 1.05, PZ + 0.2), face: FACE.west + 0.2 },
  { t: 138, p: fl(PX + 1.05, PZ + 0.2), face: FACE.west + 0.2 },
  { t: 200, p: PARK, face: FACE.west },
  { t: 209.99, p: PARK, face: FACE.west },
  { t: 210, p: fl(-1.9, -19.6) },
  { t: 221.99, p: fl(-0.4, -30.5) },
  { t: 222, p: PARK, face: FACE.west },
  { t: 236, p: PARK, face: FACE.west },
  { t: 300, p: PARK, face: FACE.west },
  { t: 344, p: PARK, face: FACE.west },
]);

/** The camera, shot by shot. */
export const CAMERA: CameraKey[] = [
  // dawn over the plain: high and wide, coming down towards the two of them
  { t: 0, pos: [-14, 9, -122], look: [0, 1, -102], fov: 40 },
  { t: 12, pos: [-5, 2.4, -98.5], look: [0, 1.0, -93], fov: 36 },
  // the seed in the bundle in her hands, the camera walking backwards ahead of her
  { t: 12.01, pos: [-1.05, 1.25, -91.7], look: [-0.45, 0.92, -94.2], fov: 34, cut: true, rides: true },
  { t: 21.5, pos: [-1.05, 1.25, -82.8], look: [-0.45, 0.92, -85.3], fov: 32 },
  // past the dead tree
  { t: 21.51, pos: [-5.5, 1.3, -92], look: [0.1, 1.2, -83.7], fov: 42, cut: true },
  { t: 28, pos: [-5.3, 1.3, -89], look: [0.6, 1.3, -80], fov: 40 },
  // the storm rolls in over the wrecks
  { t: 28.01, pos: [-2.5, 1.0, -70], look: [0, 1.0, -78], fov: 46, cut: true },
  { t: 37, pos: [-2.3, 1.05, -64.5], look: [0, 0.95, -70.5], fov: 46 },
  // close by her, sheltering in the robot's lee
  { t: 37.01, pos: [-1.6, 1.25, -68.9], look: [0.2, 1.0, -71.3], fov: 50, cut: true, rides: true },
  { t: 47, pos: [-1.6, 1.25, -59.6], look: [0.2, 1.0, -62.0], fov: 50 },
  { t: 47.01, pos: [-8.5, 1.4, -55], look: [-0.5, 1.0, -61], fov: 44, cut: true },
  { t: 56, pos: [-8, 1.4, -51], look: [-0.5, 1.0, -56], fov: 44 },
  { t: 56.01, pos: [-3, 1.2, -45.5], look: [0, 1.0, -52], fov: 44, cut: true },
  { t: 62, pos: [-3, 1.3, -44], look: [0, 1.0, -49], fov: 44 },
  // the vault on its rise, out of the clearing dust
  { t: 62.01, pos: [-9, 1.5, 12], look: [1, 3, 32], fov: 46, cut: true },
  { t: 70, pos: [-10, 1.6, 18], look: [PX, 0.6, PZ], fov: 40 },
  // digging, a three-quarter view from her right, the heap growing on the near side
  { t: 70.01, pos: [PX - 0.75, 1.05, PZ + 1.3], look: [PX + 0.1, 0.45, PZ - 0.2], fov: 40, cut: true },
  { t: 77.6, pos: [PX - 0.72, 1.02, PZ + 1.24], look: [PX + 0.1, 0.43, PZ - 0.2], fov: 37 },
  // the seed from the cloth to the hole
  { t: 77.61, pos: [PX - 0.7, 0.85, PZ + 0.8], look: [PX + 0.0, 0.3, PZ - 0.25], fov: 40, cut: true },
  { t: 79.45, pos: [PX - 0.67, 0.83, PZ + 0.76], look: [PX + 0.0, 0.3, PZ - 0.25], fov: 38 },
  // the seed lying in the hole
  { t: 79.46, pos: [PX + 0.15, 0.75, PZ + 0.75], look: [PX, 0.15, PZ - 0.02], fov: 34, cut: true },
  { t: 80.5, pos: [PX + 0.14, 0.72, PZ + 0.7], look: [PX, 0.15, PZ - 0.02], fov: 32 },
  // the soil pushed back over it
  { t: 80.51, pos: [PX - 1.5, 1.2, PZ + 0.6], look: [PX, 0.3, PZ - 0.2], fov: 40, cut: true },
  { t: 82.0, pos: [PX - 1.45, 1.18, PZ + 0.55], look: [PX, 0.32, PZ - 0.2], fov: 38 },
  // she fetches the can from the robot's back
  { t: 82.01, pos: [PX - 2.4, 1.35, PZ - 3.2], look: [PX + 0.9, 0.6, PZ - 0.1], fov: 42, cut: true },
  { t: 90.4, pos: [PX - 2.2, 1.3, PZ - 3.0], look: [PX + 0.6, 0.55, PZ - 0.2], fov: 40 },
  // the can tipped over the hole: empty. The robot looks up
  { t: 90.41, pos: [PX - 1.0, 1.45, PZ + 2.1], look: [PX - 0.2, 0.85, PZ - 0.1], fov: 40, cut: true },
  { t: 92, pos: [PX - 0.95, 1.42, PZ + 2.0], look: [PX - 0.2, 0.85, PZ - 0.1], fov: 37 },
  // the robot's water
  { t: 92.01, pos: [PX - 1.9, 1.15, PZ + 3.0], look: [PX + 0.2, 0.55, PZ - 0.3], fov: 40, cut: true },
  { t: 97.3, pos: [PX - 1.84, 1.14, PZ + 2.92], look: [PX + 0.2, 0.55, PZ - 0.3], fov: 39 },
  // its water running out of the pipe onto the seed
  { t: 97.31, pos: [PX - 1.0, 0.72, PZ + 0.8], look: [PX + 0.2, 0.36, PZ - 0.05], fov: 38, cut: true },
  { t: 99.6, pos: [PX - 0.94, 0.7, PZ + 0.74], look: [PX + 0.2, 0.35, PZ - 0.05], fov: 36 },
  { t: 99.61, pos: [PX - 1.8, 1.12, PZ + 2.85], look: [PX + 0.2, 0.55, PZ - 0.3], fov: 38, cut: true },
  { t: 104, pos: [PX - 1.7, 1.1, PZ + 2.7], look: [PX + 0.2, 0.55, PZ - 0.3], fov: 36 },
  { t: 104.01, pos: [PX + 2.4, 1.05, PZ - 3.9], look: [PX + 0.6, 0.75, PZ + 0.1], fov: 36, cut: true },
  { t: 113, pos: [PX + 2.3, 1.0, PZ - 3.7], look: [PX + 0.6, 0.75, PZ + 0.1], fov: 32 },
  // she walks away; the robot stays
  { t: 113.01, pos: [PX + 1.8, 1.4, PZ + 4.2], look: [PX - 1, 0.8, PZ - 4], fov: 38, cut: true },
  { t: 126, pos: [PX + 1.7, 1.5, PZ + 4.0], look: [PX - 2.5, 0.8, PZ - 10], fov: 30 },
  // later: the young tree, the robot still beside it
  { t: 126.01, pos: [PX - 6.4, 1.3, PZ - 6.8], look: [PX + 0.4, 2.3, PZ], fov: 46, cut: true },
  { t: 138, pos: [PX - 5.8, 1.25, PZ - 6.2], look: [PX + 0.4, 2.35, PZ], fov: 46 },

  // her water
  { t: 200, pos: [PX - 0.95, 1.3, PZ + 1.9], look: [PX - 0.2, 0.7, PZ - 0.1], fov: 40, cut: true },
  { t: 210, pos: [PX - 0.9, 1.27, PZ + 1.8], look: [PX - 0.2, 0.7, PZ - 0.1], fov: 37 },
  // the walk home together
  { t: 210.01, pos: [-4.5, 1.1, -34], look: [-2.4, 0.9, -22], fov: 34, cut: true },
  { t: 222, pos: [-4, 1.0, -35], look: [-1.6, 0.9, -30], fov: 40 },
  // weeks later: the sprout
  { t: 222.01, pos: [PX + 0.35, 1.0, PZ + 2.1], look: [PX - 0.3, 0.38, PZ - 0.4], fov: 40, cut: true },
  { t: 236, pos: [PX + 0.3, 0.95, PZ + 1.9], look: [PX - 0.3, 0.38, PZ - 0.4], fov: 36 },

  // the rain
  { t: 300, pos: [PX - 4, 1.4, PZ - 3], look: [PX + 1, 1.2, PZ + 1], fov: 40, cut: true },
  { t: 312, pos: [PX - 4.5, 1.6, PZ - 3.5], look: [PX + 1, 2.4, PZ + 1], fov: 44 },
  { t: 312.01, pos: [PX - 1.6, 1.1, PZ + 3.0], look: [PX + 0.7, 1.0, PZ + 0.9], fov: 40, cut: true },
  { t: 319, pos: [PX - 1.5, 1.05, PZ + 2.8], look: [PX + 0.5, 1.0, PZ + 0.9], fov: 38 },
  { t: 319.01, pos: [PX - 0.9, 0.85, PZ - 1.3], look: [PX + 0.6, 0.85, PZ + 0.1], fov: 36, cut: true },
  { t: 328, pos: [PX - 0.8, 0.8, PZ - 1.2], look: [PX + 0.6, 0.75, PZ + 0.1], fov: 32 },
  { t: 328.01, pos: [PX - 0.3, 0.9, PZ - 1.15], look: [PX + 0.1, 0.12, PZ + 0.1], fov: 40, cut: true },
  { t: 344, pos: [PX - 0.28, 0.85, PZ - 1.1], look: [PX + 0.1, 0.12, PZ + 0.1], fov: 34 },
];
