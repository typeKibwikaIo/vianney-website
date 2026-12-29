import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { photoInfo } from '../lib/media.js';
import VideoPlayer from '../components/VideoPlayer.jsx';
import { ChevronLeft, ChevronRight, CloseIcon } from '../components/Icons.jsx';

const ViewerContext = createContext({ open: () => {} });
export const useViewer = () => useContext(ViewerContext);

/** One modal for both the image lightbox and the video player (mixed lists supported). */
export function ViewerProvider({ children }) {
  const [state, setState] = useState(null); // { items, index }
  const open = useCallback((items, index = 0) => {
    const list = (items || []).filter((m) => m?.url);
    if (!list.length) return;
    setState({ items: list, index: Math.max(0, Math.min(index, list.length - 1)) });
  }, []);
  const close = useCallback(() => setState(null), []);
  return (
    <ViewerContext.Provider value={{ open }}>
      {children}
      {state && <Viewer {...state} onClose={close} onIndex={(i) => setState((s) => ({ ...s, index: i }))} />}
    </ViewerContext.Provider>
  );
}

/** Full 4K image. Bundled photos hold their final size and show a blurred preview until the file arrives. */
function FullImage({ item, onReady }) {
  const info = photoInfo(item.url);
  const ratio = info && info.width / info.height;
  return (
    <img
      src={item.url} alt={item.alt || item.caption || ''} onLoad={onReady} fetchPriority="high"
      style={info ? { width: `min(100%, calc((100dvh - 150px) * ${ratio}))`, aspectRatio: ratio, background: `url(${info.preview}) center / cover no-repeat` } : undefined}
    />
  );
}

function Viewer({ items, index, onClose, onIndex }) {
  const closeBtn = useRef(null);
  const dialog = useRef(null);
  const dir = useRef(1);
  const touch = useRef(null);
  const item = items[index];
  const many = items.length > 1;

  const go = useCallback((delta) => {
    dir.current = delta;
    onIndex((index + delta + items.length) % items.length);
  }, [index, items.length, onIndex]);

  useEffect(() => {
    const prevFocus = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeBtn.current?.focus();
    return () => { document.body.style.overflow = prevOverflow; prevFocus?.focus?.({ preventScroll: true }); };
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') { if (!document.fullscreenElement) onClose(); }
      else if (e.key === 'ArrowRight' && many) go(1);
      else if (e.key === 'ArrowLeft' && many) go(-1);
      else if (e.key === 'Tab') {
        // Keep focus inside the dialog.
        const f = dialog.current?.querySelectorAll('button, a, input, [tabindex]:not([tabindex="-1"]), iframe');
        if (!f?.length) return;
        const first = f[0]; const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, many, onClose]);

  // Preload neighbours, once the current image has arrived.
  const [ready, setReady] = useState(null);
  useEffect(() => {
    if (item.type !== 'video' && ready !== item.url) return;
    for (const d of [1, -1]) {
      const n = items[(index + d + items.length) % items.length];
      if (n?.type !== 'video' && n?.url) { const im = new Image(); im.src = n.url; }
    }
  }, [index, items, item, ready]);

  const onTouchStart = (e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; };
  const onTouchEnd = (e) => {
    if (!touch.current || !many) return;
    const dx = e.changedTouches[0].clientX - touch.current.x;
    const dy = e.changedTouches[0].clientY - touch.current.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
    touch.current = null;
  };

  return (
    <div className="viewer" role="dialog" aria-modal="true" aria-label={item.type === 'video' ? 'Video player' : 'Image viewer'} ref={dialog}>
      <div className="viewer-top">
        <span className="count" aria-live="polite">{many ? `${index + 1} / ${items.length}` : ''}</span>
        <div className="tools">
          <button ref={closeBtn} className="icon-btn" onClick={onClose} aria-label="Close viewer"><CloseIcon /></button>
        </div>
      </div>
      <div className="viewer-stage" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div className="slide" key={index} style={{ '--dir': dir.current }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
          {item.type === 'video'
            ? <VideoPlayer src={item.url} poster={item.poster} title={item.alt || item.caption || 'Video'} autoPlay />
            : <FullImage item={item} onReady={() => setReady(item.url)} />}
        </div>
        {many && (
          <>
            <button className="icon-btn viewer-nav prev" onClick={() => go(-1)} aria-label="Previous"><ChevronLeft /></button>
            <button className="icon-btn viewer-nav next" onClick={() => go(1)} aria-label="Next"><ChevronRight /></button>
          </>
        )}
      </div>
      <div className="viewer-caption">
        {item.caption || item.alt || ''}
        {item.href && <Link to={item.href} onClick={onClose}>View project</Link>}
      </div>
    </div>
  );
}
