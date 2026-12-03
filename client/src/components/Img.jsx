import { useState } from 'react';
import { thumbUrl } from '../lib/media.js';

/**
 * Lazy image that fades in once decoded. Put inside a `.frame` with a fixed aspect-ratio
 * (or fixed height) so nothing shifts while loading.
 */
export default function Img({ src, alt = '', width = 1200, eager = false, className = '', ...rest }) {
  const [loaded, setLoaded] = useState(false);
  if (!src) return null;
  const small = thumbUrl(src, Math.min(width, 640));
  const large = thumbUrl(src, width);
  const srcSet = small !== large ? `${small} 640w, ${large} ${width}w` : undefined;
  return (
    <img
      src={large}
      srcSet={srcSet}
      sizes={srcSet ? `(max-width: 640px) 90vw, ${Math.round(width / 2)}px` : undefined}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      draggable="false"
      onLoad={() => setLoaded(true)}
      className={`fade ${loaded ? 'is-loaded' : ''} ${className}`}
      {...rest}
    />
  );
}
