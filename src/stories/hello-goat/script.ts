import * as THREE from 'three';
import { beats } from '../../engine/beats';
import { ClipTrack } from '../../engine/clips';
import type { CameraKey } from '../../engine/camera';
import type { Cue, Ending } from '../../engine/types';
import { Track } from '../../engine/timeline';
import { Ways, type Way } from '../../engine/ways';
import { HOLLOW, HOME, offPath, type Evening } from '../../sets/grazing-land';

// The whole film on one page, in story seconds. The original runs 0-128; the two other
// endings sit after it on the same clock and are reached only from the choice at 76.

export const DURATION = 128;
export const CHOICE = 76;
/** Where each alternate ending starts and stops on the story clock. */
export const TAKE_HOME = { from: 200, to: 238 };
export const GOAT_LEADS = { from: 300, to: 342 };

const CARD = { title: 'Hello, Goat', byline: 'A Toneflix Story' };
export const ORIGINAL_CARD = { from: 121.5, to: 127.5, ...CARD };
export const ENDINGS: Ending[] = [
  { id: 'take-it-home', ...TAKE_HOME, card: { from: 230.5, to: 236.5, ...CARD } },
  { id: 'goat-leads', ...GOAT_LEADS, card: { from: 334.5, to: 340.5, ...CARD } },
];

type V3 = [number, number, number];
const fl = (x: number, z: number): V3 => [x, 0, z];
const sfx = (at: number, id: string, gain?: number): Cue => ({ at, type: 'sfx', id, gain });

/** When the late goat bleats, when it calls out on the run, when the probe answers in goat, and the bleat that comes back down from the sky. */
export const BLEATS = [18.9, 33.7, 53.0, 90.2, 118.6, 204.3, 221.0, 306.2, 318.0, 331.0];
export const CALLS = [24.5, 28.3, 31.2, 300.7];
export const PROBE_BLEATS = [51.5, 91.0];
export const FAR_BLEAT = 329.0;
/** The rest of the herd: when each bleats, as [time, goat, voice, loudness]. They are loud beside the camera and faint from the hollow. */
export const HERD_BLEATS: [number, number, number, number][] = [
  [0.9, 0, 1, 0.8], [2.6, 2, 2, 0.7], [4.3, 1, 3, 0.8], [5.9, 3, 4, 0.7], [7.0, 0, 2, 0.6],
  [8.9, 2, 1, 0.45], [10.6, 1, 4, 0.45], [12.6, 3, 2, 0.6], [14.2, 0, 3, 0.5], [16.3, 1, 1, 0.45], [17.7, 2, 4, 0.4],
  [22.7, 0, 3, 0.5], [23.3, 3, 2, 0.45], [24.0, 1, 1, 0.45], [26.6, 2, 4, 0.4], [29.6, 0, 3, 0.35], [36.5, 1, 1, 0.25], [41.0, 3, 2, 0.2],
  [57.2, 0, 3, 0.18], [64.0, 2, 4, 0.15], [72.0, 1, 1, 0.15], [81.0, 3, 2, 0.15], [95.5, 0, 3, 0.18], [104.0, 1, 4, 0.2], [108.5, 2, 1, 0.2],
  [112.6, 1, 1, 0.6], [114.0, 3, 2, 0.5], [116.2, 0, 3, 0.6], [120.4, 2, 4, 0.6], [123.0, 1, 2, 0.5], [125.4, 0, 1, 0.4],
  [207.0, 0, 3, 0.2], [211.0, 2, 4, 0.3], [214.0, 1, 1, 0.4], [216.6, 3, 2, 0.6], [218.6, 0, 3, 0.6], [226.0, 1, 4, 0.4], [230.2, 2, 1, 0.4], [234.0, 3, 2, 0.35],
  [308.5, 0, 3, 0.2], [312.4, 2, 4, 0.2], [322.0, 1, 1, 0.15], [336.5, 3, 2, 0.2],
];

export const CUES: Cue[] = [
  sfx(0.3, 'bell'), sfx(9.0, 'bell'), sfx(18.4, 'bell'),
  // something falls behind the ridge
  sfx(19.3, 'fall'), sfx(22.0, 'thud'),
  sfx(24.6, 'bell'), sfx(28.5, 'bell'), sfx(35.0, 'bell'),
  // the probe wakes, and learns to bleat
  sfx(44.0, 'wake'), sfx(46.0, 'hum'), ...PROBE_BLEATS.map((t) => sfx(t, 'probe-bleat')), ...BLEATS.map((t) => sfx(t, 'bleat')),
  ...CALLS.map((t) => sfx(t, 'call')), ...HERD_BLEATS.map(([t, , voice, gain]) => sfx(t, `herd-${voice}`, gain)),
  sfx(60.0, 'hum'), sfx(68.5, 'map'),
  // the star, and the way home
  sfx(83.5, 'wake'), sfx(89.3, 'bell'), sfx(92.0, 'hum'), sfx(99.5, 'launch'),
  sfx(113.0, 'bell'), sfx(117.5, 'bell'),
  // take it home
  sfx(201.0, 'hum'), sfx(205.0, 'bell'), sfx(210.5, 'bell'), sfx(216.5, 'hum'),
  // let the goat lead
  sfx(300.8, 'bell'), sfx(305.0, 'bell'), sfx(310.0, 'bell'), sfx(320.0, 'wake'), sfx(324.0, 'launch'), sfx(FAR_BLEAT, 'far-bleat'),
  { at: 1.5, type: 'voice', id: 'r1' },
  { at: 8.3, type: 'voice', id: 'r2' },
  { at: 54.5, type: 'voice', id: 'r3' },
  { at: 66.5, type: 'voice', id: 'r4' },
  {
    at: CHOICE, type: 'choice', prompt: 'It wants to go home.', options: [
      { label: 'Show it the star', target: 'sky' },
      { label: 'Take it home', target: 'probe', to: TAKE_HOME.from },
      { label: 'Let the goat lead', target: 'goat', to: GOAT_LEADS.from },
    ],
  },
  { at: 114.5, type: 'voice', id: 'r5' },
  { at: 224.0, type: 'voice', id: 'r6' },
  { at: 332.8, type: 'voice', id: 'r7' },
];

/** One evening: gold light, dusk as the probe falls, night by the time it asks the way. */
const SUN_UP = new Track<number>([
  { t: 0, v: 7 }, { t: 19, v: 3.5 }, { t: 26, v: 2 }, { t: 36, v: -1.5 }, { t: 46, v: -5 }, { t: 60, v: -8.5 }, { t: 76, v: -11 }, { t: 128, v: -14 },
  { t: 200, v: -11 }, { t: 238, v: -14 }, { t: 300, v: -11 }, { t: 342, v: -14 },
]);
/** The probe's star, north-east and well up. */
export const STAR: V3 = [0.5, 0.62, 0.6];

/** Scalar beats, seeked to story time every frame. */
export const S = beats({ glow: 0, map: 0, point: 0, star: 0, flash: 0 }, (tl, s) => {
  // behind the ridge the sky lights up once
  tl.fromTo(s, { flash: 0 }, { flash: 1, duration: 0.12 }, 22.0).fromTo(s, { flash: 1 }, { flash: 0, duration: 1.6, ease: 'power2.out' }, 22.12);
  // the eye stutters on under the goat's nose
  tl.fromTo(s, { glow: 0 }, { glow: 0.6, duration: 0.1 }, 44.0).fromTo(s, { glow: 0.6 }, { glow: 0.1, duration: 0.25 }, 44.15)
    .fromTo(s, { glow: 0.1 }, { glow: 0.85, duration: 0.5 }, 44.7);
  // nothing up there it knows: it sinks, dimmed
  tl.fromTo(s, { glow: 0.85 }, { glow: 0.3, duration: 2 }, 65.0);
  // it draws its sky on the ground
  tl.fromTo(s, { glow: 0.3 }, { glow: 0.9, duration: 0.6 }, 68.5).fromTo(s, { map: 0 }, { map: 1, duration: 4, ease: 'none' }, 68.5);

  // the original: he points, it finds its star and goes
  tl.fromTo(s, { map: 1 }, { map: 0, duration: 1.5 }, 80.5);
  tl.fromTo(s, { point: 0 }, { point: 1, duration: 1.1, ease: 'power2.out' }, 79.0).fromTo(s, { point: 1 }, { point: 0, duration: 1.2, ease: 'power1.inOut' }, 87.5);
  tl.fromTo(s, { star: 0 }, { star: 0.45, duration: 1.5 }, 83.5).fromTo(s, { glow: 0.9 }, { glow: 1.3, duration: 0.6 }, 83.5);
  tl.fromTo(s, { glow: 1.3 }, { glow: 1.8, duration: 0.4 }, 99.3);
  tl.fromTo(s, { star: 0.45 }, { star: 1.6, duration: 0.5 }, 101.6).fromTo(s, { star: 1.6 }, { star: 0.7, duration: 4, ease: 'power1.out' }, 102.1);

  // each alternate ending picks up from the moment of the choice
  const atChoice = { glow: 0.9, map: 1, point: 0, star: 0, flash: 0 };
  tl.set(s, atChoice, 199.9).set(s, atChoice, 299.9);

  // take it home: it lights the path, then the pen
  tl.fromTo(s, { map: 1 }, { map: 0, duration: 1.2 }, 200.6);
  tl.fromTo(s, { glow: 0.9 }, { glow: 1.25, duration: 2 }, 216.5);

  // let the goat lead: from the top of the ridge it sees its star
  tl.fromTo(s, { map: 1 }, { map: 0, duration: 1.2 }, 300.4);
  tl.fromTo(s, { star: 0 }, { star: 0.45, duration: 1.5 }, 320.0).fromTo(s, { glow: 0.9 }, { glow: 1.3, duration: 0.6 }, 320.0);
  tl.fromTo(s, { glow: 1.3 }, { glow: 1.8, duration: 0.4 }, 323.8);
  tl.fromTo(s, { star: 0.45 }, { star: 1.6, duration: 0.5 }, 326.1).fromTo(s, { star: 1.6 }, { star: 0.7, duration: 4, ease: 'power1.out' }, 326.6);
});

export const evening = (t: number): Evening => ({ sunUp: SUN_UP.sample(t), sunBearing: 268, star: STAR_DIR, starGlow: S.at(t).star });

/** The footpath's x at z, `off` metres to the east of it. */
const px = (z: number, off = 0) => off - offPath(0, z);
/** A walk along the footpath from z0 to z1. */
const along = (t0: number, z0: number, t1: number, z1: number, off = 0): Way[] => {
  const n = Math.max(1, Math.round(Math.abs(z1 - z0) / 2.5));
  return Array.from({ length: n + 1 }, (_, i) => ({ t: t0 + ((t1 - t0) * i) / n, p: fl(px(z0 + ((z1 - z0) * i) / n, off), z0 + ((z1 - z0) * i) / n) }));
};
const heading = (from: V3, to: V3) => Math.atan2(to[0] - from[0], to[2] - from[2]);
const off = (p: V3 | [number, number], dx: number, dz: number): V3 => [p[0] + dx, 0, p[p.length - 1] + dz];

/** Where the probe came down, in the hollow behind the ridge. */
export const CRASH: V3 = fl(HOLLOW[0] + 0.5, HOLLOW[1]);
/** Where the late goat grazes, where it and the boy stand on the ridge, and where they meet the probe. */
const GRAZE = fl(px(-10, -2.4), -10);
const CREST = fl(-16.5, 6), CREST_BOY = fl(-15.7, 4.9);
const SNIFF = off(CRASH, 0.78, -0.6), NEAR = off(CRASH, 1.95, -1.52);
export const KNEEL = off(CRASH, 0.25, -1.75);
const CALL = off(GRAZE, 1.9, 1.7);
/** Where the star map is drawn, between the three of them. */
export const MAP: V3 = off(CRASH, 0.6, -0.95);
/** The top of the ridge, where the goat leads them, and the boy's place beside it. */
export const TOP: V3 = fl(-17, 7.5);
const TOP_BOY = off(TOP, -1.6, -1.2);
const [PEN_X, , PEN_Z] = HOME.pen;
const GATE = fl(PEN_X, PEN_Z - HOME.penRadius);
/** Where the boy stops at the gate, and where he watches the pen from. */
const AT_GATE = off(GATE, 1.0, -1.1), BY_PEN = off(GATE, 1.2, -1.4);

const TO_PROBE = heading(SNIFF, CRASH);

/** The boy. */
export const BOY = new Ways([
  // behind his goats, north along the path
  ...along(0, 2, 11.99, 14.6, 0.2),
  // back for the late one
  { t: 12, p: fl(px(-0.6, -0.3), -0.6), face: Math.PI },
  { t: 17.7, p: CALL, face: heading(CALL, GRAZE) },
  { t: 25.99, p: CALL, face: heading(CALL, GRAZE) },
  // after it, up the ridge
  { t: 26, p: CALL, face: heading(CALL, CREST_BOY) },
  { t: 34.3, p: CREST_BOY, face: heading(CREST_BOY, KNEEL) },
  { t: 36.5, p: CREST_BOY, face: heading(CREST_BOY, KNEEL) },
  // down into the hollow, slower the nearer he gets
  { t: 41.0, p: off(CREST_BOY, -8.1, 5.9) },
  { t: 51.0, p: KNEEL, face: heading(KNEEL, CRASH) },
  { t: 111.99, p: KNEEL, face: heading(KNEEL, CRASH) },
  // home, the goat ahead of him
  ...along(112, 71.4, 120.2, 80.0, 0.3).slice(0, -1),
  { t: 120.2, p: AT_GATE, face: 0.25 },
  { t: 128, p: AT_GATE, face: 0.25 },
  // take it home
  { t: 200, p: KNEEL, face: heading(KNEEL, CRASH) },
  { t: 203.99, p: KNEEL, face: heading(KNEEL, CRASH) },
  ...along(204, 58, 215.99, 70.6, 0.2),
  { t: 216, p: BY_PEN, face: heading(BY_PEN, HOME.pen) },
  { t: 238, p: BY_PEN, face: heading(BY_PEN, HOME.pen) },
  // let the goat lead
  { t: 300, p: KNEEL, face: heading(KNEEL, CRASH) },
  { t: 303.99, p: KNEEL, face: heading(KNEEL, CRASH) },
  { t: 304, p: fl(-27.3, 13.6) },
  { t: 315, p: TOP_BOY, face: heading(TOP_BOY, TOP) },
  { t: 342, p: TOP_BOY, face: heading(TOP_BOY, TOP) },
]);

export const BOY_CLIPS = new ClipTrack([
  { clip: 'Walk_Loop', at: 0 },
  { clip: 'Idle_Loop', at: 17.5, fade: 0.5 },
  { clip: 'Run_Loop', at: 26, fade: 0 },
  { clip: 'Idle_Loop', at: 34.2, fade: 0.4 },
  { clip: 'Run_Loop', at: 36.5, fade: 0.4 },
  { clip: 'Stroll_Loop', at: 41.0, fade: 0.6 },
  { clip: 'Idle_Loop', at: 50.8, fade: 0.4 },
  { clip: 'Crouch_In', at: 51.3, fade: 0.3 },
  { clip: 'Crouch_Idle_Loop', at: 52.6, fade: 0.5 },
  { clip: 'Crouch_Out', at: 76.4, fade: 0.3 },
  { clip: 'Idle_Loop', at: 77.6, fade: 0.5 },
  { clip: 'Wave', at: 96.5, fade: 0.4 },
  { clip: 'Idle_Loop', at: 99.2, fade: 0.5 },
  { clip: 'Walk_Loop', at: 112, fade: 0 },
  { clip: 'Idle_Loop', at: 120.0, fade: 0.5 },
  { clip: 'Crouch_Idle_Loop', at: 200, fade: 0 },
  { clip: 'Crouch_Out', at: 200.4, fade: 0.3 },
  { clip: 'Wave', at: 201.6, fade: 0.5 },
  { clip: 'Walk_Loop', at: 204, fade: 0 },
  { clip: 'Idle_Loop', at: 216, fade: 0 },
  { clip: 'Crouch_Idle_Loop', at: 300, fade: 0 },
  { clip: 'Crouch_Out', at: 301.0, fade: 0.3 },
  { clip: 'Idle_Loop', at: 302.2, fade: 0.5 },
  { clip: 'Walk_Loop', at: 304, fade: 0 },
  { clip: 'Idle_Loop', at: 314.8, fade: 0.5 },
]);
/** Metres each moving clip carries him per second of its own time. */
export const STRIDE: Record<string, number> = { Walk_Loop: 1.0515, Stroll_Loop: 0.64, Run_Loop: 2.247 };

/** Where each goat stands in the pen at night, and which way it faces. */
const PENNED: [number, number, number][] = [[-0.9, 1.3, 2.4], [1.6, 2.0, -2.2], [-1.9, -0.6, 1.0], [0.6, -1.5, -0.7], [2.3, -0.2, 3.6]];
const penned = (i: number): V3 => fl(PEN_X + PENNED[i][0], PEN_Z + PENNED[i][1]);

/** The late goat, the one with the bell. */
export const HERO = new Ways([
  { t: 0, p: GRAZE, face: -1.0 },
  { t: 9.4, p: GRAZE, face: -1.0 },
  { t: 10.8, p: off(GRAZE, -0.42, 0.28), face: -1.0 },
  { t: 15.9, p: off(GRAZE, -0.42, 0.28), face: -1.0 },
  { t: 17.2, p: off(GRAZE, -0.8, 0.55), face: -0.9 },
  { t: 24.5, p: off(GRAZE, -0.8, 0.55), face: -0.9 },
  // off to see what fell
  { t: 32.3, p: CREST, face: heading(CREST, NEAR) },
  { t: 34.6, p: CREST, face: heading(CREST, NEAR) },
  { t: 40.4, p: NEAR },
  { t: 43.4, p: SNIFF, face: TO_PROBE },
  { t: 111.99, p: SNIFF, face: TO_PROBE },
  // home at last
  ...along(112, 73.6, 118.4, 80.3, -0.5).slice(0, -1),
  { t: 118.4, p: off(GATE, 0, -0.4) },
  { t: 122.2, p: penned(0), face: PENNED[0][2] },
  { t: 128, p: penned(0), face: PENNED[0][2] },
  // take it home
  { t: 200, p: SNIFF, face: TO_PROBE },
  { t: 203.99, p: SNIFF, face: TO_PROBE },
  ...along(204, 60.5, 215.99, 73.1, 0.3),
  { t: 216, p: penned(0), face: PENNED[0][2] },
  { t: 238, p: penned(0), face: PENNED[0][2] },
  // let the goat lead: round the probe and away east, up the ridge
  { t: 300, p: SNIFF, face: TO_PROBE },
  { t: 300.6, p: SNIFF, face: TO_PROBE },
  { t: 301.6, p: off(SNIFF, -0.1, 0.9) },
  { t: 302.6, p: off(SNIFF, 0.9, 1.5) },
  { t: 303.99, p: off(SNIFF, 2.6, 1.5) },
  { t: 304, p: fl(-25.6, 16.6) },
  { t: 314, p: TOP, face: 0.4 },
  { t: 342, p: TOP, face: 0.4 },
]);

/** The other four: home ahead of the boy, grazing by the path while he is gone, penned by night. */
const AHEAD = [2.4, 3.7, 5.0, 6.4], ASIDE = [-0.6, 0.5, -0.25, 0.7];
const PASTURE: V3[] = [fl(px(21, -2.6), 21), fl(px(23.5, 2.2), 23.5), fl(px(26, -1.2), 26), fl(px(24, 4.4), 24)];
export const HERD = AHEAD.map((ahead, i) => {
  const graze = PASTURE[i], home = penned(i + 1), face = PENNED[i + 1][2], turn = (i * 1.9) % 6.28;
  return new Ways([
    ...along(0, 2 + ahead, 12, 14.6 + ahead, ASIDE[i]),
    { t: 17 + i * 0.8, p: graze, face: turn },
    { t: 60 + i * 9, p: graze, face: turn },
    { t: 61.5 + i * 9, p: off(graze, Math.sin(turn) * 0.5, Math.cos(turn) * 0.5), face: turn },
    { t: 111.99, p: off(graze, Math.sin(turn) * 0.5, Math.cos(turn) * 0.5), face: turn },
    { t: 112, p: home, face },
    { t: 128, p: home, face },
    { t: 200, p: home, face },
    { t: 238, p: home, face },
    { t: 300, p: graze, face: turn },
    { t: 342, p: graze, face: turn },
  ]);
});

/** How far the late goat's head is down: grazing, then sniffing at the thing in the hollow. */
export const HERO_GRAZE = new Track<number>([
  { t: 0, v: 1 }, { t: 18.0, v: 1 }, { t: 18.5, v: 0 }, { t: 40.4, v: 0 }, { t: 42.6, v: 0.7 }, { t: 44.0, v: 0.7 }, { t: 44.25, v: 0.05, ease: 'outCubic' },
]);

/** The probe: where it hangs, as [x, z, height over the ground]. */
const [CX, , CZ] = CRASH, [KX, , KZ] = KNEEL;
const circle = (t0: number, t1: number, cx: number, cz: number, r: number, a0: number, h: number) =>
  Array.from({ length: 17 }, (_, i) => ({ t: t0 + ((t1 - t0) * i) / 16, v: [cx + Math.sin(a0 + (i / 16) * Math.PI * 2) * r, cz + Math.cos(a0 + (i / 16) * Math.PI * 2) * r, h], ease: 'linear' }));
const LOW = [CX + 0.1, CZ - 0.6, 0.55];
export const PROBE = new Track<number[]>([
  { t: 0, v: [CX, CZ, 0.11] }, { t: 46, v: [CX, CZ, 0.11] },
  // up to the goat's face, and round it
  { t: 48, v: [CX, CZ, 0.72] }, { t: 49.2, v: [CX + 0.35, CZ + 0.05, 0.9] }, { t: 50.4, v: [CX + 0.3, CZ - 0.7, 0.8] }, { t: 51.4, v: [CX, CZ - 0.1, 0.72] },
  { t: 57.5, v: [CX, CZ - 0.1, 0.72] },
  // to the boy
  { t: 59.6, v: [CX + 0.2, CZ - 0.95, 0.78] }, { t: 60.4, v: [CX + 0.2, CZ - 0.95, 0.78] },
  // up to search the sky, and down again
  { t: 62.6, v: [CX, CZ - 0.4, 3.3] }, { t: 65.0, v: [CX, CZ - 0.4, 3.3] }, { t: 67.2, v: LOW },
  { t: 80.5, v: LOW },
  // along his arm
  { t: 83.0, v: [KX + 0.42, KZ + 0.5, 1.72] }, { t: 86.2, v: [KX + 0.42, KZ + 0.5, 1.72] },
  // nose to nose with the goat
  { t: 88.9, v: [CX + 0.34, CZ - 0.27, 0.8] }, { t: 89.3, v: [CX + 0.43, CZ - 0.33, 0.78], ease: 'inCubic' }, { t: 89.7, v: [CX + 0.3, CZ - 0.24, 0.82], ease: 'outCubic' },
  { t: 91.6, v: [CX + 0.3, CZ - 0.24, 0.82] },
  // once round the boy
  ...circle(93.0, 96.4, KX, KZ, 0.85, 0.3, 1.2),
  { t: 99.5, v: [KX + 0.35, KZ + 0.9, 1.45] }, { t: 128, v: [KX + 0.35, KZ + 0.9, 1.45] },
  // take it home: up beside him; then over the pen
  { t: 199.99, v: LOW }, { t: 200.6, v: LOW }, { t: 203.99, v: [KX + 0.6, KZ + 0.5, 1.2] },
  { t: 216, v: [PEN_X + 0.3, PEN_Z - 0.4, 1.9] }, { t: 238, v: [PEN_X + 0.3, PEN_Z - 0.4, 1.9] },
  // let the goat lead
  { t: 299.99, v: LOW }, { t: 303.99, v: LOW },
  { t: 304, v: [TOP[0], TOP[2], 1.1] }, { t: 317, v: [TOP[0] - 0.4, TOP[2] - 0.5, 1.2] }, { t: 320, v: [TOP[0] + 0.3, TOP[2] + 0.5, 2.5] }, { t: 342, v: [TOP[0] + 0.3, TOP[2] + 0.5, 2.5] },
]);
/** When the probe leaves for its star. */
export const LAUNCHES = [99.6, 324.0];
/** While it travels with someone: from, to, who, and the seconds it takes to fall in and to leave. */
export const ESCORTS: [number, number, 'boy' | 'goat', number, number][] = [[204, 216, 'boy', 0, 0], [300.6, 317, 'goat', 1.5, 2]];

/** What the probe's eye is on, from each time. */
export type Sight = 'up' | 'goat' | 'boy' | 'sky' | 'map' | 'star' | 'ahead';
export const SIGHTS: { t: number; on: Sight }[] = [
  { t: 0, on: 'up' }, { t: 44.6, on: 'goat' }, { t: 56.4, on: 'boy' }, { t: 61.0, on: 'sky' }, { t: 65.6, on: 'boy' }, { t: 68.3, on: 'map' },
  { t: 79.6, on: 'boy' }, { t: 83.2, on: 'star' }, { t: 86.4, on: 'goat' }, { t: 91.8, on: 'boy' }, { t: 99.0, on: 'star' },
  { t: 199.9, on: 'map' }, { t: 200.8, on: 'boy' }, { t: 204, on: 'ahead' }, { t: 216, on: 'star' },
  { t: 299.9, on: 'map' }, { t: 300.6, on: 'goat' }, { t: 319.6, on: 'star' },
];

export const STAR_DIR = new THREE.Vector3(...STAR).normalize();

/** The camera, shot by shot. */
export const CAMERA: CameraKey[] = [
  // the last gold light: the herd comes up the path, the boy behind
  { t: 0, pos: [6.2, 1.0, 18], look: [3.2, 0.8, 7], fov: 40 },
  { t: 7.5, pos: [6.6, 1.1, 24], look: [3.5, 0.8, 14], fov: 40 },
  // the late one, the others going home without it
  { t: 7.51, pos: [-3.7, 0.7, -14.3], look: [-1.0, 0.45, -9.0], fov: 36, cut: true },
  { t: 12, pos: [-3.5, 0.72, -14.1], look: [-1.0, 0.45, -9.0], fov: 35 },
  // he comes back for it
  { t: 12.01, pos: [0.2, 1.0, -7.6], look: [2.0, 1.0, -2.0], fov: 40, cut: true },
  { t: 15.6, pos: [0.1, 1.0, -7.7], look: [1.5, 1.0, -5.5], fov: 40 },
  { t: 15.61, pos: [6.5, 1.0, -13.5], look: [-0.8, 0.8, -8.3], fov: 44, cut: true },
  { t: 19.2, pos: [6.3, 1.0, -13.7], look: [-0.8, 0.85, -8.3], fov: 44 },
  // something falls behind the ridge
  { t: 19.21, pos: [4.6, 0.6, -12.5], look: [-11.4, 7.9, -0.5], fov: 54, focus: 60, cut: true },
  { t: 23.6, pos: [4.5, 0.6, -12.4], look: [-11.4, 6.9, -0.5], fov: 52, focus: 60 },
  // the goat goes to see
  { t: 23.61, pos: [-6.5, 0.6, -6.4], look: [-2.0, 0.6, -9.0], fov: 40, cut: true },
  { t: 26, pos: [-6.6, 0.6, -6.2], look: [-4.6, 0.8, -6.6], fov: 40 },
  // and the boy after it, up the ridge
  { t: 26.01, pos: [3.7, 1.2, -5.0], look: [0.6, 1.0, -7.9], fov: 42, cut: true, rides: true },
  { t: 33, pos: [-10.5, 3.2, 6.1], look: [-13.6, 3.2, 3.2], fov: 42 },
  // from the hollow: the two of them on the crest, the thing in the ground
  { t: 33.01, pos: [-31.2, 0.25, 17.2], look: [-17, -0.3, 6.5], fov: 42, focus: 16, cut: true },
  { t: 38.5, pos: [-31.1, 0.27, 17.1], look: [-17, -0.4, 6.5], fov: 41, focus: 9 },
  // the goat's nose, and an eye
  { t: 38.51, pos: [-28.3, 0.25, 18.1], look: [-29.3, -0.25, 15.9], fov: 36, cut: true },
  { t: 46, pos: [-28.5, 0.27, 18.0], look: [-29.3, -0.2, 15.9], fov: 35 },
  // it learns a word
  { t: 46.01, pos: [-28.2, 0.5, 18.0], look: [-29.2, 0.3, 15.4], fov: 40, cut: true },
  { t: 53.6, pos: [-28.0, 0.55, 18.1], look: [-29.2, 0.3, 15.4], fov: 39 },
  // the boy, close
  { t: 53.61, pos: [-29.95, 0.35, 15.95], look: [-29.25, 0.42, 14.3], fov: 38, cut: true },
  { t: 60.5, pos: [-30.05, 0.37, 15.9], look: [-29.25, 0.44, 14.3], fov: 37 },
  // it searches the sky
  { t: 60.51, pos: [-31.6, -0.1, 12.6], look: [-29.4, 1.5, 15.4], fov: 56, focus: 8, cut: true },
  { t: 68, pos: [-31.5, -0.1, 12.5], look: [-29.4, 1.2, 15.4], fov: 55, focus: 8 },
  // its own sky, on the ground
  { t: 68.01, pos: [-29.7, 1.5, 13.2], look: [-28.9, -0.3, 15.0], fov: 46, cut: true },
  { t: 73.5, pos: [-29.7, 1.45, 13.3], look: [-28.9, -0.3, 15.0], fov: 44 },
  // the choice: the star, the probe, the goat
  { t: 73.51, pos: [-31.9, -0.1, 12.7], look: [-29.3, 1.07, 15.2], fov: 60, focus: 8, cut: true },
  { t: 79.3, pos: [-31.8, -0.1, 12.8], look: [-29.3, 1.07, 15.2], fov: 59, focus: 8 },
  // he points
  { t: 79.31, pos: [-31.2, 0.7, 13.1], look: [-27.35, 2.9, 16.55], fov: 50, focus: 8, cut: true },
  { t: 86.3, pos: [-31.3, 0.72, 13.0], look: [-27.35, 2.9, 16.55], fov: 49, focus: 8 },
  // goodbye to the goat
  { t: 86.31, pos: [-27.8, 0.45, 17.4], look: [-29.0, 0.42, 15.6], fov: 36, cut: true },
  { t: 92, pos: [-27.7, 0.47, 17.5], look: [-29.0, 0.42, 15.6], fov: 35 },
  // and to the boy
  { t: 92.01, pos: [-32.4, 0.3, 12.0], look: [-29.3, 0.8, 14.6], fov: 44, cut: true },
  { t: 99.5, pos: [-32.5, 0.3, 11.9], look: [-29.3, 0.85, 14.6], fov: 44 },
  // home
  { t: 99.51, pos: [-30.6, -0.05, 12.4], look: [-28.6, 1.4, 15.0], fov: 58, focus: 12, cut: true },
  { t: 106, pos: [-30.7, -0.05, 12.3], look: [-28.6, 1.5, 15.0], fov: 57, focus: 12 },
  { t: 106.01, pos: [-27.4, 2.5, 16.7], look: [-29.0, 0.5, 14.8], fov: 36, cut: true },
  { t: 112, pos: [-27.3, 2.55, 16.8], look: [-29.0, 0.5, 14.8], fov: 35 },
  // five goats
  { t: 112.01, pos: [-2.5, 1.0, 80.5], look: [2.8, 0.9, 74], fov: 42, cut: true },
  { t: 120.5, pos: [-2.4, 1.0, 80.4], look: [3.2, 0.9, 80.5], fov: 42 },
  // and one star
  { t: 120.51, pos: [-2, 0.8, 74], look: [4.7, 4.0, 84], fov: 60, focus: 12, cut: true },
  { t: 128, pos: [-2, 0.85, 74.3], look: [4.7, 4.3, 84], fov: 59, focus: 12 },

  // take it home
  { t: 200, pos: [-32.4, 0.1, 11.6], look: [-29.4, 0.9, 15.0], fov: 46, cut: true },
  { t: 204, pos: [-32.3, 0.1, 11.7], look: [-29.4, 0.95, 15.0], fov: 46 },
  { t: 204.01, pos: [5.0, 1.1, 63.5], look: [3.7, 1.0, 58.5], fov: 42, cut: true, rides: true },
  { t: 216, pos: [4.6, 1.1, 76.1], look: [3.3, 1.0, 71.1], fov: 42 },
  { t: 216.01, pos: [0.2, 1.1, 79.0], look: [3.0, 1.7, 86], fov: 46, cut: true },
  { t: 224, pos: [0.1, 1.1, 78.8], look: [3.0, 1.75, 86], fov: 46 },
  { t: 224.01, pos: [-2, 0.8, 74], look: [4.7, 4.0, 84], fov: 60, focus: 12, cut: true },
  { t: 238, pos: [-2, 0.85, 74.4], look: [4.7, 4.3, 84], fov: 59, focus: 12 },

  // let the goat lead
  { t: 300, pos: [-31.5, 0.4, 18.4], look: [-28.6, 0.3, 15.6], fov: 44, cut: true },
  { t: 304, pos: [-31.4, 0.4, 18.5], look: [-28.0, 0.4, 15.9], fov: 44 },
  { t: 304.01, pos: [-28.5, 0.3, 16.5], look: [-18, 2.8, 8.5], fov: 44, cut: true },
  { t: 310, pos: [-28.3, 0.3, 16.4], look: [-18, 3.0, 8.5], fov: 43 },
  { t: 310.01, pos: [-15.2, 3.9, 5.6], look: [-19.5, 2.6, 9.2], fov: 44, cut: true },
  { t: 316, pos: [-15.1, 3.9, 5.5], look: [-18.2, 3.0, 8.2], fov: 44 },
  { t: 316.01, pos: [-19.6, 2.9, 4.6], look: [-16.6, 4.6, 8.3], fov: 54, focus: 8, cut: true },
  { t: 324, pos: [-19.7, 2.9, 4.5], look: [-16.6, 4.8, 8.3], fov: 54, focus: 8 },
  { t: 324.01, pos: [-21.5, 2.2, 2.6], look: [-16.5, 6.2, 8.6], fov: 58, focus: 30, cut: true },
  { t: 331, pos: [-21.6, 2.2, 2.5], look: [-16.5, 6.7, 8.6], fov: 57, focus: 30 },
  { t: 331.01, pos: [-15.4, 4.9, 9.4], look: [-17.3, 3.0, 7.0], fov: 38, cut: true },
  { t: 342, pos: [-15.3, 4.95, 9.5], look: [-17.3, 3.0, 7.0], fov: 37 },
];
