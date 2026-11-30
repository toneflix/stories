'use client';

import { useEffect, type RefObject } from 'react';
import { api } from './client';

// Seconds of play before a watch counts as a view.
const VIEW_AFTER = 3;
const REPORT_EVERY = 15_000;

// Counts the seconds a video actually plays while `active`, and reports them as one view of the story.
export function useWatchTime(video: RefObject<HTMLVideoElement | null>, slug: string, active = true) {
  useEffect(() => {
    const v = video.current;
    if (!v || !active) return;

    let watched = 0;
    let reported = 0;
    let last = v.currentTime;
    let viewId: string | null = null;
    let starting = false;

    const report = () => {
      const seconds = Math.floor(watched);
      if (!viewId || seconds <= reported) return;
      reported = seconds;
      api.watched(viewId, seconds);
    };

    const onTime = () => {
      const step = v.currentTime - last;
      last = v.currentTime;
      // Seeks and loops jump the clock; only small forward steps are real play.
      if (!v.paused && step > 0 && step < 1.5) watched += step;
      if (!viewId && !starting && watched >= VIEW_AFTER) {
        starting = true;
        const seconds = Math.floor(watched);
        api
          .startView(slug, seconds)
          .then(({ id }) => {
            viewId = id;
            reported = seconds;
          })
          .catch(() => (starting = false));
      }
    };
    const onSeek = () => (last = v.currentTime);
    const onHide = () => document.visibilityState === 'hidden' && report();

    v.addEventListener('timeupdate', onTime);
    v.addEventListener('seeking', onSeek);
    v.addEventListener('pause', report);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', report);
    const timer = setInterval(report, REPORT_EVERY);

    return () => {
      report();
      clearInterval(timer);
      v.removeEventListener('timeupdate', onTime);
      v.removeEventListener('seeking', onSeek);
      v.removeEventListener('pause', report);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', report);
    };
  }, [video, slug, active]);
}
