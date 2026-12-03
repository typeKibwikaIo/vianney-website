import { memo, useMemo } from 'react';

/**
 * Seamless infinite marquee (pure CSS transform animation — no React re-renders while moving).
 * The item list is repeated until one "group" is long enough to cover wide screens, then the group
 * is rendered twice and the track slides by exactly -50%. Items use padding (not gap) so both
 * halves are identical in width, which makes the loop point invisible.
 * The second group is aria-hidden and its controls are removed from the tab order.
 */
function Marquee({ items, renderItem, direction = 'left', speed = 40, minItems = 10, className = '', label }) {
  const group = useMemo(() => {
    if (!items?.length) return [];
    const reps = Math.max(1, Math.ceil(minItems / items.length));
    return Array.from({ length: reps }, () => items).flat();
  }, [items, minItems]);

  if (!group.length) return null;
  // speed = seconds per original item; keeps visual velocity similar regardless of item count.
  const duration = `${Math.max(20, group.length * (speed / 10))}s`;

  return (
    <div className={`marquee ${className}`} data-dir={direction} role={label ? 'region' : undefined} aria-label={label}>
      <div className="marquee-track" style={{ '--marquee-dur': duration }}>
        {[0, 1].map((copy) => (
          <div className="marquee-group" key={copy} aria-hidden={copy === 1 ? 'true' : undefined} inert={copy === 1 ? true : undefined}>
            {group.map((item, i) => (
              <div className="marquee-item" key={i}>{renderItem(item, i % items.length, copy === 1)}</div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export default memo(Marquee);
