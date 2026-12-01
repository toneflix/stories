import type { ComponentType } from 'react';

/** Obi's rule: every story runs under 3:33. */
export const MAX_DURATION = 3 * 60 + 33;

export type Cue =
  /** Play narration line `id` from the story's narration manifest. Subtitles follow. */
  | { at: number; type: 'voice'; id: string }
  /** Play a sound effect returned by `StoryDefinition.sounds()`, at `gain` times its level (1 if unset). */
  | { at: number; type: 'sfx'; id: string; gain?: number }
  /**
   * Interactive beat. Live: story time holds here until the viewer clicks the object
   * registered as `target` (see useHitTarget) or presses Space. Export: plays straight
   * through, so write the script as if the viewer acted at once.
   */
  | { at: number; type: 'wait'; target: string; prompt: string }
  /**
   * A choice. Live: story time holds here until the viewer picks an option, by its label or
   * by clicking its `target`. An option with `to` jumps to that alternate ending; the one
   * without carries straight on. Export always carries straight on (the original ending).
   */
  | { at: number; type: 'choice'; prompt?: string; options: ChoiceOption[] };

export interface ChoiceOption {
  label: string;
  /** Object the viewer can click for this option (see useHitTarget). */
  target?: string;
  /** Story time to jump to: the `from` of one of the story's `endings`. Leave out for the original. */
  to?: number;
}

/** An alternate ending: a stretch of story time after `duration` that only live viewers reach. */
export interface Ending {
  id: string;
  from: number;
  to: number;
  card?: { from: number; to: number; title: string; byline?: string };
}

export interface StoryDefinition {
  id: string;
  title: string;
  subtitle?: string;
  /** Seconds. Must be under MAX_DURATION (3:33). */
  duration: number;
  /** Width / height. Default 9/16 (vertical). */
  aspect?: number;
  cues: Cue[];
  /** Alternate endings, reached from `choice` cues. They sit on the timeline after `duration`. */
  endings?: Ending[];
  /** Title card shown over the picture. */
  card?: { from: number; to: number; title: string; byline?: string };
  fadeIn?: number;
  fadeOut?: number;
  /**
   * URL folder holding a narration manifest.json and clips (voice-only narrator).
   * Leave out for stories without narration.
   */
  narration?: string;
  camera?: { fov?: number; near?: number; far?: number };
  /** The 3D world. Pose everything with useStoryFrame. */
  Scene: ComponentType;
  /** Music bed (looped) and named sound effects, usually synthesised in code. */
  sounds?: () => Promise<{ music?: AudioBuffer; sfx?: Record<string, AudioBuffer> }>;
}

export function defineStory(def: StoryDefinition): StoryDefinition {
  if (def.duration > MAX_DURATION)
    throw new Error(`${def.id}: ${def.duration}s is over the ${MAX_DURATION}s (3:33) limit`);
  const endings = def.endings ?? [];
  const late = def.cues.find((c) => c.at > def.duration && !endings.some((e) => c.at >= e.from && c.at <= e.to));
  if (late) throw new Error(`${def.id}: cue at ${late.at}s is after the end (${def.duration}s) and in no ending`);
  for (const c of def.cues) {
    if (c.type !== 'choice') continue;
    if (c.options.filter((o) => o.to === undefined).length !== 1) throw new Error(`${def.id}: choice at ${c.at}s needs exactly one option that carries on`);
    for (const o of c.options) {
      if (o.to === undefined) continue;
      const e = endings.find((e) => o.to! >= e.from && o.to! < e.to);
      if (!e) throw new Error(`${def.id}: choice at ${c.at}s jumps to ${o.to}s, which is in no ending`);
      if (c.at + e.to - o.to > MAX_DURATION) throw new Error(`${def.id}: the "${o.label}" path runs over the ${MAX_DURATION}s (3:33) limit`);
    }
  }
  return { aspect: 9 / 16, fadeIn: 1.5, fadeOut: 2, ...def };
}

/**
 * URL of a file in public/, from a story page at stories/<id>/. Works in dev, in the
 * built site and under a sub-path (GitHub Pages). A page hosted elsewhere can point at
 * the site root with <meta name="tf-root" content="...">.
 */
export const publicUrl = (path: string) => {
  const root = document.querySelector('meta[name="tf-root"]')?.getAttribute('content') ?? '../../';
  return new URL(`${root}${path}`, location.href).href;
};
