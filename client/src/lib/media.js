import { thumbForUrl } from './local/files.js';
import PHOTOS from './local/photos.json';

/** Size and tiny inline preview of a bundled photo (/media/photos/x.webp). Null for any other URL. */
export function photoInfo(url) {
  const m = /^\/media\/photos\/(.+)\.webp$/.exec(url || '');
  const p = m && PHOTOS[m[1]];
  return p ? { width: p[0], height: p[1], preview: `data:image/webp;base64,${p[3]}` } : null;
}

/** Every stored size of a bundled photo, up to the 4K original. */
export function photoSrcSet(url) {
  const { width } = photoInfo(url);
  return [...[640, 1280, 2000].filter((w) => w < width).map((w) => `${url.replace(/\.webp$/, `-${w}.webp`)} ${w}w`), `${url} ${width}w`].join(', ');
}

/** Parses YouTube / Vimeo links into embed URLs. Returns null for direct video files. */
export function getEmbed(url) {
  if (!url) return null;
  try {
    const u = new URL(url, window.location.origin);
    const host = u.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') return { provider: 'youtube', id: u.pathname.slice(1), src: `https://www.youtube-nocookie.com/embed/${u.pathname.slice(1)}?rel=0&modestbranding=1` };
    if (host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com')) {
      const id = u.searchParams.get('v') || u.pathname.split('/').filter(Boolean).pop();
      return { provider: 'youtube', id, src: `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1` };
    }
    if (host.endsWith('vimeo.com')) {
      const id = u.pathname.split('/').filter(Boolean).find((p) => /^\d+$/.test(p));
      if (id) return { provider: 'vimeo', id, src: `https://player.vimeo.com/video/${id}?dnt=1` };
    }
  } catch { /* not a URL */ }
  return null;
}

/** Poster for an embed when none is set (YouTube provides one). */
export function embedPoster(url) {
  const e = getEmbed(url);
  return e?.provider === 'youtube' ? `https://i.ytimg.com/vi/${e.id}/hqdefault.jpg` : '';
}

/**
 * Smaller variant of an image URL for thumbnails.
 * - Uploaded image (blob: URL): its stored 640px version
 * - bundled photo (/media/photos/x.webp): its 640px copy (x-640.webp)
 */
export function thumbUrl(url, width = 640) {
  if (!url) return url;
  if (url.startsWith('blob:')) return (width <= 800 && thumbForUrl(url)) || url;
  if (width <= 800 && photoInfo(url)) return url.replace(/\.webp$/, '-640.webp');
  return url;
}

export function isVideoItem(item) { return item?.type === 'video'; }

export function ratioValue(ratio, fallback = 4 / 3) {
  if (!ratio) return fallback;
  const [a, b] = String(ratio).split('/').map(Number);
  return a && b ? a / b : fallback;
}

/** Media list for the viewer from a project's cover + blocks. */
export function projectMediaItems(project) {
  const out = [];
  for (const b of project.blocks || []) {
    if (b.media?.url) out.push(b.media);
    for (const it of b.items || []) if (it?.url) out.push(it);
  }
  return out;
}
