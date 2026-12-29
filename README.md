# Portfolio website + admin CMS

React (Vite) website with an admin dashboard at `/admin`. **There is no backend.** Everything runs in the browser:

- Content (projects, homepage, settings, users, messages) is saved in the browser's `localStorage`.
- Uploaded images and videos are saved in the browser's IndexedDB. Images are optimised to WebP in the browser.
- `client/src/lib/local/server.js` answers the API paths that pages and admin screens call (`api('/projects')`), so a real backend can be added later by changing only `client/src/lib/api.js`.

## Run it
```bash
npm run install:all     # installs the client dependencies
npm run dev             # http://localhost:5173
```
- **Admin:** http://localhost:5173/admin
- **Login:** `admin@example.com` / `ChangeMe123!` (change it under *My account*)
- The admin only exists in `npm run dev`. It is left out of the public build, so `/admin` on the live site shows "page not found". To include it, build with `VITE_ENABLE_ADMIN=true`.

## Build and host
```bash
npm run build           # static site in client/dist
npm start               # preview the build on http://localhost:4173
```
Upload `client/dist` to any static host (Netlify, Vercel, Cloudflare Pages, cPanel…). Configure the host to send unknown paths to `index.html`, so that `/work/...` links work after a page reload.

### Security
- The build adds a Content Security Policy (`client/vite.config.js`) that lists the outside services the site may use. Add new ones there.
- Security headers are in `client/public/_headers` (Netlify, Cloudflare Pages) and `client/public/.htaccess` (cPanel/Apache). Other hosts, such as Vercel, need the same headers in their own settings.
- Serve the site over HTTPS.

## How admin changes reach visitors
Admin changes are saved **only in the browser where they were made**. To publish them:

1. In the admin, open **Backup & publish** and click **Download backup**. You get a `content.json` file.
2. Put `content.json` in `client/public/`, then run `npm run build` and upload the site again.
3. Every visitor's browser now loads that content. The backup never includes users or messages.

If `client/public/content.json` does not exist, the built-in content (`client/src/lib/local/seed.js`) is used. Its 4K photos (with smaller sizes for fast loading) and web-sized videos are in `client/public/media/`; the full-size originals in `client/src/assets/` are not part of the build.
**Discard local changes** on the same page returns a browser to the published content.

## Limits without a backend
- **Contact form:** messages are stored only in the visitor's own browser. To receive them, create a free form on Formspree (or a similar service) and paste its endpoint in *Site settings → Contact form delivery URL*. The site then also sends each message there.
- **Admin login:** it is checked in the browser, so it is not real protection. That is why the admin is left out of the public build.
- **Storage:** browsers allow a few MB for content and more for files. For long videos, host them on YouTube or Vimeo and paste the link. Both work anywhere a video is accepted.

## Demo content
Demo images come from picsum.photos and demo videos from public sample clips. Replace them in the admin.

## What the admin can manage
| Section | What it controls |
|---|---|
| Projects | Create, edit, publish and draft projects, schedule a publication date, feature projects, drag to reorder. Each project page is built from ordered blocks: heading, text, full-width image or video, two images, image gallery, video gallery, mixed media carousel, image with text. |
| Media library | Drag-and-drop multi-upload with progress. Images are converted to WebP (large and 640px versions). A poster is generated automatically from each video. You can also edit alt text and captions, replace a file everywhere it is used, or delete it. |
| Collections | Themed sets of projects in a chosen order, with a "feature on homepage" option. |
| Categories | Name, description, cover image and order. |
| Homepage | Hero text and buttons, the 3-row moving image wall, featured projects, section titles, the About block, the contact call-to-action and the About page. |
| Services / Clients / Testimonials | Cards, logo strip and quotes. The testimonials section is hidden while the list is empty. |
| Messages | Enquiries sent through the contact form from this browser. |
| Site settings | Name, logo, accent colour, contact details, contact form delivery URL, social links, legal links, copyright, developer credit. |
| Users & roles | Super Admin, Administrator, Editor, Contributor. Contributors can only create and edit their own drafts. |
| Backup & publish | Download or restore all content, or discard this browser's changes. |

## Structure
```
client/src/
  lib/api.js          the data API used by every page (calls lib/local)
  lib/local/          in-browser "backend": server.js (routes), store.js (saving, publish/backup),
                      files.js (IndexedDB uploads, image optimisation), seed.js (demo content)
  styles/tokens.css   design tokens (colours, type scale, spacing, radii, motion)
  components/         Header, Footer, Hero, Marquee, Carousel (Embla), MediaTile, VideoPlayer, Blocks, Cards, ContactForm
  context/            Site data, media viewer (lightbox + video player)
  pages/              Home, Work (browse/search/filter), Project, Collections, About, Contact
  admin/              CMS dashboard
```
