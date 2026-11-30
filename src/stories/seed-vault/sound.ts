import { loadSounds } from '../../engine/audio';
import { publicUrl } from '../../engine/types';

// Recorded sound (CC0 field recordings from FSD50K, see assets/CREDITS.md): wind over the
// plain and the dust storm, a small electric motor for the robot, pouring water, thunder and rain.

const sound = (name: string) => publicUrl(`assets/sounds/${name}.mp3`);

export async function sounds() {
  const s = await loadSounds({
    wind: sound('desert-wind'), storm: sound('dust-storm'),
    roll: sound('robot-roll'), nudge: sound('robot-nudge'), servo: sound('robot-servo'), sputter: sound('robot-sputter'),
    fill: sound('can-fill'), pour: sound('canteen-pour'), drain: sound('water-drain'),
    thunder: sound('thunder'), rain: sound('rain-heavy'),
  }, ['wind']);
  const { wind, ...sfx } = s;
  return { music: wind, sfx };
}
