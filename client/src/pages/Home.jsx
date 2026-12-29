import { Link } from 'react-router-dom';
import { useApi, useDocumentTitle } from '../lib/hooks.js';
import { useSite } from '../context/SiteContext.jsx';
import Hero from '../components/Hero.jsx';
import Carousel, { CarouselArrows, useCarousel } from '../components/Carousel.jsx';
import Marquee from '../components/Marquee.jsx';
import Img from '../components/Img.jsx';
import { ProjectCard, CollectionCard, CategoryCard, SectionHead } from '../components/Cards.jsx';
import { ArrowRight } from '../components/Icons.jsx';
import ContactForm, { SHOW_CONTACT_FORM } from '../components/ContactForm.jsx';

export default function Home() {
  const { data, error } = useApi('/home');
  const { site } = useSite();
  useDocumentTitle(site.tagline ? `${site.name} | ${site.tagline}` : site.name);

  if (error) return <div className="container empty-state"><h2>We couldn’t load this page</h2><p>{error.message}</p></div>;
  if (!data) return <HomeSkeleton />;
  const { home, featured, latest, categories, collections, clients, testimonials } = data;

  return (
    <>
      <Hero home={home} />
      {featured.length > 0 && <FeaturedSection home={home} projects={featured} />}
      {categories.length > 0 && <CategoriesSection home={home} categories={categories} />}
      {latest.length > 0 && <LatestSection home={home} projects={latest} />}
      {collections.length > 0 && <CollectionsSection home={home} collections={collections} />}
      {clients.length > 0 && <ClientsSection home={home} clients={clients} />}
      {testimonials.length > 0 && <TestimonialsSection home={home} testimonials={testimonials} />}
      <CtaSection cta={home.cta} />
    </>
  );
}

function HomeSkeleton() {
  return (
    <div className="hero" aria-busy="true">
      <div className="hero-copy">
        <div className="skeleton" style={{ height: 80, maxWidth: 760, margin: '0 auto' }} />
        <div className="skeleton" style={{ height: 24, maxWidth: 520, margin: '24px auto 0' }} />
      </div>
      <div className="hero-wall" style={{ overflow: 'hidden' }}>
        {[0, 1, 2].map((r) => (
          <div key={r} style={{ display: 'flex', gap: 'var(--wall-gap)' }}>
            {Array.from({ length: 8 }, (_, i) => <div key={i} className="skeleton" style={{ height: 'var(--wall-row-h)', flex: `0 0 ${[320, 220, 380, 260][i % 4]}px` }} />)}
          </div>
        ))}
      </div>
    </div>
  );
}

function FeaturedSection({ home, projects }) {
  const carousel = useCarousel();
  return (
    <section className="section" aria-labelledby="featured-title">
      <div className="container">
        <SectionHead id="featured-title" title={home.featuredTitle} description={home.featuredDescription}>
          <Link to="/work?sort=featured" className="btn btn-outline btn-sm">View all</Link>
          <CarouselArrows api={carousel.api} label="featured projects" />
        </SectionHead>
        <Carousel carousel={carousel} className="featured-carousel" label="Featured projects" progress>
          {projects.map((p) => <ProjectCard key={p.id} project={p} ratio="16/10" size="large" width={1200} />)}
        </Carousel>
      </div>
    </section>
  );
}

function CategoriesSection({ home, categories }) {
  return (
    <section className="section alt" aria-labelledby="cats-title">
      <div className="container">
        <SectionHead id="cats-title" title={home.categoriesTitle} description={home.categoriesDescription}>
          <Link to="/work" className="link-arrow">Browse all work <ArrowRight size={18} /></Link>
        </SectionHead>
        <div className="cat-grid">
          {categories.slice(0, 8).map((c) => <CategoryCard key={c.id} category={c} />)}
        </div>
      </div>
    </section>
  );
}

function LatestSection({ home, projects }) {
  return (
    <section className="section" aria-labelledby="latest-title">
      <div className="container">
        <SectionHead id="latest-title" title={home.latestTitle}>
          <Link to="/work?sort=latest" className="btn btn-dark btn-sm">Explore all projects <ArrowRight size={16} /></Link>
        </SectionHead>
        <div className="masonry">
          {projects.map((p) => <ProjectCard key={p.id} project={p} width={700} />)}
        </div>
      </div>
    </section>
  );
}

function CollectionsSection({ home, collections }) {
  const carousel = useCarousel();
  return (
    <section className="section alt" aria-labelledby="col-title">
      <div className="container">
        <SectionHead id="col-title" title={home.collectionsTitle} description={home.collectionsDescription}>
          <Link to="/collections" className="btn btn-outline btn-sm">All collections</Link>
          <CarouselArrows api={carousel.api} label="collections" />
        </SectionHead>
        <Carousel carousel={carousel} className="collections-carousel" label="Collections">
          {collections.map((c) => <CollectionCard key={c.id} collection={c} />)}
        </Carousel>
      </div>
    </section>
  );
}

function ClientsSection({ home, clients }) {
  return (
    <section className="section tight" aria-labelledby="clients-title">
      <div className="container">
        <h2 id="clients-title" style={{ textAlign: 'center', fontSize: 'var(--fs-md)', color: 'var(--text-2)', fontWeight: 500, letterSpacing: 0, marginBottom: 'var(--s-8)' }}>{home.clientsTitle}</h2>
      </div>
      <Marquee
        className="clients-strip"
        items={clients}
        speed={30}
        minItems={10}
        renderItem={(c) => {
          const inner = c.logoUrl ? <img src={c.logoUrl} alt={c.name} loading="lazy" /> : c.name;
          return c.url
            ? <a className="client-logo" href={c.url} target="_blank" rel="noopener noreferrer">{inner}</a>
            : <span className="client-logo">{inner}</span>;
        }}
      />
    </section>
  );
}

function TestimonialsSection({ home, testimonials }) {
  const carousel = useCarousel();
  return (
    <section className="section alt" aria-labelledby="t-title">
      <div className="container">
        <SectionHead id="t-title" title={home.testimonialsTitle}>
          <CarouselArrows api={carousel.api} label="testimonials" />
        </SectionHead>
        <Carousel carousel={carousel} className="testimonial-carousel" label="Testimonials">
          {testimonials.map((t) => (
            <figure className="testimonial" key={t.id} style={{ margin: 0 }}>
              <blockquote>“{t.quote}”</blockquote>
              <figcaption>
                {t.imageUrl && <img src={t.imageUrl} alt="" loading="lazy" />}
                <div><strong>{t.author}</strong><span>{[t.role, t.company].filter(Boolean).join(', ')}</span></div>
              </figcaption>
            </figure>
          ))}
        </Carousel>
      </div>
    </section>
  );
}

/** Dark contact panel, with the enquiry form when SHOW_CONTACT_FORM is on (homepage + About page). */
export function CtaSection({ cta }) {
  const { site } = useSite();
  if (!cta?.title) return null;
  return (
    <section className="section" style={{ paddingBottom: 0 }} aria-labelledby="cta-title" id="contact">
      <div className="container">
        <div className={`cta-block ${SHOW_CONTACT_FORM ? 'with-form' : ''}`}>
          {cta.imageUrl && <div className="bg"><Img src={cta.imageUrl} alt="" width={1800} /></div>}
          <div className="cta-copy">
            <span className="cta-eyebrow">Contact us</span>
            <h2 id="cta-title">{cta.title}</h2>
            {cta.text && <p>{cta.text}</p>}
            <ul className="cta-contacts">
              {site.email && <li><span>Email</span><a href={`mailto:${site.email}`}>{site.email}</a></li>}
              {site.phone && <li className="phone-big"><span>Phone</span><a href={`tel:${site.phone.replace(/\s/g, '')}`}>{site.phone}</a></li>}
            </ul>
            <Link to="/work" className="link-arrow cta-work">See our work first <ArrowRight size={16} /></Link>
          </div>
          {SHOW_CONTACT_FORM && <ContactForm compact title={cta.buttonLabel || 'Start a project'} intro="Fill in the form and we’ll get back to you." />}
        </div>
      </div>
    </section>
  );
}
