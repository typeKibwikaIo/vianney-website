import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="not-found">
      <h1>404</h1>
      <p>We couldn’t find that page. It may have moved or been unpublished.</p>
      <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
        <Link to="/" className="btn btn-dark">Back home</Link>
        <Link to="/work" className="btn btn-outline">Browse our work</Link>
      </div>
    </div>
  );
}
