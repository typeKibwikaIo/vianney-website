import { Link } from 'react-router-dom';
import { useSite } from '../context/SiteContext.jsx';

const isExternal = (url) => /^https?:\/\//.test(url || '');
const SmartLink = ({ to, children }) => isExternal(to)
  ? <a href={to} target="_blank" rel="noopener noreferrer">{children}</a>
  : <Link to={to || '/'}>{children}</Link>;

export default function Footer({ flush = false }) {
  const { site, categories } = useSite();
  const year = new Date().getFullYear();
  return (
    <footer className={`site-footer ${flush ? 'flush' : ''}`}>
      <div className="container">
        <div className="footer-top">
          <div className="footer-brand">
            <Link to="/" className="logo" style={{ color: '#fff' }}>
              {site.logoUrl ? <img src={site.logoUrl} alt={site.name} style={{ filter: 'brightness(0) invert(1)' }} /> : <><span className="logo-mark" aria-hidden="true" />{site.logoText || site.name}</>}
            </Link>
            <p>{site.description}</p>
            {!!site.socials?.length && (
              <div className="socials">
                {site.socials.filter((s) => s.url).map((s) => <a key={s.label} href={s.url} target="_blank" rel="noopener noreferrer">{s.label}</a>)}
              </div>
            )}
          </div>
          <div className="footer-col">
            <h4>Explore</h4>
            <ul>
              <li><Link to="/">Home</Link></li>
              <li><Link to="/work">Our work</Link></li>
              <li><Link to="/work?type=photo">Photography</Link></li>
              <li><Link to="/work?type=video">Videos</Link></li>
              <li><Link to="/collections">Collections</Link></li>
              <li><Link to="/about">About us</Link></li>
              <li><Link to="/contact">Contact</Link></li>
            </ul>
          </div>
          <div className="footer-col">
            <h4>Portfolio</h4>
            <ul>{categories.slice(0, 8).map((c) => <li key={c.id}><Link to={`/work?category=${c.slug}`}>{c.name}</Link></li>)}</ul>
          </div>
          <div className="footer-col">
            <h4>Contact</h4>
            <address>
              {site.email && <a href={`mailto:${site.email}`}>{site.email}</a>}
              {site.phone && <a href={`tel:${site.phone.replace(/\s/g, '')}`}>{site.phone}</a>}
              {site.address && <span style={{ whiteSpace: 'pre-line', color: 'var(--text-inverse-2)' }}>{site.address}</span>}
            </address>
          </div>
        </div>
        <div className="footer-bottom">
          <span>{site.copyright || `© ${year} ${site.name}. All rights reserved.`}</span>
          <nav aria-label="Legal">
            {(site.legal || []).map((l) => <SmartLink key={l.label} to={l.url}>{l.label}</SmartLink>)}
            {site.creditLabel && (site.creditUrl
              ? <a href={site.creditUrl} target="_blank" rel="noopener">{site.creditLabel}</a>
              : <span>{site.creditLabel}</span>)}
          </nav>
        </div>
        <div className="footer-word" aria-hidden="true">{site.logoText || site.name}</div>
      </div>
    </footer>
  );
}
