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
  // the robot rolls, turns its head, fills her can; the storm comes and goes
  sfx(0.2, 'roll'), sfx(26.0, 'nudge'), sfx(27.5, 'servo'), sfx(30.8, 'fill'), sfx(34.5, 'servo'), sfx(37, 'roll'),
  sfx(38.5, 'storm'), sfx(62, 'roll'), sfx(71.5, 'servo'), sfx(88.6, 'servo'),
  // the robot's water
  sfx(93.0, 'servo'), sfx(93.4, 'nudge'), sfx(95.0, 'drain'), sfx(99.0, 'servo'), sfx(102.4, 'servo'),
  // her water
  sfx(200.5, 'servo'), sfx(201.8, 'pour'), sfx(210, 'roll'),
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

/** Weather over the story: dawn, the dust storm, then the morning; storm cloud and rain in the third ending. */
const SUN_UP = new Track<number>([{ t: 0, v: 4 }, { t: 92, v: 16 }, { t: 126, v: 18 }, { t: 126.01, v: 38 }, { t: 138, v: 39 },
  { t: 200, v: 16 }, { t: 209.99, v: 17 }, { t: 210, v: 7 }, { t: 222, v: 5 }, { t: 222.01, v: 30 }, { t: 236, v: 31 },
  { t: 300, v: 16 }, { t: 327.99, v: 14 }, { t: 328, v: 6 }, { t: 344, v: 8 }]);
const SUN_BEARING = new Track<number>([{ t: 0, v: 80 }, { t: 209.99, v: 84 }, { t: 210, v: 280 }, { t: 222, v: 282 }, { t: 222.01, v: 95 }, { t: 236, v: 96 }, { t: 300, v: 84 }, { t: 327.99, v: 86 }, { t: 328, v: 78 }]);
const DUST = new Track<number>([{ t: 0, v: 0.04 }, { t: 33, v: 0.06 }, { t: 40, v: 0.85 }, { t: 53, v: 0.9 }, { t: 61, v: 0.08 }, { t: 70, v: 0.03 }]);
const CLOUD = new Track<number>([{ t: 0, v: 0.05 }, { t: 300, v: 0.15 }, { t: 312, v: 0.9 }, { t: 327.99, v: 1 }, { t: 328, v: 0.35 }, { t: 344, v: 0.3 }]);
export const DUST_AT = (t: number) => DUST.sample(t);
export const weather = (t: number): Weather => ({ sunUp: SUN_UP.sample(t), sunBearing: SUN_BEARING.sample(t), dust: DUST.sample(t), cloud: CLOUD.sample(t) });
export const RAIN_FALL = new Track<number>([{ t: 300, v: 0 }, { t: 311, v: 0 }, { t: 314, v: 1 }, { t: 327.99, v: 1 }, { t: 328, v: 0 }]);
/** Wind for the blowing dust: out of the east. */
export const WIND: V3 = [-7, 0, 1.5];

/** Scalar beats, seeked to story time every frame. */
export const S = beats({
  bundle: 0, canHand: 0, canTilt: 0, canFill: 1, refill: 0, seedIn: 0, dug: 0, soil: 0,
  lamp: 0, headYaw: 0, headTilt: 0, drain: 0, wet: 0, handOn: 0, age: 0, tree: 0, sprout: 0, canteenPour: 0, spark: 0,
}, (tl, s) => {
  // the bundle opens in her hands under the dead tree
  tl.fromTo(s, { bundle: 0 }, { bundle: 1, duration: 1.6, ease: 'sine.inOut' }, 14.5).fromTo(s, { bundle: 1 }, { bundle: 0, duration: 1.2 }, 20.5);
  // the robot's head turns to her as it runs hot; she takes the can from its back and fills it
  tl.fromTo(s, { headYaw: 0 }, { headYaw: -0.9, duration: 1.0 }, 27.5).fromTo(s, { headYaw: -0.9 }, { headYaw: 0, duration: 1.2 }, 34.5);
  tl.fromTo(s, { canHand: 0 }, { canHand: 1, duration: 0.8, ease: 'sine.inOut' }, 29.4).fromTo(s, { canHand: 1 }, { canHand: 0, duration: 0.8 }, 34.0);
  tl.fromTo(s, { canTilt: 0 }, { canTilt: 1, duration: 0.8 }, 30.6).fromTo(s, { canTilt: 1 }, { canTilt: 0.2, duration: 0.6 }, 32.4);
  tl.fromTo(s, { canFill: 1 }, { canFill: 0.15, duration: 1.8, ease: 'none' }, 30.8);
  tl.fromTo(s, { refill: 0 }, { refill: 1, duration: 1.8, ease: 'none' }, 30.8);
  // in the storm the lamp comes on to light her way
  tl.fromTo(s, { lamp: 0 }, { lamp: 1, duration: 0.4 }, 38.5).fromTo(s, { lamp: 1 }, { lamp: 0, duration: 0.6 }, 61);
  // at the vault: she digs, the robot lights the hole, the seed goes in and is covered
  tl.fromTo(s, { headTilt: 0 }, { headTilt: 0.7, duration: 1.2 }, 71.5).fromTo(s, { lamp: 0 }, { lamp: 0.7, duration: 0.5 }, 72);
  tl.fromTo(s, { dug: 0 }, { dug: 1, duration: 7, ease: 'none' }, 72.5);
  tl.fromTo(s, { seedIn: 0 }, { seedIn: 1, duration: 1.2 }, 80.2);
  tl.fromTo(s, { soil: 0 }, { soil: 1, duration: 2.5 }, 81.8);
  // the can, tipped over the hole: empty. The robot looks up at the sky
  tl.fromTo(s, { canHand: 0 }, { canHand: 1, duration: 0.8 }, 85.6).fromTo(s, { canTilt: 0 }, { canTilt: 1.3, duration: 1.0 }, 86.6);
  tl.fromTo(s, { lamp: 0.7 }, { lamp: 0, duration: 0.6 }, 86.0);
  tl.fromTo(s, { headTilt: 0.7 }, { headTilt: -0.6, duration: 1.6 }, 88.6);

  // the original: the robot drains its own water onto the seed and stays
  tl.fromTo(s, { canTilt: 1.3 }, { canTilt: 0, duration: 0.8 }, 92.4).fromTo(s, { canHand: 1 }, { canHand: 0, duration: 0.8 }, 92.8);
  tl.fromTo(s, { headTilt: -0.6 }, { headTilt: 0.8, duration: 1.4 }, 93.0);
  tl.fromTo(s, { drain: 0 }, { drain: 1, duration: 0.6 }, 95.0).fromTo(s, { drain: 1 }, { drain: 0, duration: 1.5 }, 104.0);
  tl.fromTo(s, { wet: 0 }, { wet: 1, duration: 5 }, 95.5);
  tl.fromTo(s, { handOn: 0 }, { handOn: 1, duration: 0.8 }, 97.2).fromTo(s, { handOn: 1 }, { handOn: 0, duration: 0.7 }, 101.4);
  tl.fromTo(s, { headYaw: 0 }, { headYaw: 0.8, duration: 0.8 }, 99.0).fromTo(s, { headYaw: 0.8 }, { headYaw: 0.15, duration: 1.6 }, 102.4);
  tl.fromTo(s, { lamp: 0 }, { lamp: 0.6, duration: 0.3 }, 104.5).fromTo(s, { lamp: 0.6 }, { lamp: 0, duration: 3.5, ease: 'power2.in' }, 106.0);
  tl.fromTo(s, { headTilt: 0.8 }, { headTilt: 0.35, duration: 3.5 }, 106.0);
  // years later
  tl.fromTo(s, { age: 0 }, { age: 1, duration: 0.01 }, 126.0).fromTo(s, { tree: 0 }, { tree: 1, duration: 0.01 }, 126.0);
  tl.fromTo(s, { headTilt: 0.35 }, { headTilt: -0.55, duration: 0.01 }, 126.0);

  // each alternate ending picks up from the moment of the choice
  const atChoice = { bundle: 0, canHand: 0, canTilt: 0, canFill: 0.15, refill: 1, seedIn: 1, dug: 1, soil: 1, lamp: 0, headYaw: 0, headTilt: -0.6,
    drain: 0, wet: 0, handOn: 0, age: 0, tree: 0, sprout: 0, canteenPour: 0, spark: 0 };
  tl.set(s, atChoice, 199.9).set(s, atChoice, 299.9);

  // her water: she pours her canteen over the seed
  tl.fromTo(s, { headTilt: -0.6 }, { headTilt: 0.6, duration: 1.2 }, 200.5);
  tl.fromTo(s, { canteenPour: 0 }, { canteenPour: 1, duration: 1.2 }, 201.5).fromTo(s, { canteenPour: 1 }, { canteenPour: 0, duration: 1 }, 206.5);
  tl.fromTo(s, { wet: 0 }, { wet: 0.7, duration: 4 }, 202.5);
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

/** Her moves. The plain runs north from the dead tree to the vault. */
export const HER = new Ways([
  { t: 0, p: fl(-0.5, -96) },
  { t: 12, p: fl(-0.5, -85.6) },
  { t: 22, p: fl(-0.5, -85.6), face: FACE.north },
  { t: 27.5, p: fl(-0.4, -80.6) },
  { t: 29.0, p: fl(0.0, -80.7), face: FACE.east },
  { t: 34.6, p: fl(0.0, -80.7), face: FACE.east },
  // into the storm, past the wrecks
  { t: 36, p: fl(-0.4, -79.6) },
  { t: 61.9, p: fl(-0.4, -58) },
  // the vault: up to the shady side of the rise
  { t: 62, p: fl(-5.5, 16) },
  { t: 70, p: fl(PX, PZ - 0.75), face: FACE.north },
  // home alone, looking back
  { t: 113, p: fl(PX, PZ - 0.75), face: FACE.north },
  { t: 125.9, p: fl(PX - 3, PZ - 13) },
  { t: 126, p: fl(-60, -60) },
  { t: 138, p: fl(-60, -60) },
  // her water: the walk home together into the evening; weeks later, back by the vault
  { t: 200, p: fl(PX, PZ - 0.4), face: FACE.north },
  { t: 209.9, p: fl(PX, PZ - 0.4), face: FACE.north },
  { t: 210, p: fl(-3, -20) },
  { t: 221.9, p: fl(-1.5, -31) },
  { t: 222, p: fl(PX - 0.6, PZ - 0.7), face: FACE.north + 0.4 },
  { t: 236, p: fl(PX - 0.6, PZ - 0.7), face: FACE.north + 0.4 },
  // the rain: she waits against the vault wall, stands up in the rain, then stays by the robot
  { t: 300, p: fl(PX, PZ - 0.75), face: FACE.north },
  { t: 303, p: fl(PX + 1.4, PZ + 0.8), face: FACE.west },
  { t: 312.5, p: fl(PX + 1.4, PZ + 0.8), face: FACE.west },
  { t: 314.5, p: fl(PX + 0.2, PZ - 0.6) },
  { t: 323.5, p: fl(PX + 0.2, PZ - 0.6), face: FACE.west },
  { t: 325, p: fl(PX + 1.15, PZ + 0.95), face: FACE.west },
  { t: 344, p: fl(PX + 1.15, PZ + 0.95), face: FACE.west },
]);

export const HER_CLIPS = new ClipTrack([
  { clip: 'Walk_Loop', at: 0 },
  { clip: 'Hold_Loop', at: 12, fade: 0.6 },
  { clip: 'Walk_Loop', at: 22, fade: 0.5 },
  { clip: 'Idle_Loop', at: 29.0, fade: 0.5 },
  { clip: 'Walk_Loop', at: 34.6, fade: 0.5 },
  { clip: 'Cough', at: 41.5, fade: 0.4 },
  { clip: 'Walk_Loop', at: 44.5, fade: 0.6 },
  { clip: 'Walk_Loop', at: 62, fade: 0 },
  { clip: 'Crouch_In', at: 70, fade: 0.3 },
  { clip: 'Crouch_Gesture', at: 71.3, fade: 0.4 },
  { clip: 'Crouch_Idle_Loop', at: 84.5, fade: 0.6 },
  { clip: 'Crouch_Out', at: 92.6, fade: 0.3 },
  { clip: 'Idle_Loop', at: 94.2, fade: 0.5 },
  { clip: 'Sad_Loop', at: 101.5, fade: 0.8 },
  { clip: 'Walk_Loop', at: 113, fade: 0.5 },
  { clip: 'Look_Around', at: 118.5, fade: 0.4 },
  { clip: 'Walk_Loop', at: 120.5, fade: 0.5 },
  { clip: 'Idle_Loop', at: 126, fade: 0 },
  { clip: 'Crouch_Idle_Loop', at: 200, fade: 0 },
  { clip: 'Crouch_Out', at: 207.5, fade: 0.3 },
  { clip: 'Walk_Loop', at: 210, fade: 0 },
  { clip: 'Crouch_Idle_Loop', at: 222, fade: 0 },
  { clip: 'Crouch_Idle_Loop', at: 300, fade: 0 },
  { clip: 'Crouch_Out', at: 300.5, fade: 0.3 },
  { clip: 'Walk_Loop', at: 301.6, fade: 0.4 },
  { clip: 'Crouch_In', at: 303, fade: 0.4 },
  { clip: 'Crouch_Idle_Loop', at: 304.4, fade: 0.5 },
  { clip: 'Crouch_Out', at: 312.5, fade: 0.3 },
  { clip: 'Walk_Loop', at: 313.4, fade: 0.4 },
  { clip: 'Cheer', at: 314.5, fade: 0.5 },
  { clip: 'Idle_Loop', at: 320.5, fade: 0.8 },
  { clip: 'Walk_Loop', at: 323.5, fade: 0.4 },
  { clip: 'Crouch_In', at: 325, fade: 0.4 },
  { clip: 'Crouch_Idle_Loop', at: 326.4, fade: 0.5 },
]);
/** Metres the walk clip carries her per second of its own time (scaled to her size). */
export const STRIDE: Record<string, number> = { Walk_Loop: 1.2 };

/** The robot: rolls on her east side, the windward side in the storm. */
export const ROBOT = new Ways([
  { t: 0, p: fl(0.9, -95.4) },
  { t: 12, p: fl(0.9, -85.0) },
  { t: 22, p: fl(0.9, -85.0), face: FACE.north - 0.15 },
  { t: 26.0, p: fl(0.9, -80.9) },
  { t: 28.2, p: fl(0.95, -79.8), face: FACE.north },
  { t: 35.4, p: fl(0.95, -79.8), face: FACE.north },
  { t: 37, p: fl(0.7, -78.5) },
  { t: 61.9, p: fl(0.5, -57.0) },
  { t: 62, p: fl(-4.3, 16.4) },
  { t: 70.5, p: fl(PX + 1.25, PZ + 0.1), face: FACE.west },
  // it rolls up over the seed to drain itself
  { t: 93.4, p: fl(PX + 1.25, PZ + 0.1), face: FACE.west },
  { t: 95, p: fl(PX + 0.75, PZ + 0.05), face: FACE.west },
  { t: 138, p: fl(PX + 0.75, PZ + 0.05), face: FACE.west },
  { t: 200, p: fl(PX + 1.25, PZ + 0.1), face: FACE.west },
  { t: 209.9, p: fl(PX + 1.25, PZ + 0.1), face: FACE.west },
  { t: 210, p: fl(-1.9, -19.6) },
  { t: 221.9, p: fl(-0.4, -30.5) },
  { t: 222, p: fl(PX + 1.25, PZ + 0.1), face: FACE.west },
  { t: 236, p: fl(PX + 1.25, PZ + 0.1), face: FACE.west },
  { t: 300, p: fl(PX + 1.25, PZ + 0.1), face: FACE.west },
  { t: 344, p: fl(PX + 1.25, PZ + 0.1), face: FACE.west },
]);

/** The camera, shot by shot. */
export const CAMERA: CameraKey[] = [
  // dawn over the plain: high and wide, coming down towards the two of them
  { t: 0, pos: [-14, 9, -112], look: [0, 1, -92], fov: 40 },
  { t: 12, pos: [-6, 2.6, -99], look: [0, 1.0, -86], fov: 36 },
  // the bundle in her hands
  { t: 12.01, pos: [-1.2, 1.25, -84.4], look: [-0.45, 0.95, -85.4], fov: 34, cut: true },
  { t: 22, pos: [-1.0, 1.2, -84.6], look: [-0.45, 0.92, -85.4], fov: 30 },
  // past the dead tree; the robot runs hot and she fills it from the can
  { t: 22.01, pos: [3.5, 1.1, -76], look: [0, 0.9, -82], fov: 42, cut: true },
  { t: 29, pos: [2.8, 1.2, -77.5], look: [0.4, 0.9, -80.3], fov: 40 },
  { t: 35.5, pos: [2.6, 1.3, -77.8], look: [0.3, 0.9, -80.0], fov: 38 },
  // the storm rolls in over the wrecks
  { t: 35.51, pos: [-2.5, 1.0, -70], look: [0, 1.0, -78], fov: 46, cut: true },
  { t: 47, pos: [-2.2, 1.1, -64.5], look: [0, 0.9, -71], fov: 46 },
  // close by her, sheltering in the robot's lee
  { t: 47.01, pos: [-1.6, 1.25, -67.8], look: [0.2, 1.0, -70.2], fov: 50, cut: true },
  { t: 56, pos: [-1.6, 1.25, -60.2], look: [0.2, 1.0, -62.6], fov: 50, rides: true },
  { t: 56.01, pos: [-3, 1.2, -55], look: [0, 1.0, -61], fov: 44, cut: true },
  { t: 62, pos: [-3, 1.3, -54], look: [0, 1.0, -59], fov: 44 },
  // the vault on its rise, out of the clearing dust
  { t: 62.01, pos: [-9, 1.5, 6], look: [1, 3, 30], fov: 46, cut: true },
  { t: 70, pos: [-11, 1.7, 14], look: [PX, 0.6, PZ], fov: 40 },
  // digging, from the vault side so we see her face
  { t: 70.01, pos: [PX + 0.4, 1.05, PZ + 2.1], look: [PX - 0.1, 0.45, PZ - 0.6], fov: 40, cut: true },
  { t: 80, pos: [PX + 0.3, 0.95, PZ + 1.8], look: [PX - 0.1, 0.4, PZ - 0.6], fov: 36 },
  { t: 80.01, pos: [PX + 0.35, 0.8, PZ + 0.95], look: [PX - 0.1, 0.2, PZ - 0.35], fov: 40, cut: true },
  { t: 85.5, pos: [PX + 0.3, 0.75, PZ + 0.85], look: [PX - 0.1, 0.18, PZ - 0.35], fov: 36 },
  // the empty can; the robot looks up
  { t: 85.51, pos: [PX + 1.6, 1.35, PZ + 3.6], look: [PX + 0.4, 0.5, PZ - 0.4], fov: 40, cut: true },
  { t: 92, pos: [PX + 1.5, 1.3, PZ + 3.4], look: [PX + 0.4, 0.5, PZ - 0.4], fov: 36 },
  // the robot's water
  { t: 92.01, pos: [PX - 1.9, 1.15, PZ + 3.0], look: [PX + 0.2, 0.55, PZ - 0.3], fov: 40, cut: true },
  { t: 104, pos: [PX - 1.7, 1.1, PZ + 2.7], look: [PX + 0.2, 0.55, PZ - 0.3], fov: 36 },
  { t: 104.01, pos: [PX + 2.4, 1.05, PZ - 3.9], look: [PX + 0.9, 0.75, PZ + 0.1], fov: 36, cut: true },
  { t: 113, pos: [PX + 2.3, 1.0, PZ - 3.7], look: [PX + 0.9, 0.75, PZ + 0.1], fov: 32 },
  // she walks away; the robot stays
  { t: 113.01, pos: [PX + 1.8, 1.4, PZ + 4.2], look: [PX - 1, 0.8, PZ - 4], fov: 38, cut: true },
  { t: 126, pos: [PX + 1.7, 1.5, PZ + 4.0], look: [PX - 2.5, 0.8, PZ - 10], fov: 30 },
  // years later: the tree
  { t: 126.01, pos: [PX - 7, 1.4, PZ - 6], look: [PX, 1.8, PZ], fov: 40, cut: true },
  { t: 138, pos: [PX - 6, 1.3, PZ - 5], look: [PX + 0.4, 2.2, PZ], fov: 36 },

  // her water
  { t: 200, pos: [PX + 0.3, 0.9, PZ + 1.6], look: [PX - 0.1, 0.35, PZ - 0.4], fov: 40, cut: true },
  { t: 210, pos: [PX + 0.25, 0.85, PZ + 1.4], look: [PX - 0.1, 0.35, PZ - 0.4], fov: 36 },
  // the walk home together into the low sun
  { t: 210.01, pos: [-4.5, 1.1, -34], look: [-2.4, 0.9, -22], fov: 34, cut: true },
  { t: 222, pos: [-4, 1.0, -35], look: [-1.6, 0.9, -30], fov: 40 },
  // weeks later: the sprout
  { t: 222.01, pos: [PX + 0.35, 1.0, PZ + 2.1], look: [PX - 0.3, 0.38, PZ - 0.4], fov: 40, cut: true },
  { t: 236, pos: [PX + 0.3, 0.95, PZ + 1.9], look: [PX - 0.3, 0.38, PZ - 0.4], fov: 36 },

  // the rain
  { t: 300, pos: [PX - 4, 1.4, PZ - 3], look: [PX + 1, 1.2, PZ + 1], fov: 40, cut: true },
  { t: 312, pos: [PX - 4.5, 1.6, PZ - 3.5], look: [PX + 1, 2.4, PZ + 1], fov: 44 },
  { t: 312.01, pos: [PX - 1.8, 1.1, PZ - 2.2], look: [PX + 0.2, 1.1, PZ - 0.6], fov: 40, cut: true },
  { t: 319, pos: [PX - 1.6, 1.0, PZ - 2.0], look: [PX + 0.4, 1.0, PZ - 0.2], fov: 38 },
  { t: 319.01, pos: [PX - 0.6, 0.85, PZ + 2.0], look: [PX + 1.2, 0.85, PZ + 0.1], fov: 36, cut: true },
  { t: 328, pos: [PX - 0.5, 0.8, PZ + 1.8], look: [PX + 1.2, 0.7, PZ + 0.3], fov: 32 },
  { t: 328.01, pos: [PX - 0.9, 0.9, PZ - 0.9], look: [PX + 0.15, 0.12, PZ + 0.15], fov: 40, cut: true },
  { t: 344, pos: [PX - 0.85, 0.85, PZ - 0.85], look: [PX + 0.15, 0.12, PZ + 0.15], fov: 34 },
];
