import { Link, useParams } from 'react-router-dom';
import ContactForm from '../components/ContactForm.jsx';
import { useApi, useDocumentTitle } from '../lib/hooks.js';
import { useSite } from '../context/SiteContext.jsx';
import { CollectionCard, ProjectCard, SectionHead } from '../components/Cards.jsx';
import Img from '../components/Img.jsx';
import Marquee from '../components/Marquee.jsx';
import Carousel, { CarouselArrows, useCarousel } from '../components/Carousel.jsx';
import { ArrowRight } from '../components/Icons.jsx';
import { CtaSection } from './Home.jsx';
import NotFound from './NotFound.jsx';

export function Collections() {
  const { site } = useSite();
  const { data, loading } = useApi('/collections');
  useDocumentTitle('Collections', site.name);
  return (
    <>
      <div className="container page-head">
        <nav className="breadcrumbs" aria-label="Breadcrumb"><Link to="/">Home</Link><span>/</span><span>Collections</span></nav>
        <h1>Collections</h1>
        <p>Curated sets of our work, grouped by theme, industry and format.</p>
      </div>
      <div className="container" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 400px), 1fr))', gap: 'var(--s-10) var(--s-6)' }}>
        {loading && !data && Array.from({ length: 3 }, (_, i) => <div key={i} className="skeleton" style={{ aspectRatio: '16/11' }} />)}
        {(data || []).map((c) => <CollectionCard key={c.id} collection={c} />)}
      </div>
    </>
  );
}

export function Collection() {
  const { slug } = useParams();
  const { site } = useSite();
  const { data, error } = useApi(`/collections/${slug}`);
  useDocumentTitle(data?.title, site.name);
  if (error?.status === 404) return <NotFound />;
  if (!data) return <div className="container page-head"><div className="skeleton" style={{ height: 60, maxWidth: 500 }} /></div>;
  return (
    <>
      <div className="container page-head">
        <nav className="breadcrumbs" aria-label="Breadcrumb"><Link to="/">Home</Link><span>/</span><Link to="/collections">Collections</Link><span>/</span><span>{data.title}</span></nav>
        <h1>{data.title}</h1>
        {data.description && <p>{data.description}</p>}
        <p style={{ fontSize: 'var(--fs-sm)', color: 'var(--text-3)' }}>{data.projects.length} projects</p>
      </div>
      {data.coverUrl && <div className="container" style={{ marginBottom: 'var(--s-10)' }}><div className="frame about-hero-img"><Img src={data.coverUrl} alt="" width={2000} eager /></div></div>}
      <div className="container">
        {data.projects.length ? <div className="masonry">{data.projects.map((p) => <ProjectCard key={p.id} project={p} width={700} />)}</div>
          : <div className="empty-state"><h2>This collection is empty</h2></div>}
      </div>
    </>
  );
}

export function About() {
  const { site } = useSite();
  const { data } = useApi('/about');
  const tcar = useCarousel();
  useDocumentTitle('About us', site.name);
  if (!data) return <div className="container page-head"><div className="skeleton" style={{ height: 60, maxWidth: 500 }} /></div>;
  const { page, about, services, clients, testimonials } = data;
  return (
    <>
      <div className="container page-head">
        <nav className="breadcrumbs" aria-label="Breadcrumb"><Link to="/">Home</Link><span>/</span><span>About us</span></nav>
        <h1 style={{ maxWidth: 900 }}>{page.title}</h1>
        {page.intro && <p>{page.intro}</p>}
      </div>
      {page.imageUrl && <div className="container"><div className="frame about-hero-img"><Img src={page.imageUrl} alt="" width={2000} eager /></div></div>}
      <section className="section">
        <div className="container about-body">
          <h2>{about.title}</h2>
          <div>
            <p className="text">{page.body}</p>
            {!!about.points?.length && <div className="about-points">{about.points.map((p, i) => <div key={i}><h3>{p.title}</h3><p>{p.text}</p></div>)}</div>}
            {!!about.stats?.length && <div className="stats">{about.stats.map((s, i) => <div key={i}><strong>{s.value}</strong><span>{s.label}</span></div>)}</div>}
          </div>
        </div>
      </section>
      {services.length > 0 && (
        <section className="section alt">
          <div className="container">
            <SectionHead title="What we do" />
            <div className="services-grid">
              {services.map((s) => (
                <div key={s.id} className="service-card">
                  {s.imageUrl && <div className="frame"><Img src={s.imageUrl} alt="" width={700} /></div>}
                  <div className="body"><h3>{s.title}</h3><p>{s.description}</p>{s.link && <Link to={s.link} className="link-arrow">See work <ArrowRight size={16} /></Link>}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
      {clients.length > 0 && (
        <section className="section tight">
          <Marquee className="clients-strip" items={clients} speed={30} renderItem={(c) => <span className="client-logo">{c.logoUrl ? <img src={c.logoUrl} alt={c.name} /> : c.name}</span>} />
        </section>
      )}
      {testimonials.length > 0 && (
        <section className="section alt">
          <div className="container">
            <SectionHead title="Kind words"><CarouselArrows api={tcar.api} label="testimonials" /></SectionHead>
            <Carousel carousel={tcar} className="testimonial-carousel" label="Testimonials">
              {testimonials.map((t) => (
                <figure className="testimonial" key={t.id} style={{ margin: 0 }}>
                  <blockquote>“{t.quote}”</blockquote>
                  <figcaption><div><strong>{t.author}</strong><span>{[t.role, t.company].filter(Boolean).join(', ')}</span></div></figcaption>
                </figure>
              ))}
            </Carousel>
          </div>
        </section>
      )}
      <div id="privacy" />
      <div id="terms" />
      <CtaSection cta={{ title: 'Let’s make something together.', text: 'Tell us about your project.', buttonLabel: 'Contact us', buttonUrl: '/contact' }} />
    </>
  );
}

export function Contact() {
  const { site } = useSite();
  useDocumentTitle('Contact', site.name);
  return (
    <>
      <div className="container page-head">
        <nav className="breadcrumbs" aria-label="Breadcrumb"><Link to="/">Home</Link><span>/</span><span>Contact</span></nav>
        <h1>Let’s work together</h1>
        <p>Tell us about your project, timeline and budget. We usually reply within one working day.</p>
      </div>
      <div className="container contact-grid" style={{ paddingBottom: 'var(--s-8)' }}>
        <div className="contact-info">
          {site.email && <div className="item"><span>Email</span><a href={`mailto:${site.email}`} className="link-underline">{site.email}</a></div>}
          {site.phone && <div className="item"><span>Phone</span><a href={`tel:${site.phone.replace(/\s/g, '')}`}>{site.phone}</a></div>}
          {site.address && <div className="item"><span>Studio</span><p style={{ whiteSpace: 'pre-line' }}>{site.address}</p></div>}
          {!!site.socials?.length && <div className="item"><span>Follow</span><div className="socials" style={{ marginTop: 8 }}>{site.socials.map((s) => <a key={s.label} href={s.url} target="_blank" rel="noopener noreferrer" style={{ borderColor: 'var(--border-strong)' }}>{s.label}</a>)}</div></div>}
        </div>
        <ContactForm id="contact-form" />
      </div>
    </>
  );
}
