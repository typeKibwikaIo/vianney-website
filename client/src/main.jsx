import { StrictMode, Suspense, lazy, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import './styles/tokens.css';
import './styles/base.css';
import './styles/site.css';
import { SiteProvider } from './context/SiteContext.jsx';
import { ViewerProvider } from './context/ViewerContext.jsx';
import Header from './components/Header.jsx';
import Footer from './components/Footer.jsx';
import Home from './pages/Home.jsx';
import Work from './pages/Work.jsx';
import Project from './pages/Project.jsx';
import { About, Collection, Collections, Contact } from './pages/Pages.jsx';
import NotFound from './pages/NotFound.jsx';
import { ADMIN_ENABLED } from './lib/config.js';
import { hideSplash } from './lib/splash.js';

const AdminApp = ADMIN_ENABLED ? lazy(() => import('./admin/AdminApp.jsx')) : null;

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

function PublicLayout() {
  return (
    <SiteProvider>
      <ViewerProvider>
        <Header />
        <main id="main"><Outlet /></main>
        <Footer />
      </ViewerProvider>
    </SiteProvider>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        {ADMIN_ENABLED && <Route path="/admin/*" element={<Suspense fallback={<div style={{ padding: 40 }}>Loading admin…</div>}><AdminApp /></Suspense>} />}
        <Route element={<PublicLayout />}>
          <Route index element={<Home />} />
          <Route path="work" element={<Work />} />
          <Route path="work/:slug" element={<Project />} />
          <Route path="collections" element={<Collections />} />
          <Route path="collections/:slug" element={<Collection />} />
          <Route path="about" element={<About />} />
          <Route path="contact" element={<Contact />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);

hideSplash();
