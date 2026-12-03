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
 * - Uploaded WebP: name.webp → name-640.webp
 * - picsum placeholder: scale down dimensions
 */
export function thumbUrl(url, width = 640) {
  if (!url) return url;
  if (url.startsWith('/uploads/images/') && url.endsWith('.webp') && !url.endsWith('-640.webp') && width <= 800) return url.replace(/\.webp$/, '-640.webp');
  const m = url.match(/^(https:\/\/picsum\.photos\/seed\/[^/]+)\/(\d+)\/(\d+)$/);
  if (m) {
    const [, base, w, h] = m;
    const scale = Math.min(1, width / Number(w));
    return `${base}/${Math.round(w * scale)}/${Math.round(h * scale)}`;
  }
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
