import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { clearApiCache } from '../lib/hooks.js';
import { Area, Check, MediaListField, PageTop, PairList, Select, Text, UrlMediaField, useCan, useToast } from './ui.jsx';
import { ProjectPicker } from './Resources.jsx';

function useSettings(key) {
  const [v, setV] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const toast = useToast();
  useEffect(() => { api(`/admin/settings/${key}`).then(setV).catch((e) => toast(e.message, 'err')); }, [key]); // eslint-disable-line
  const set = (patch) => { setV((x) => ({ ...x, ...patch })); setDirty(true); };
  const save = async () => {
    setSaving(true);
    try { setV(await api(`/admin/settings/${key}`, { method: 'PUT', body: v })); setDirty(false); clearApiCache(); toast('Saved — changes are live'); }
    catch (e) { toast(e.message, 'err'); }
    setSaving(false);
  };
  return { v, set, save, dirty, saving };
}

function SaveBar({ s, disabled }) {
  return (
    <div className="save-bar">
      {s.dirty && <span style={{ alignSelf: 'center', color: 'var(--text-2)', marginRight: 'auto' }}>Unsaved changes</span>}
      <a href="/" target="_blank" rel="noreferrer" className="btn btn-outline">View site</a>
      <button className="btn btn-primary" onClick={s.save} disabled={s.saving || disabled}>{s.saving ? 'Saving…' : 'Save changes'}</button>
    </div>
  );
}

export function HomeSettings() {
  const s = useSettings('home');
  const can = useCan();
  if (!s.v) return <p>Loading…</p>;
  const h = s.v;
  const sub = (key) => (patch) => s.set({ [key]: { ...h[key], ...patch } });
  const about = sub('about'); const cta = sub('cta'); const ap = sub('aboutPage');
  const rows = [0, 1, 2].map((i) => h.heroRows?.[i] || []);
  const setRow = (i, list) => { const next = [...rows]; next[i] = list; s.set({ heroRows: next }); };

  return (
    <>
      <PageTop title="Homepage" />
      <div className="card">
        <h2>Hero</h2>
        <Text label="Small label above headline (optional)" value={h.heroEyebrow} onChange={(v) => s.set({ heroEyebrow: v })} />
        <Text label="Headline" value={h.heroHeadline} onChange={(v) => s.set({ heroHeadline: v })} />
        <Text label="Rotating words (comma separated)" help="Animated, highlighted words after the headline. Leave empty for none." value={(h.heroRotatingWords || []).join(', ')} onChange={(v) => s.set({ heroRotatingWords: v.split(',').map((x) => x.trim()).filter(Boolean) })} />
        <Area label="Description" rows={3} value={h.heroDescription} onChange={(v) => s.set({ heroDescription: v })} />
        <div className="grid-2">
          <Text label="Primary button label" value={h.heroPrimaryCta?.label} onChange={(v) => s.set({ heroPrimaryCta: { ...h.heroPrimaryCta, label: v } })} />
          <Text label="Primary button link" value={h.heroPrimaryCta?.url} onChange={(v) => s.set({ heroPrimaryCta: { ...h.heroPrimaryCta, url: v } })} />
          <Text label="Secondary button label" value={h.heroSecondaryCta?.label} onChange={(v) => s.set({ heroSecondaryCta: { ...h.heroSecondaryCta, label: v } })} />
          <Text label="Secondary button link" value={h.heroSecondaryCta?.url} onChange={(v) => s.set({ heroSecondaryCta: { ...h.heroSecondaryCta, url: v } })} />
        </div>
      </div>

      <div className="card">
        <h2>Hero image wall</h2>
        <p className="hint">Three rows scroll continuously (rows 1 and 3 left, row 2 right). Mix shapes for the best look. If all rows are empty, published project covers are used automatically.</p>
        {rows.map((row, i) => (
          <div className="hero-row-editor" key={i}>
            <MediaListField label={`Row ${i + 1} (${i === 1 ? 'moves right' : 'moves left'})`} accept="any" withRatio value={row} onChange={(list) => setRow(i, list)} />
          </div>
        ))}
      </div>

      <div className="card">
        <h2>Featured projects carousel</h2>
        <Text label="Section title" value={h.featuredTitle} onChange={(v) => s.set({ featuredTitle: v })} />
        <Text label="Section description" value={h.featuredDescription} onChange={(v) => s.set({ featuredDescription: v })} />
        <ProjectPicker label="Projects (in order)" help="Leave empty to show all projects marked as Featured." value={h.featuredProjectIds || []} onChange={(v) => s.set({ featuredProjectIds: v })} />
      </div>

      <div className="card">
        <h2>Other section headings</h2>
        <div className="grid-2">
          <Text label="Categories title" value={h.categoriesTitle} onChange={(v) => s.set({ categoriesTitle: v })} />
          <Text label="Categories description" value={h.categoriesDescription} onChange={(v) => s.set({ categoriesDescription: v })} />
          <Text label="Latest projects title" value={h.latestTitle} onChange={(v) => s.set({ latestTitle: v })} />
          <Select label="Latest projects shown" value={String(h.latestCount || 8)} onChange={(v) => s.set({ latestCount: Number(v) })} options={[4, 6, 8, 12, 16].map((n) => ({ value: String(n), label: String(n) }))} />
          <Text label="Collections title" value={h.collectionsTitle} onChange={(v) => s.set({ collectionsTitle: v })} />
          <Text label="Collections description" value={h.collectionsDescription} onChange={(v) => s.set({ collectionsDescription: v })} />
          <Text label="Services title" value={h.servicesTitle} onChange={(v) => s.set({ servicesTitle: v })} />
          <Text label="Services description" value={h.servicesDescription} onChange={(v) => s.set({ servicesDescription: v })} />
          <Text label="Clients title" value={h.clientsTitle} onChange={(v) => s.set({ clientsTitle: v })} />
          <Text label="Testimonials title" value={h.testimonialsTitle} onChange={(v) => s.set({ testimonialsTitle: v })} />
        </div>
        <Check label="Show testimonials section" checked={h.showTestimonials} onChange={(v) => s.set({ showTestimonials: v })} />
        <p className="help" style={{ color: 'var(--text-3)', fontSize: 12, marginTop: 8 }}>Categories, collections, services, clients and testimonials themselves are managed in their own sections.</p>
      </div>

      <div className="card">
        <h2>About section</h2>
        <div className="grid-2">
          <Text label="Small label" value={h.about.eyebrow} onChange={(v) => about({ eyebrow: v })} />
          <Text label="Title" value={h.about.title} onChange={(v) => about({ title: v })} />
        </div>
        <Area label="Introduction" value={h.about.text} onChange={(v) => about({ text: v })} />
        <div className="grid-2">
          <UrlMediaField label="Photo or video" accept="any" value={h.about.mediaUrl} onChange={(v) => about({ mediaUrl: v })} />
          <div>
            <Select label="Media type" value={h.about.mediaType} onChange={(v) => about({ mediaType: v })} options={[{ value: 'image', label: 'Image' }, { value: 'video', label: 'Video' }]} />
            {h.about.mediaType === 'video' && <UrlMediaField label="Video poster" value={h.about.posterUrl} onChange={(v) => about({ posterUrl: v })} />}
          </div>
        </div>
        <PairList label="Mission & expertise points" value={h.about.points} onChange={(v) => about({ points: v })} keys={['title', 'text']} placeholders={['Title', 'Text']} addLabel="Add point" />
        <PairList label="Stats" value={h.about.stats} onChange={(v) => about({ stats: v })} keys={['value', 'label']} placeholders={['Value (e.g. 250+)', 'Label']} addLabel="Add stat" />
        <div className="grid-2">
          <Text label="Link label" value={h.about.linkLabel} onChange={(v) => about({ linkLabel: v })} />
          <Text label="Link URL" value={h.about.linkUrl} onChange={(v) => about({ linkUrl: v })} />
        </div>
      </div>

      <div className="card">
        <h2>Contact call-to-action</h2>
        <Text label="Title" value={h.cta.title} onChange={(v) => cta({ title: v })} />
        <Area label="Text" rows={2} value={h.cta.text} onChange={(v) => cta({ text: v })} />
        <div className="grid-2">
          <Text label="Button label" value={h.cta.buttonLabel} onChange={(v) => cta({ buttonLabel: v })} />
          <Text label="Button link" value={h.cta.buttonUrl} onChange={(v) => cta({ buttonUrl: v })} />
        </div>
        <UrlMediaField label="Background image" value={h.cta.imageUrl} onChange={(v) => cta({ imageUrl: v })} />
      </div>

      <div className="card">
        <h2>About page</h2>
        <Text label="Headline" value={h.aboutPage.title} onChange={(v) => ap({ title: v })} />
        <Area label="Intro" rows={2} value={h.aboutPage.intro} onChange={(v) => ap({ intro: v })} />
        <Area label="Body" rows={6} value={h.aboutPage.body} onChange={(v) => ap({ body: v })} />
        <UrlMediaField label="Wide image" value={h.aboutPage.imageUrl} onChange={(v) => ap({ imageUrl: v })} />
      </div>
      <SaveBar s={s} disabled={!can('content.manage')} />
    </>
  );
}

export function SiteSettings() {
  const s = useSettings('site');
  const can = useCan();
  if (!s.v) return <p>Loading…</p>;
  const v = s.v;
  return (
    <>
      <PageTop title="Site settings" />
      <div className="card">
        <h2>Brand</h2>
        <div className="grid-2">
          <Text label="Company name" value={v.name} onChange={(x) => s.set({ name: x })} />
          <Text label="Tagline" value={v.tagline} onChange={(x) => s.set({ tagline: x })} />
          <Text label="Logo text (used when no logo image)" value={v.logoText} onChange={(x) => s.set({ logoText: x })} />
          <div className="f"><label htmlFor="accent">Accent colour</label><div style={{ display: 'flex', gap: 8 }}><input id="accent" type="color" value={v.accent || '#87e64b'} onChange={(e) => s.set({ accent: e.target.value })} style={{ width: 48, height: 38, border: 0, padding: 0 }} /><input value={v.accent || ''} onChange={(e) => s.set({ accent: e.target.value })} aria-label="Accent hex" /></div></div>
        </div>
        <UrlMediaField label="Logo image (optional, SVG/PNG)" value={v.logoUrl} onChange={(x) => s.set({ logoUrl: x })} />
        <Area label="Company description (footer)" rows={3} value={v.description} onChange={(x) => s.set({ description: x })} />
      </div>
      <div className="card">
        <h2>Contact details</h2>
        <div className="grid-2">
          <Text label="Email" value={v.email} onChange={(x) => s.set({ email: x })} />
          <Text label="Phone" value={v.phone} onChange={(x) => s.set({ phone: x })} />
        </div>
        <Area label="Address" rows={2} value={v.address} onChange={(x) => s.set({ address: x })} />
        <Text label="Contact form delivery URL" help="The site has no server, so contact messages are only stored in the browser they were sent from. To get them by email, create a free form on Formspree (or similar) and paste its endpoint here, e.g. https://formspree.io/f/abcd1234." value={v.formEndpoint} onChange={(x) => s.set({ formEndpoint: x.trim() })} />
      </div>
      <div className="card">
        <h2>Footer</h2>
        <PairList label="Social links" value={v.socials} onChange={(x) => s.set({ socials: x })} placeholders={['Label (e.g. Instagram)', 'https://…']} addLabel="Add social link" />
        <PairList label="Legal links" value={v.legal} onChange={(x) => s.set({ legal: x })} placeholders={['Label', 'URL or /path']} addLabel="Add legal link" />
        <Text label="Copyright line" help="Leave empty for “© year Company. All rights reserved.”" value={v.copyright} onChange={(x) => s.set({ copyright: x })} />
        <div className="grid-2">
          <Text label="Developer / host credit" help="Shown at the bottom of the footer. Leave empty to hide." value={v.creditLabel} onChange={(x) => s.set({ creditLabel: x })} />
          <Text label="Credit link" value={v.creditUrl} onChange={(x) => s.set({ creditUrl: x })} />
        </div>
      </div>
      <SaveBar s={s} disabled={!can('settings.manage')} />
    </>
  );
}
