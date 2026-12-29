import { useLayoutEffect, useRef, useState } from 'react';
import { photoInfo, photoSrcSet, thumbUrl } from '../lib/media.js';

/**
 * Lazy image. Put inside a `.frame` with a fixed aspect-ratio (or fixed height) so nothing shifts while loading.
 * Bundled photos show a tiny blurred preview at once, then load the size that fits the space they
 * are shown in (640px up to 4K). Other images fade in once decoded.
 */
export default function Img({ src, alt = '', width = 1200, eager = false, className = '', style, ...rest }) {
  const el = useRef(null);
  const [loaded, setLoaded] = useState(false);
  const [sizes, setSizes] = useState(null);
  const info = photoInfo(src);

  // Measure first, then request the file: the browser can then pick the right size.
  useLayoutEffect(() => {
    if (!info || !el.current) return;
    const { offsetWidth: w, offsetHeight: h } = el.current;
    const needed = Math.max(w, h * (info.width / info.height)); // object-fit: cover may crop the sides
    setSizes(needed ? `${Math.ceil((needed / window.innerWidth) * 100)}vw` : `${Math.round(width / 2)}px`);
  }, [src]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!src) return null;
  const common = { ref: el, alt, loading: eager ? 'eager' : 'lazy', fetchPriority: eager ? 'high' : undefined, decoding: 'async', draggable: 'false', ...rest };

  if (info) {
    return (
      <img
        {...common}
        sizes={sizes || undefined}
        srcSet={sizes ? photoSrcSet(src) : undefined}
        src={sizes ? thumbUrl(src) : undefined}
        className={className}
        style={{ background: `url(${info.preview}) 50% 25% / cover no-repeat`, ...style }}
      />
    );
  }

  const small = thumbUrl(src, Math.min(width, 640));
  const large = thumbUrl(src, width);
  const srcSet = small !== large ? `${small} 640w, ${large} 3840w` : undefined;
  return (
    <img
      {...common}
      sizes={srcSet ? `(max-width: 640px) 90vw, ${Math.round(width / 2)}px` : undefined}
      srcSet={srcSet}
      src={large}
      onLoad={() => setLoaded(true)}
      className={`fade ${loaded ? 'is-loaded' : ''} ${className}`}
      style={style}
    />
  );
}
