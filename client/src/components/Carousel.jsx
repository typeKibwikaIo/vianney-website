import { Children, useCallback, useEffect, useState } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import { ChevronLeft, ChevronRight } from './Icons.jsx';
import { usePrefersReducedMotion } from '../lib/hooks.js';

/**
 * Interactive carousel (Embla): mouse drag, touch swipe, snapping, arrow buttons, keyboard.
 * Slide width/gap are controlled by CSS variables (--slide-w / --slide-gap) on `className`,
 * so each section can have its own proportions. Use <CarouselArrows api={...}/> to place arrows
 * in a section header, or let the carousel render a progress bar.
 */
export function useCarousel(options = {}) {
  const reduced = usePrefersReducedMotion();
  const [ref, api] = useEmblaCarousel({ align: 'start', containScroll: 'trimSnaps', skipSnaps: false, duration: reduced ? 1 : 28, ...options });
  return { ref, api };
}

export function CarouselArrows({ api, label = 'items', className = '' }) {
  const [state, setState] = useState({ prev: false, next: false });
  useEffect(() => {
    if (!api) return;
    const update = () => setState({ prev: api.canScrollPrev(), next: api.canScrollNext() });
    update();
    api.on('select', update).on('reInit', update);
    return () => { api.off('select', update).off('reInit', update); };
  }, [api]);
  if (!api || (!state.prev && !state.next)) return null;
  return (
    <div className={`arrows ${className}`}>
      <button className="icon-btn" onClick={() => api.scrollPrev()} disabled={!state.prev} aria-label={`Previous ${label}`}><ChevronLeft /></button>
      <button className="icon-btn" onClick={() => api.scrollNext()} disabled={!state.next} aria-label={`Next ${label}`}><ChevronRight /></button>
    </div>
  );
}

export default function Carousel({ carousel, children, className = '', label = 'Carousel', progress = false }) {
  const { ref, api } = carousel;
  const [pct, setPct] = useState(0);

  const onScroll = useCallback(() => { if (api) setPct(Math.max(0, Math.min(1, api.scrollProgress()))); }, [api]);
  useEffect(() => {
    if (!api || !progress) return;
    onScroll();
    api.on('scroll', onScroll).on('reInit', onScroll);
    return () => { api.off('scroll', onScroll).off('reInit', onScroll); };
  }, [api, onScroll, progress]);

  const onKeyDown = (e) => {
    if (!api || e.target !== e.currentTarget) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); api.scrollNext(); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); api.scrollPrev(); }
  };

  const count = Children.count(children);
  return (
    <div className={`carousel ${className}`} role="region" aria-roledescription="carousel" aria-label={label}>
      <div className="carousel-viewport" ref={ref} tabIndex={0} onKeyDown={onKeyDown}>
        <div className="carousel-container">
          {Children.map(children, (child, i) => (
            <div className="carousel-slide" role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${count}`}>{child}</div>
          ))}
        </div>
      </div>
      {progress && (
        <div className="carousel-progress" aria-hidden="true">
          <span style={{ transform: `scaleX(${Math.max(0.08, pct)})` }} />
        </div>
      )}
    </div>
  );
}
