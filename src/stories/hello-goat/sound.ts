import { loadSounds } from '../../engine/audio';
import { publicUrl } from '../../engine/types';

// Recorded sound (CC0 field recordings from FSD50K, see assets/CREDITS.md): crickets over the
// grazing, a goat, a herd bell. The probe's voice is a kid goat's bleat, treated; its hum is a
// recorded electric hum, and what falls and leaves is recorded wind and thunder.

const sound = (name: string) => publicUrl(`assets/sounds/${name}.mp3`);

export async function sounds() {
  const s = await loadSounds({
    crickets: sound('evening-crickets'),
    bell: sound('goat-bell'), bleat: sound('goat-bleat'), 'probe-bleat': sound('probe-bleat'), 'far-bleat': sound('far-bleat'),
    fall: sound('sky-fall'), thud: sound('ground-thud'),
    wake: sound('probe-wake'), hum: sound('probe-hum'), map: sound('probe-map'), launch: sound('probe-launch'),
  }, ['crickets']);
  const { crickets, ...sfx } = s;
  return { music: crickets, sfx };
}
