import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useDocumentTitle } from '../lib/hooks.js';
import { useSite } from '../context/SiteContext.jsx';
import { ProjectCard } from '../components/Cards.jsx';
import { CloseIcon, SearchIcon } from '../components/Icons.jsx';

const TYPES = [
  { value: '', label: 'All' },
  { value: 'photo', label: 'Photography' },
  { value: 'video', label: 'Videos' },
  { value: 'project', label: 'Projects' },
];
const SORTS = [
  { value: 'latest', label: 'Latest' },
  { value: 'oldest', label: 'Oldest' },
  { value: 'featured', label: 'Featured' },
  { value: 'alphabetical', label: 'A–Z' },
];
const PAGE_SIZE = 16;

export default function Work() {
  const { site, categories } = useSite();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const category = params.get('category') || '';
  const type = params.get('type') || '';
  const year = params.get('year') || '';
  const sort = params.get('sort') || 'latest';

  const [draft, setDraft] = useState(q);
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [years, setYears] = useState([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => setDraft(q), [q]);

  const activeCat = categories.find((c) => c.slug === category);
  const typeLabel = TYPES.find((t) => t.value === type)?.label;
  const heading = activeCat?.name || (type ? typeLabel : 'Our work');
  useDocumentTitle(q ? `“${q}” — ${heading}` : heading, site.name);

  const filterKey = `${q}|${category}|${type}|${year}|${sort}`;
  useEffect(() => { setPage(1); }, [filterKey]);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true); setError(null);
    const qs = new URLSearchParams({ sort, page: String(page), limit: String(PAGE_SIZE) });
    if (q) qs.set('q', q); if (category) qs.set('category', category); if (type) qs.set('type', type); if (year) qs.set('year', year);
    api(`/projects?${qs}`, { signal: ctrl.signal })
      .then((d) => {
        setItems((prev) => (page === 1 ? d.items : [...prev, ...d.items]));
        setTotal(d.total); setYears(d.years || []); setLoading(false);
      })
      .catch((e) => { if (e.name !== 'AbortError') { setError(e); setLoading(false); } });
    return () => ctrl.abort();
  }, [filterKey, page]); // eslint-disable-line react-hooks/exhaustive-deps

  const update = (patch) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) { if (v) next.set(k, v); else next.delete(k); }
    if (next.get('sort') === 'latest') next.delete('sort');
    setParams(next, { replace: false });
  };

  const description = useMemo(() => {
    if (activeCat?.description) return activeCat.description;
    if (type === 'photo') return 'Editorial, commercial and portrait photography.';
    if (type === 'video') return 'Brand films, commercials, documentaries and more.';
    return 'Browse our photography, films and projects. Search by project, client, category or keyword.';
  }, [activeCat, type]);

  const hasFilters = q || category || type || year;

  return (
    <>
      <div className="container page-head">
        <nav className="breadcrumbs" aria-label="Breadcrumb"><Link to="/">Home</Link><span>/</span>{activeCat || type ? <Link to="/work">Our work</Link> : <span>Our work</span>}{(activeCat || type) && <><span>/</span><span>{heading}</span></>}</nav>
        <h1>{heading}</h1>
        <p>{description}</p>
        <form className="big-search" role="search" onSubmit={(e) => { e.preventDefault(); update({ q: draft.trim() }); }}>
          <SearchIcon size={22} />
          <label htmlFor="work-search" className="sr-only">Search projects</label>
          <input id="work-search" type="search" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Search by project, client, category or keyword" />
          {draft && <button type="button" className="clear" onClick={() => { setDraft(''); update({ q: '' }); }} aria-label="Clear search"><CloseIcon size={16} /></button>}
          <button className="btn btn-dark" type="submit">Search</button>
        </form>
        <div className="type-tabs" role="tablist" aria-label="Media type">
          {TYPES.map((t) => (
            <button key={t.value} role="tab" aria-selected={type === t.value} onClick={() => update({ type: t.value })}>{t.label}</button>
          ))}
        </div>
      </div>

      <div className="browse-bar">
        <div className="container inner">
          <div className="chips" role="group" aria-label="Categories">
            <button className={`pill ${!category ? 'is-active' : ''}`} onClick={() => update({ category: '' })} aria-pressed={!category}>All categories</button>
            {categories.map((c) => (
              <button key={c.id} className={`pill ${category === c.slug ? 'is-active' : ''}`} onClick={() => update({ category: category === c.slug ? '' : c.slug })} aria-pressed={category === c.slug}>
                {c.name} <span className="count">{c.projectCount}</span>
              </button>
            ))}
          </div>
          <div className="browse-controls">
            <label className="sr-only" htmlFor="year">Year</label>
            <select id="year" className="select" value={year} onChange={(e) => update({ year: e.target.value })}>
              <option value="">Any year</option>
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            <label className="sr-only" htmlFor="sort">Sort by</label>
            <select id="sort" className="select" value={sort} onChange={(e) => update({ sort: e.target.value })}>
              {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </div>
        </div>
      </div>

      <div className="container" style={{ paddingBottom: 'var(--s-8)' }}>
        <div className="results-meta" aria-live="polite">
          <span>{loading && page === 1 ? 'Loading…' : `${total} ${total === 1 ? 'result' : 'results'}${q ? ` for “${q}”` : ''}`}</span>
          {hasFilters && <button className="link-underline" onClick={() => setParams(new URLSearchParams())}>Clear all filters</button>}
        </div>

        {error && <div className="empty-state"><h2>Something went wrong</h2><p>{error.message}</p></div>}

        {!error && !loading && items.length === 0 && (
          <div className="empty-state">
            <h2>No projects found</h2>
            <p>Try a different search term or remove some filters.</p>
            <button className="btn btn-dark" onClick={() => setParams(new URLSearchParams())}>Reset filters</button>
          </div>
        )}

        {loading && page === 1 && items.length === 0 ? (
          <div className="masonry">{Array.from({ length: 8 }, (_, i) => <div key={i} className="skeleton" style={{ aspectRatio: ['4/3', '3/4', '1/1', '16/9'][i % 4] }} />)}</div>
        ) : (
          <div className="masonry" style={{ opacity: loading && page === 1 ? 0.5 : 1, transition: 'opacity var(--dur)' }}>
            {items.map((p) => <ProjectCard key={p.id} project={p} width={700} />)}
          </div>
        )}

        {items.length < total && (
          <div className="load-more">
            <button className="btn btn-outline btn-lg" onClick={() => setPage((n) => n + 1)} disabled={loading}>
              {loading ? 'Loading…' : `Load more (${total - items.length} remaining)`}
            </button>
          </div>
        )}
      </div>
    </>
  );
}
