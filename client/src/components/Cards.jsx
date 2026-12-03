import { Link } from 'react-router-dom';
import Img from './Img.jsx';
import { ArrowRight, ArrowUpRight, PlayIcon } from './Icons.jsx';
import { useRef, useState } from 'react';

const TYPE_LABEL = { photo: 'Photography', video: 'Video', project: 'Project' };

/** Project card: cover (with silent hover preview for video covers), title, category, year. */
export function ProjectCard({ project, ratio, size = '', overlay = false, width = 900 }) {
  const [preview, setPreview] = useState(false);
  const timer = useRef(null);
  const hasVideo = !!project.coverVideoUrl && !/youtu|vimeo/.test(project.coverVideoUrl);
  const enter = () => {
    if (!hasVideo || window.matchMedia('(hover: none), (prefers-reduced-motion: reduce)').matches) return;
    timer.current = setTimeout(() => setPreview(true), 200);
  };
  const leave = () => { clearTimeout(timer.current); setPreview(false); };
  return (
    <Link
      to={`/work/${project.slug}`}
      className={`project-card ${size} ${overlay ? 'overlay' : ''}`}
      style={{ '--ratio': ratio || project.coverRatio || '4/3' }}
      onMouseEnter={enter} onMouseLeave={leave} onFocus={enter} onBlur={leave}
      draggable="false"
    >
      <div className="frame">
        <Img src={project.coverUrl} alt="" width={width} />
        {preview && <video className="preview is-playing" src={project.coverVideoUrl} muted autoPlay loop playsInline style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} aria-hidden="true" />}
        {(project.mediaType === 'video' || project.coverVideoUrl) && <span className="play-badge"><PlayIcon size={12} /> Video</span>}
        <span className="explore">Explore <ArrowUpRight size={16} /></span>
      </div>
      <div className="meta">
        <div>
          <h3>{project.title}</h3>
          <p className="sub">{project.category?.name || TYPE_LABEL[project.mediaType]}{project.client ? ` · ${project.client}` : ''}</p>
        </div>
        {project.year && <span className="year">{project.year}</span>}
      </div>
    </Link>
  );
}

export function CollectionCard({ collection }) {
  const previews = (collection.projects || []).slice(0, 3);
  const cover = collection.coverUrl;
  const tiles = cover ? [{ coverUrl: cover, id: 'c' }, ...previews.slice(0, 2)] : previews;
  return (
    <Link to={`/collections/${collection.slug}`} className="collection-card" draggable="false">
      <div className="collection-mosaic">
        {[0, 1, 2].map((i) => (
          <div className="frame" key={i}>{tiles[i] && <Img src={tiles[i].coverUrl} alt="" width={i === 0 ? 900 : 500} />}</div>
        ))}
      </div>
      <div className="body">
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'baseline' }}>
          <h3>{collection.title}</h3>
          <span className="count">{collection.projects?.length || 0} projects</span>
        </div>
        {collection.description && <p>{collection.description}</p>}
        <span className="link-arrow">Explore collection <ArrowRight size={16} /></span>
      </div>
    </Link>
  );
}

export function CategoryCard({ category }) {
  return (
    <Link to={`/work?category=${category.slug}`} className="cat-card">
      {category.coverUrl && <Img src={category.coverUrl} alt="" width={800} />}
      <div className="label">
        <div>
          <h3>{category.name}</h3>
          <span className="count">{category.projectCount} {category.projectCount === 1 ? 'project' : 'projects'}</span>
        </div>
        <span className="go" aria-hidden="true"><ArrowUpRight size={18} /></span>
      </div>
    </Link>
  );
}

export function SectionHead({ title, description, children, id }) {
  return (
    <div className="section-head">
      <div>
        <h2 id={id}>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {children && <div className="actions">{children}</div>}
    </div>
  );
}
