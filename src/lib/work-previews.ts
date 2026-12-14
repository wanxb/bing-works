import previews from '../../data/work-previews.json';
import type { Work } from './content';

interface WorkPreview {
  title?: string;
  description: string;
  kind: 'shot' | 'phone' | 'photo' | 'clock' | 'news' | 'bars' | 'radar' | 'steps' | 'text';
  tone: 'blue' | 'green' | 'sand';
  file?: string;
  graphic?: string | string[];
}

// Presentation metadata stays separate from the permanent project URL and description.
const byId: Record<string, WorkPreview | undefined> = previews as Record<string, WorkPreview>;

export function workPreview(work: Work) {
  const preview = byId[work.id];
  return {
    title: preview?.title ?? work.title,
    description: preview?.description ?? work.description,
    kind: preview?.kind ?? 'shot',
    tone: preview?.tone ?? 'sand',
    image: preview?.file ? `/assets/work-previews/${preview.file}` : work.thumb,
    graphic: preview?.graphic,
  };
}

export function workDestination(work: Work) {
  // The public name covers both parts of the project while the URL keeps old links valid.
  if (work.id === 'ai-news') return { url: '/ai-news/', label: '打开 AI 动向', external: false };
  if (!work.links.demo) return null;
  return { url: work.links.demo, label: work.id === 'daka' ? '产品官网' : '在线体验', external: true };
}
