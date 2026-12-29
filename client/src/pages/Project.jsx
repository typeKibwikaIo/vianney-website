import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useApi, useDocumentTitle } from '../lib/hooks.js';
import { useSite } from '../context/SiteContext.jsx';
import { projectMediaItems, ratioValue } from '../lib/media.js';
import Blocks from '../components/Blocks.jsx';
import VideoPlayer from '../components/VideoPlayer.jsx';
import Img from '../components/Img.jsx';
import Carousel, { CarouselArrows, useCarousel } from '../components/Carousel.jsx';
import { ProjectCard, SectionHead } from '../components/Cards.jsx';
import NotFound from './NotFound.jsx';

const TYPE_LABEL = { photo: 'Photography', video: 'Video', project: 'Project' };

export default function Project() {
  const { slug } = useParams();
  const { site } = useSite();
  const { data, error, loading } = useApi(`/projects/${slug}`);
  const project = data?.project;
  useDocumentTitle(project?.title, site.name);
  const allMedia = useMemo(() => (project ? projectMediaItems(project) : []), [project]);
  const related = useCarousel();
  const [copied, setCopied] = useState(false);

  if (error?.status === 404) return <NotFound />;
  if (error) return <div className="container empty-state"><h2>Couldn’t load this project</h2><p>{error.message}</p></div>;
  if (loading || !project) {
    return (
      <div className="container project-hero" aria-busy="true">
        <div className="skeleton" style={{ height: 64, maxWidth: 700 }} />
        <div className="skeleton" style={{ aspectRatio: '16/9', marginTop: 40, borderRadius: 'var(--r-xl)' }} />
      </div>
    );
  }

  const portrait = ratioValue(project.coverRatio) < 1;

  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: project.title, url: window.location.href });
      else { await navigator.clipboard.writeText(window.location.href); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    } catch { /* cancelled */ }
  };

  return (
    <article>
      <header className="container project-hero">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <Link to="/">Home</Link><span>/</span><Link to="/work">Our work</Link>
          {project.category && <><span>/</span><Link to={`/work?category=${project.category.slug}`}>{project.category.name}</Link></>}
        </nav>
        <h1>{project.title}</h1>
        {project.summary && <p className="summary">{project.summary}</p>}
        <dl className="project-meta">
          {project.category && <div><dt>Category</dt><dd><Link to={`/work?category=${project.category.slug}`} className="link-underline">{project.category.name}</Link></dd></div>}
          <div><dt>Type</dt><dd>{TYPE_LABEL[project.mediaType]}</dd></div>
          {project.client && <div><dt>Client</dt><dd>{project.client}</dd></div>}
          {project.year && <div><dt>Year</dt><dd>{project.year}</dd></div>}
        </dl>
      </header>

      <div className={`container project-cover ${portrait ? 'is-portrait' : ''}`}>
        {project.coverVideoUrl
          ? <VideoPlayer src={project.coverVideoUrl} poster={project.coverUrl} title={project.title} ratio={portrait ? '9/16' : '16/9'} className="cover-player" />
          : project.coverUrl && <div className="frame" style={{ aspectRatio: portrait ? project.coverRatio : '16/9' }}><Img src={project.coverUrl} alt={project.title} width={2000} eager /></div>}
      </div>

      <div className="container">
        <div className="project-body">
          <div>
            {project.description && <p className="project-intro">{project.description}</p>}
          </div>
          <aside className="credits" aria-labelledby="credits-title">
            <h2 id="credits-title">Project details</h2>
            <ul>
              {project.client && <li><span>Client</span><strong>{project.client}</strong></li>}
              {project.year && <li><span>Year</span><strong>{project.year}</strong></li>}
              {(project.credits || []).filter((c) => c.name).map((c, i) => <li key={i}><span>{c.role}</span><strong>{c.name}</strong></li>)}
            </ul>
            <div className="share">
              <button className="btn btn-outline btn-sm" onClick={share}>{copied ? 'Link copied' : 'Share project'}</button>
              <Link to="/contact" className="btn btn-dark btn-sm">Start a project</Link>
            </div>
          </aside>
        </div>
        <Blocks blocks={project.blocks} allMedia={allMedia} />
      </div>

      {data.related?.length > 0 && (
        <section className="section" aria-labelledby="related-title">
          <div className="container">
            <SectionHead id="related-title" title="Related projects">
              <CarouselArrows api={related.api} label="related projects" />
            </SectionHead>
            <Carousel carousel={related} className="featured-carousel" label="Related projects">
              {data.related.map((p) => <ProjectCard key={p.id} project={p} ratio="4/3" />)}
            </Carousel>
          </div>
        </section>
      )}
    </article>
  );
}
