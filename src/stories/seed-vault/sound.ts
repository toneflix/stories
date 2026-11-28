import { loadSounds } from '../../engine/audio';
import { publicUrl } from '../../engine/types';

const sound = (name: string) => publicUrl(`assets/sounds/${name}.mp3`);

export async function sounds() {
  const s = await loadSounds({}, []);
  return { sfx: s };
}
