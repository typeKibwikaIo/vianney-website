# Portfolio website + admin CMS

React (Vite) front end, Express + SQLite back end, with an admin dashboard at `/admin`.

## Requirements
Node.js 22.13 or newer. The project uses the built-in `node:sqlite`, so there is no database server to install.

## First run
```bash
npm run install:all     # installs root, server and client dependencies
npm run dev             # API on :4000, website on http://localhost:5173
```
On first start the server creates a Super Admin account and loads demo content:

- **Admin:** http://localhost:5173/admin
- **Login:** `admin@example.com` / `ChangeMe123!` (change it under *My account*)

Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` before the first start to choose different credentials.

## Production
```bash
npm run build           # builds the React app into client/dist
npm start               # Express serves the site, the API and the uploads on PORT (default 4000)
```
Set `JWT_SECRET` in production. If it is not set, a secret is generated and stored in `server/data/.jwt-secret`.

Back up `server/data/` (the database) and `server/uploads/` (media files).

## Demo content
Demo images come from picsum.photos and demo videos from public sample clips. Replace them in the admin.
`npm run seed` wipes all content and reloads the demo content. User accounts are kept.

## What the admin can manage
| Section | What it controls |
|---|---|
| Projects | Create, edit, publish and draft projects, schedule a publication date, feature projects, drag to reorder. Each project page is built from ordered blocks: heading, text, full-width image or video, two images, image gallery, video gallery, mixed media carousel, image with text. |
| Media library | Drag-and-drop multi-upload with progress. Images are converted to WebP (large and 640px versions). A poster is generated automatically from each video. You can also edit alt text and captions, replace a file everywhere it is used, or delete it. |
| Collections | Themed sets of projects in a chosen order, with a "feature on homepage" option. |
| Categories | Name, description, cover image and order. |
| Homepage | Hero text and buttons, the 3-row moving image wall, featured projects, section titles, the About block, the contact call-to-action and the About page. |
| Services / Clients / Testimonials | Cards, logo strip and quotes. The testimonials section is hidden while the list is empty. |
| Messages | Enquiries sent through the contact form. |
| Site settings | Name, logo, accent colour, contact details, social links, legal links, copyright. |
| Users & roles | Super Admin, Administrator, Editor, Contributor. Contributors can only create and edit their own drafts. |

YouTube and Vimeo links can be used anywhere a video is accepted.

## Large video files
Uploads go to `server/uploads/` and are served with HTTP range requests, which is fine for moderate use.
If you have many large films, host them on Vimeo, YouTube or Cloudflare Stream and paste the link instead. You can also put a CDN in front of `/uploads` (filenames are unique and cached for 1 year).

## Structure
```
client/src/
  styles/tokens.css   design tokens (colours, type scale, spacing, radii, motion)
  components/         Header, Footer, Hero, Marquee, Carousel (Embla), MediaTile, VideoPlayer, Blocks, Cards
  context/            Site data, media viewer (lightbox + video player)
  pages/              Home, Work (browse/search/filter), Project, Collections, About, Contact
  admin/              CMS dashboard
server/src/
  db.js               SQLite schema
  routes/public.js    public API
  routes/admin.js     authenticated CMS API (role-based permissions)
  media.js            upload validation and image optimisation (sharp)
  seed.js             demo content
```
