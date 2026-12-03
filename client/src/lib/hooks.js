import { useEffect, useRef, useState, useCallback } from 'react';
import { api } from './api.js';

const cache = new Map();

/** Fetch JSON from the API with a small in-memory cache (stale-while-revalidate). */
export function useApi(path, { cacheKey = path, skip = false } = {}) {
  const [state, setState] = useState(() => ({ data: cache.get(cacheKey) ?? null, error: null, loading: !cache.has(cacheKey) && !skip }));
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    if (skip || !path) return;
    const ctrl = new AbortController();
    if (!cache.has(cacheKey)) setState((s) => ({ ...s, loading: true, error: null }));
    else setState({ data: cache.get(cacheKey), loading: false, error: null });
    api(path, { signal: ctrl.signal })
      .then((data) => { cache.set(cacheKey, data); setState({ data, error: null, loading: false }); })
      .catch((error) => { if (error.name !== 'AbortError') setState((s) => ({ ...s, error, loading: false })); });
    return () => ctrl.abort();
  }, [path, cacheKey, skip, nonce]);
  // Content edited in another tab (e.g. the admin): refetch.
  useEffect(() => {
    const onChange = () => { cache.clear(); setNonce((n) => n + 1); };
    window.addEventListener('cms:changed', onChange);
    return () => window.removeEventListener('cms:changed', onChange);
  }, []);
  const reload = useCallback(() => { cache.delete(cacheKey); setNonce((n) => n + 1); }, [cacheKey]);
  return { ...state, reload };
}

export function clearApiCache() { cache.clear(); }
// Any admin save makes cached public pages stale.
if (typeof window !== 'undefined') window.addEventListener('cms:saved', () => cache.clear());

export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setReduced(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduced;
}

/** True once the element has entered (or is near) the viewport. */
export function useInView(options = { rootMargin: '200px' }) {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || inView) return;
    if (!('IntersectionObserver' in window)) { setInView(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setInView(true); io.disconnect(); } }, options);
    io.observe(el);
    return () => io.disconnect();
  }, [inView]); // eslint-disable-line react-hooks/exhaustive-deps
  return [ref, inView];
}

export function useDocumentTitle(title, siteName) {
  useEffect(() => {
    if (title) document.title = siteName ? `${title} — ${siteName}` : title;
  }, [title, siteName]);
}
