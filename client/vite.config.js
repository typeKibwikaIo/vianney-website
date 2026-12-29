import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Content Security Policy for the built site: only our own scripts run, and only the services below can be used.
 * If the contact form is turned back on with another delivery service than Formspree, add its address to connect-src.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: https:",
  "connect-src 'self' blob: data: https://formspree.io",
  'frame-src https://www.youtube-nocookie.com https://player.vimeo.com',
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

const csp = {
  name: 'csp',
  apply: 'build', // the dev server needs inline scripts
  transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' }],
};

/** Blocks of the loading screen logo (14 x 5), bottom row first, slightly shuffled. Styles are in index.html. */
const splash = {
  name: 'splash',
  transformIndexHtml: (html) => html.replace('<!--splash-blocks-->', Array.from({ length: 70 }, (_, i) => {
    const x = i % 14; const y = Math.floor(i / 14);
    const delay = (4 - y) * 170 + ((i * 37) % 11) * 28;
    return `<i style="--x:${x};--y:${y};--d:${delay}ms"></i>`;
  }).join('')),
};

// Front-end only: no API server. Content is stored in the browser (see src/lib/local/).
export default defineConfig({
  plugins: [react(), splash, csp],
  server: { port: 5173 },
  preview: { port: 4173 },
});
