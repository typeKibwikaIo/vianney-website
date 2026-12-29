import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Marquee from './Marquee.jsx';
import MediaTile from './MediaTile.jsx';
import { useViewer } from '../context/ViewerContext.jsx';
import { usePrefersReducedMotion } from '../lib/hooks.js';
import { ArrowRight } from './Icons.jsx';

function Rotator({ words }) {
  const reduced = usePrefersReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduced || words.length < 2) return;
    const t = setInterval(() => setI((n) => (n + 1) % words.length), 2600);
    return () => clearInterval(t);
  }, [words.length, reduced]);
  if (!words.length) return null;
  const prev = (i - 1 + words.length) % words.length;
  return (
    <span className="rotator" aria-live="off">
      <span className="sr-only">{words.join(', ')}</span>
      {words.map((w, k) => (
        <span key={w + k} aria-hidden="true" className={k === i ? 'is-active' : k === prev ? 'is-leaving' : ''}><span className="hl">{w}</span></span>
      ))}
    </span>
  );
}

const ROW_CONFIG = [
  { direction: 'left', speed: 46 },
  { direction: 'right', speed: 38, small: true },
  { direction: 'left', speed: 54 },
];

export default function Hero({ home }) {
  const { open } = useViewer();
  const rows = (home.heroRows || []).filter((r) => r?.length);
  const all = rows.flat();

  const openItem = useCallback((item) => {
    open(all, all.indexOf(item));
  }, [all, open]);

  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-copy">
        {home.heroEyebrow && <span className="hero-eyebrow">{home.heroEyebrow}</span>}
        <h1 id="hero-title">
          {home.heroHeadline && <>{home.heroHeadline}{' '}</>}
          <Rotator words={(home.heroRotatingWords || []).filter(Boolean)} />
        </h1>
        {home.heroDescription && <h2 className="hero-desc">{home.heroDescription}</h2>}
        <div className="hero-ctas">
          {home.heroPrimaryCta?.label && <Link to={home.heroPrimaryCta.url || '/work'} className="btn btn-primary btn-lg">{home.heroPrimaryCta.label} <ArrowRight size={18} /></Link>}
          {home.heroSecondaryCta?.label && <Link to={home.heroSecondaryCta.url || '/contact'} className="btn btn-outline btn-lg">{home.heroSecondaryCta.label}</Link>}
        </div>
      </div>

      {rows.length > 0 && (
        <div className="hero-wall" aria-label="Showcase of our work">
          {rows.map((row, r) => {
            const cfg = ROW_CONFIG[r % ROW_CONFIG.length];
            return (
              <Marquee
                key={r}
                className={`wall-row ${cfg.small ? 'is-small' : ''}`}
                items={row}
                direction={cfg.direction}
                speed={cfg.speed}
                minItems={14}
                renderItem={(item, idx, isClone) => (
                  <MediaTile
                    item={item}
                    ratio={item.ratio || '4/3'}
                    className="wall-tile"
                    width={700}
                    eager={r === 0 && idx < 4 && !isClone}
                    onOpen={() => openItem(item)}
                    tabIndex={isClone ? -1 : undefined}
                  />
                )}
              />
            );
          })}
        </div>
      )}
    </section>
  );
}
