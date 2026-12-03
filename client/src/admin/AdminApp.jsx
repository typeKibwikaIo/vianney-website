import { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import '../styles/tokens.css';
import '../styles/base.css';
import './admin.css';
import { api, auth } from '../lib/api.js';
import { MenuIcon } from '../components/Icons.jsx';
import { AuthContext, ToastProvider } from './ui.jsx';
import { ProjectEditor, ProjectList } from './Projects.jsx';
import MediaLibraryPage from './MediaLibrary.jsx';
import ResourceManager from './Resources.jsx';
import { HomeSettings, SiteSettings } from './Settings.jsx';
import { Account, Backup, Dashboard, Messages, Users } from './Misc.jsx';

function Login({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try { const r = await api('/auth/login', { method: 'POST', body: { email, password } }); auth.set(r.token); onLogin(r.user); }
    catch (err) { setError(err.message); }
    setBusy(false);
  };
  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={submit}>
        <Link to="/" className="logo"><span className="logo-mark" />Admin</Link>
        <h1>Sign in</h1>
        <p>Manage your portfolio, media and homepage.</p>
        {error && <p className="err-text" role="alert">{error}</p>}
        <div className="f"><label htmlFor="em">Email</label><input id="em" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
        <div className="f"><label htmlFor="pw">Password</label><input id="pw" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
        <button className="btn btn-dark btn-lg" style={{ width: '100%' }} disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </div>
  );
}

export default function AdminApp() {
  const [user, setUser] = useState(undefined);
  const [unread, setUnread] = useState(0);
  const [menu, setMenu] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    if (!auth.token) { setUser(null); return; }
    api('/admin/me').then(setUser).catch(() => { auth.set(null); setUser(null); });
    const onUnauth = () => { auth.set(null); setUser(null); };
    window.addEventListener('cms:unauthorized', onUnauth);
    return () => window.removeEventListener('cms:unauthorized', onUnauth);
  }, []);
  useEffect(() => { document.title = 'Admin'; setMenu(false); }, [pathname]);
  useEffect(() => {
    if (user?.permissions?.includes('messages.read')) api('/admin/stats').then((s) => setUnread(s.unreadMessages)).catch(() => {});
  }, [user, pathname]);

  if (user === undefined) return <div style={{ padding: 40 }}>Loading…</div>;
  if (!user) return <ToastProvider><Login onLogin={setUser} /></ToastProvider>;

  const can = (p) => user.permissions.includes(p);
  const logout = () => { auth.set(null); setUser(null); };

  return (
    <AuthContext.Provider value={{ user }}>
      <ToastProvider>
        <div className="adm">
          <div className="adm-mobilebar">
            <strong>Admin</strong>
            <button className="icon-btn" onClick={() => setMenu((m) => !m)} aria-label="Menu" aria-expanded={menu}><MenuIcon /></button>
          </div>
          <aside className={`adm-side ${menu ? 'open' : ''}`}>
            <Link to="/admin" className="logo"><span className="logo-mark" />Admin</Link>
            <NavLink to="/admin" end>Dashboard</NavLink>
            <span className="group">Portfolio</span>
            <NavLink to="/admin/projects">Projects</NavLink>
            <NavLink to="/admin/media">Media library</NavLink>
            <NavLink to="/admin/collections">Collections</NavLink>
            <NavLink to="/admin/categories">Categories</NavLink>
            <span className="group">Website</span>
            <NavLink to="/admin/home">Homepage</NavLink>
            <NavLink to="/admin/services">Services</NavLink>
            <NavLink to="/admin/clients">Clients</NavLink>
            <NavLink to="/admin/testimonials">Testimonials</NavLink>
            {can('messages.read') && <NavLink to="/admin/messages">Messages {unread > 0 && <span className="badge">{unread}</span>}</NavLink>}
            {(can('settings.manage') || can('users.manage')) && <span className="group">Settings</span>}
            {can('settings.manage') && <NavLink to="/admin/settings">Site settings</NavLink>}
            {can('users.manage') && <NavLink to="/admin/users">Users &amp; roles</NavLink>}
            {can('settings.manage') && <NavLink to="/admin/backup">Backup &amp; publish</NavLink>}
            <a href="/" target="_blank" rel="noreferrer">View website ↗</a>
            <div className="me">
              <strong>{user.name}</strong>{user.role.replace('_', ' ')}
              <div><Link to="/admin/account" style={{ padding: 0, display: 'inline' }}>My account</Link> · <button onClick={logout}>Sign out</button></div>
            </div>
          </aside>
          <main className="adm-main">
            <Routes>
              <Route index element={<Dashboard />} />
              <Route path="projects" element={<ProjectList />} />
              <Route path="projects/:id" element={<ProjectEditor />} />
              <Route path="media" element={<MediaLibraryPage />} />
              <Route path="collections" element={<ResourceManager key="collections" resource="collections" />} />
              <Route path="categories" element={<ResourceManager key="categories" resource="categories" />} />
              <Route path="services" element={<ResourceManager key="services" resource="services" />} />
              <Route path="clients" element={<ResourceManager key="clients" resource="clients" />} />
              <Route path="testimonials" element={<ResourceManager key="testimonials" resource="testimonials" />} />
              <Route path="home" element={<HomeSettings />} />
              <Route path="settings" element={can('settings.manage') ? <SiteSettings /> : <Navigate to="/admin" />} />
              <Route path="users" element={can('users.manage') ? <Users /> : <Navigate to="/admin" />} />
              <Route path="backup" element={can('settings.manage') ? <Backup /> : <Navigate to="/admin" />} />
              <Route path="messages" element={<Messages />} />
              <Route path="account" element={<Account />} />
              <Route path="*" element={<Navigate to="/admin" />} />
            </Routes>
          </main>
        </div>
      </ToastProvider>
    </AuthContext.Provider>
  );
}
