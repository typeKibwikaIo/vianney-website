import { useRef, useState } from 'react';
import Img from './Img.jsx';
import { PlayIcon } from './Icons.jsx';
import { getEmbed, embedPoster } from '../lib/media.js';

/**
 * A rounded media frame showing an image, or a video poster with a play badge.
 * Direct video files preview silently on hover (desktop, motion allowed).
 */
export default function MediaTile({
  item, ratio, className = '', style, width = 900, onOpen, eager = false, tabIndex, badge = 'corner', label,
}) {
  const [previewing, setPreviewing] = useState(false);
  const [playing, setPlaying] = useState(false);
  const timer = useRef(null);
  if (!item) return null;

  const isVideo = item.type === 'video';
  const embed = isVideo ? getEmbed(item.url) : null;
  const poster = isVideo ? (item.poster || embedPoster(item.url)) : item.url;
  const canPreview = isVideo && !embed && item.url;

  const start = () => {
    if (!canPreview || window.matchMedia('(hover: none), (prefers-reduced-motion: reduce)').matches) return;
    timer.current = setTimeout(() => setPreviewing(true), 180);
  };
  const stop = () => { clearTimeout(timer.current); setPreviewing(false); setPlaying(false); };

  const Tag = onOpen ? 'button' : 'div';
  return (
    <Tag
      type={onOpen ? 'button' : undefined}
      className={`frame media-tile ${className}`}
      style={{ ...(ratio ? { aspectRatio: ratio } : null), ...style }}
      onClick={onOpen}
      onMouseEnter={start}
      onMouseLeave={stop}
      onFocus={start}
      onBlur={stop}
      tabIndex={tabIndex}
      aria-label={onOpen ? (label || `${isVideo ? 'Play video' : 'View image'}${item.alt ? `: ${item.alt}` : ''}`) : undefined}
    >
      {poster ? <Img src={poster} alt={onOpen ? '' : item.alt || ''} width={width} eager={eager} /> : isVideo && item.url && !embed ? (
        <video src={`${item.url}#t=0.5`} muted playsInline preload="metadata" />
      ) : null}
      {previewing && (
        <video
          className={`preview ${playing ? 'is-playing' : ''}`}
          src={item.url}
          muted
          loop
          autoPlay
          playsInline
          preload="none"
          onPlaying={() => setPlaying(true)}
          aria-hidden="true"
        />
      )}
      {isVideo && (badge === 'center'
        ? <span className="play-badge center"><PlayIcon size={24} /></span>
        : <span className="play-badge"><PlayIcon size={12} /> Video</span>)}
    </Tag>
  );
}
