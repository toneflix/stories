'use client';

import { useRef } from 'react';
import { useWatchTime } from '@/lib/useWatchTime';

export function StoryVideo({ slug, src, poster }: { slug: string; src: string; poster: string }) {
  const video = useRef<HTMLVideoElement>(null);
  useWatchTime(video, slug);
  return <video ref={video} className="story-video" src={src} poster={poster} controls playsInline preload="metadata" />;
}
