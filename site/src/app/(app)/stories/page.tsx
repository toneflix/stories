import type { Metadata } from 'next';
import Image from 'next/image';
import { StoryGrid } from '@/components/StoryGrid';
import { stories } from '@/content/stories';
import { previewsForViewer } from '@/lib/access';

export const metadata: Metadata = { title: 'All stories' };

export default async function StoriesPage() {
  const previews = await previewsForViewer();
  return (
    <div className="page">
      <header className="page-head">
        <Image src="/brand/mark.png" alt="" width={88} height={88} className="page-avatar" />
        <h1>All stories</h1>
      </header>
      <StoryGrid stories={stories.map((s) => previews.find((p) => p.slug === s.slug) ?? s)} />
    </div>
  );
}
