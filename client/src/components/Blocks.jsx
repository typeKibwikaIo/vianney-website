import { useViewer } from '../context/ViewerContext.jsx';
import MediaTile from './MediaTile.jsx';
import VideoPlayer from './VideoPlayer.jsx';
import Img from './Img.jsx';
import Carousel, { CarouselArrows, useCarousel } from './Carousel.jsx';

/** Renders a project's ordered content blocks. `allMedia` is the project's full media list (for viewer navigation). */
export default function Blocks({ blocks = [], allMedia = [] }) {
  const { open } = useViewer();
  const openAt = (item) => open(allMedia, Math.max(0, allMedia.indexOf(item)));

  return (
    <div className="blocks">
      {blocks.map((b) => {
        switch (b.type) {
          case 'heading':
            return <h2 key={b.id} className="block-heading">{b.text}</h2>;
          case 'text':
            return <p key={b.id} className="block-text">{b.text}</p>;
          case 'image':
            return b.media?.url ? (
              <figure key={b.id} className="block-figure">
                <button type="button" style={{ display: 'block', width: '100%' }} onClick={() => openAt(b.media)} aria-label={`View image${b.media.alt ? `: ${b.media.alt}` : ''}`}>
                  <div className="frame" style={{ aspectRatio: b.ratio || '16/9' }}><Img src={b.media.url} alt={b.media.alt || ''} width={2000} /></div>
                </button>
                {b.media.caption && <figcaption>{b.media.caption}</figcaption>}
              </figure>
            ) : null;
          case 'video':
            return b.media?.url ? (
              <figure key={b.id} className="block-figure">
                <VideoPlayer src={b.media.url} poster={b.media.poster} title={b.media.caption || 'Project video'} />
                {b.media.caption && <figcaption>{b.media.caption}</figcaption>}
              </figure>
            ) : null;
          case 'two_images':
            return (
              <div key={b.id} className="block-two">
                {(b.items || []).slice(0, 2).map((m, i) => (
                  <figure key={i} className="block-figure">
                    <MediaTile item={m} ratio={i === 0 ? '4/5' : '4/5'} width={1000} onOpen={() => openAt(m)} badge="center" />
                    {m.caption && <figcaption>{m.caption}</figcaption>}
                  </figure>
                ))}
              </div>
            );
          case 'gallery':
          case 'video_gallery':
            return (
              <div key={b.id} className="block-gallery">
                {(b.items || []).map((m, i) => <MediaTile key={i} item={m} ratio={b.type === 'video_gallery' ? '16/9' : '1/1'} width={700} onOpen={() => openAt(m)} badge={m.type === 'video' ? 'center' : 'corner'} />)}
              </div>
            );
          case 'carousel':
            return <MixedCarousel key={b.id} block={b} onOpen={openAt} />;
          case 'image_text':
            return (
              <div key={b.id} className={`block-image-text ${b.align === 'left' ? 'left' : ''}`}>
                <div className="media">{b.media?.url && <MediaTile item={b.media} ratio="4/3" width={1200} onOpen={() => openAt(b.media)} badge="center" />}</div>
                <div>
                  {b.heading && <h3>{b.heading}</h3>}
                  {b.text && <p>{b.text}</p>}
                </div>
              </div>
            );
          default:
            return null;
        }
      })}
    </div>
  );
}

function MixedCarousel({ block, onOpen }) {
  const carousel = useCarousel({ dragFree: true });
  const items = (block.items || []).filter((m) => m?.url);
  if (!items.length) return null;
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--s-4)', gap: 'var(--s-4)' }}>
        {block.heading ? <h3 style={{ fontSize: 'var(--fs-lg)' }}>{block.heading}</h3> : <span />}
        <CarouselArrows api={carousel.api} label="media" />
      </div>
      <Carousel carousel={carousel} className="mixed-carousel" label={block.heading || 'Media carousel'}>
        {items.map((m, i) => (
          <MediaTile key={i} item={m} ratio={m.type === 'video' ? '16/9' : (m.ratio || ['4/5', '3/2', '1/1'][i % 3])} width={900} onOpen={() => onOpen(m)} badge="center" />
        ))}
      </Carousel>
    </div>
  );
}
