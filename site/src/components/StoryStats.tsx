'use client';

import { useEffect, useState } from 'react';
import { api, compact, watchTime } from '@/lib/client';
import type { StoryState } from '@/lib/social';

const plural = (n: number, word: string) => `${compact(n)} ${word}${n === 1 ? '' : 's'}`;

export function StoryStats({ slug }: { slug: string }) {
  const [state, setState] = useState<StoryState | null>(null);

  useEffect(() => {
    api.state(slug).then(setState).catch(() => {});
  }, [slug]);

  if (!state) return null;
  return (
    <ul className="stats" aria-label="Story stats">
      <li>{plural(state.views, 'view')}</li>
      <li>{watchTime(state.watchSeconds)} watched</li>
      <li>{plural(state.likes, 'like')}</li>
      <li>{plural(state.comments, 'comment')}</li>
      <li>{plural(state.shares, 'share')}</li>
      <li>{plural(state.saves, 'save')}</li>
    </ul>
  );
}
