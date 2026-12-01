import { defineStory, publicUrl } from '../../engine/types';
import { Scene } from './Scene';
import { sounds } from './sound';
import { CUES, DURATION, ENDINGS, ORIGINAL_CARD } from './script';

export default defineStory({
  id: 'hello-goat',
  title: 'Hello, Goat',
  subtitle: 'A Toneflix Story',
  duration: DURATION,
  aspect: 9 / 16,
  cues: CUES,
  endings: ENDINGS,
  card: ORIGINAL_CARD,
  narration: publicUrl('stories/hello-goat/narration'),
  camera: { fov: 40, near: 0.05, far: 1500 },
  Scene,
  sounds,
});
