import { defineStory, publicUrl } from '../../engine/types';
import { Scene } from './Scene';
import { CUES, DURATION, ENDINGS } from './script';
import { sounds } from './sound';

export default defineStory({
  id: 'seed-vault',
  title: 'Seed Vault',
  subtitle: 'A Toneflix Story',
  duration: DURATION,
  aspect: 9 / 16,
  cues: CUES,
  endings: ENDINGS,
  narration: publicUrl('stories/seed-vault/narration'),
  card: { from: 119.5, to: 125.5, title: 'Seed Vault', byline: 'A Toneflix Story' },
  camera: { fov: 40, near: 0.05, far: 1500 },
  Scene,
  sounds,
});
