import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useSite } from '../context/SiteContext.jsx';
import { useApi } from '../lib/hooks.js';
import Img from './Img.jsx';
import { ChevronDown, CloseIcon, MenuIcon, SearchIcon } from './Icons.jsx';

export function Logo({ site }) {
  return (
    <Link to="/" className="logo" aria-label={`${site.name || 'Home'} — home`}>
      {site.logoUrl ? <img src={site.logoUrl} alt="" /> : <><span className="logo-mark" aria-hidden="true" />{site.logoText || site.name}</>}
    </Link>
  );
}

function SearchBox({ onDone, autoFocus }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { pathname } = useLocation();
  const [q, setQ] = useState(pathname === '/work' ? params.get('q') || '' : '');
  useEffect(() => { if (pathname === '/work') setQ(params.get('q') || ''); }, [params, pathname]);
  return (
    <form className="header-search" role="search" onSubmit={(e) => {
      e.preventDefault();
      navigate(q.trim() ? `/work?q=${encodeURIComponent(q.trim())}` : '/work');
      onDone?.();
    }}>
      <SearchIcon size={18} />
      <label className="sr-only" htmlFor={autoFocus ? 'm-search' : 'h-search'}>Search our work</label>
      <input id={autoFocus ? 'm-search' : 'h-search'} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search projects, clients, categories…" autoComplete="off" />
    </form>
  );
}

/** Dropdown that stays open while the pointer moves between trigger and panel (shared hover area + close delay). */
function NavDropdown({ label, to, children, id }) {
  const [open, setOpen] = useState(false);
  const timer = useRef(null);
  const wrap = useRef(null);
  const { pathname, search } = useLocation();
  useEffect(() => setOpen(false), [pathname, search]);
  const show = () => { clearTimeout(timer.current); setOpen(true); };
  const hide = () => { clearTimeout(timer.current); timer.current = setTimeout(() => setOpen(false), 160); };
  return (
    <li
      ref={wrap}
      className={`nav-item ${open ? 'is-open' : ''}`}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={(e) => { if (!wrap.current.contains(e.relatedTarget)) hide(); }}
      onKeyDown={(e) => { if (e.key === 'Escape') { setOpen(false); wrap.current.querySelector('.nav-link')?.focus(); } }}
    >
      <NavLink to={to} className="nav-link" aria-haspopup="true" aria-expanded={open} aria-controls={id} end>
        {label} <ChevronDown size={16} />
      </NavLink>
      <div className="dropdown" id={id}>{children}</div>
    </li>
  );
}

export default function Header() {
  const { site, categories } = useSite();
  const { data: collections } = useApi('/collections');
  const [scrolled, setScrolled] = useState(false);
  const [mobile, setMobile] = useState(false);
  const { pathname, search } = useLocation();

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on(); window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => setMobile(false), [pathname, search]);
  useEffect(() => {
    document.body.style.overflow = mobile ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [mobile]);

  const typeActive = (t) => pathname === '/work' && new URLSearchParams(search).get('type') === t;
  const topCats = categories.filter((c) => c.coverUrl).slice(0, 6);

  return (
    <header className={`site-header ${scrolled ? 'is-scrolled' : ''}`}>
      <a href="#main" className="skip-link">Skip to content</a>
      <div className="container inner">
        <Logo site={site} />
        <nav aria-label="Main">
          <ul className="main-nav">
            <li className="nav-item"><NavLink to="/" end className="nav-link">Home</NavLink></li>
            <NavDropdown label="Our Work" to="/work" id="dd-work">
              <div className="dropdown-panel mega">
                <ul className="dropdown-list">
                  <li><Link to="/work">All work</Link></li>
                  {categories.map((c) => <li key={c.id}><Link to={`/work?category=${c.slug}`}>{c.name} <span>{c.projectCount}</span></Link></li>)}
                </ul>
                <div className="mega-tiles">
                  {topCats.map((c) => (
                    <Link key={c.id} to={`/work?category=${c.slug}`} className="mega-tile">
                      <div className="frame">{c.coverUrl && <Img src={c.coverUrl} alt="" width={400} />}</div>
                      <strong>{c.name}</strong>
                    </Link>
                  ))}
                </div>
              </div>
            </NavDropdown>
            <li className="nav-item"><Link to="/work?type=photo" className={`nav-link ${typeActive('photo') ? 'active' : ''}`}>Photography</Link></li>
            <li className="nav-item"><Link to="/work?type=video" className={`nav-link ${typeActive('video') ? 'active' : ''}`}>Videos</Link></li>
            <NavDropdown label="Projects" to="/collections" id="dd-projects">
              <div className="dropdown-panel">
                <ul className="dropdown-list">
                  <li><Link to="/work?type=project">All projects</Link></li>
                  <li><Link to="/work?sort=featured">Featured work</Link></li>
                  <li><Link to="/collections">All collections</Link></li>
                  {(collections || []).slice(0, 6).map((c) => <li key={c.id}><Link to={`/collections/${c.slug}`}>{c.title} <span>{c.projects?.length}</span></Link></li>)}
                </ul>
              </div>
            </NavDropdown>
            <li className="nav-item"><NavLink to="/about" className="nav-link">About Us</NavLink></li>
            <li className="nav-item"><NavLink to="/contact" className="nav-link">Contact</NavLink></li>
          </ul>
        </nav>
        <SearchBox />
        <div className="header-actions">
          <Link to="/contact" className="btn btn-primary btn-sm">Contact us</Link>
          <button className="icon-btn menu-toggle" onClick={() => setMobile((m) => !m)} aria-expanded={mobile} aria-controls="mobile-menu" aria-label={mobile ? 'Close menu' : 'Open menu'}>
            {mobile ? <CloseIcon /> : <MenuIcon />}
          </button>
        </div>
      </div>

      <div id="mobile-menu" className={`mobile-menu ${mobile ? 'is-open' : ''}`} inert={!mobile ? true : undefined}>
        <SearchBox autoFocus onDone={() => setMobile(false)} />
        <nav aria-label="Mobile">
          <Link to="/">Home</Link>
          <details>
            <summary>Our Work <ChevronDown /></summary>
            <div className="sub">
              <Link to="/work">All work</Link>
              {categories.map((c) => <Link key={c.id} to={`/work?category=${c.slug}`}>{c.name}</Link>)}
            </div>
          </details>
          <Link to="/work?type=photo">Photography</Link>
          <Link to="/work?type=video">Videos</Link>
          <Link to="/collections">Projects &amp; collections</Link>
          <Link to="/about">About Us</Link>
          <Link to="/contact">Contact</Link>
        </nav>
        <Link to="/contact" className="btn btn-primary btn-lg">Contact us</Link>
      </div>
    </header>
  );
}
