import { createContext, useContext, useEffect } from 'react';
import { useApi } from '../lib/hooks.js';

const SiteContext = createContext({ site: {}, categories: [] });

export function SiteProvider({ children }) {
  const { data } = useApi('/site');
  const site = data?.site || { name: '', logoText: '' };
  const categories = data?.categories || [];

  useEffect(() => {
    if (site.accent) document.documentElement.style.setProperty('--accent', site.accent);
  }, [site.accent]);

  return <SiteContext.Provider value={{ site, categories, loaded: !!data }}>{children}</SiteContext.Provider>;
}

export const useSite = () => useContext(SiteContext);
