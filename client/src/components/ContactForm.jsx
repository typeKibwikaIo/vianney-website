import { useId, useState } from 'react';
import { api } from '../lib/api.js';
import { ArrowRight } from './Icons.jsx';

const EMPTY = { name: '', email: '', company: '', subject: '', message: '', website: '' };

/** The form is hidden for now. Set to true to show it again on the homepage, About and Contact pages. */
export const SHOW_CONTACT_FORM = false;

/** Contact form card (posts to /api/contact → Admin › Messages). `compact` hides company/subject. */
export default function ContactForm({ title = 'Send us a message', intro = 'We reply within 48 hours.', compact = false, id }) {
  const uid = useId();
  const f = (k) => `${uid}-${k}`;
  const [form, setForm] = useState(EMPTY);
  const [status, setStatus] = useState({ state: 'idle', msg: '' });
  const set = (k) => (e) => setForm((x) => ({ ...x, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setStatus({ state: 'sending', msg: '' });
    try {
      await api('/contact', { method: 'POST', body: form });
      setStatus({ state: 'ok', msg: 'Thank you, your message has been sent. We’ll be in touch soon.' });
      setForm(EMPTY);
    } catch (err) { setStatus({ state: 'err', msg: err.message }); }
  };

  if (status.state === 'ok') {
    return (
      <div className="form-card is-sent" id={id} role="status">
        <span className="sent-icon" aria-hidden="true">✓</span>
        <h2>Message sent</h2>
        <p>{status.msg}</p>
        <button className="btn btn-outline" onClick={() => setStatus({ state: 'idle', msg: '' })}>Send another message</button>
      </div>
    );
  }

  return (
    <form className="form-card" id={id} onSubmit={submit} aria-labelledby={f('title')}>
      <div className="form-card-head">
        <h2 id={f('title')}>{title}</h2>
        {intro && <p>{intro}</p>}
      </div>
      <div className="row">
        <div className="field"><label htmlFor={f('name')}>Name *</label><input id={f('name')} required value={form.name} onChange={set('name')} autoComplete="name" placeholder="Your name" /></div>
        <div className="field"><label htmlFor={f('email')}>Email *</label><input id={f('email')} type="email" required value={form.email} onChange={set('email')} autoComplete="email" placeholder="you@company.com" /></div>
      </div>
      {!compact && (
        <div className="row">
          <div className="field"><label htmlFor={f('company')}>Company</label><input id={f('company')} value={form.company} onChange={set('company')} autoComplete="organization" /></div>
          <div className="field"><label htmlFor={f('subject')}>Subject</label><input id={f('subject')} value={form.subject} onChange={set('subject')} placeholder="e.g. Brand film, product shoot" /></div>
        </div>
      )}
      <div className="field"><label htmlFor={f('msg')}>Message *</label><textarea id={f('msg')} required value={form.message} onChange={set('message')} placeholder="Tell us about your project, timeline and budget" style={compact ? { minHeight: 120 } : undefined} /></div>
      <input className="hp" tabIndex={-1} autoComplete="off" value={form.website} onChange={set('website')} aria-hidden="true" />
      <button className="btn btn-primary btn-lg form-submit" disabled={status.state === 'sending'}>
        {status.state === 'sending' ? 'Sending…' : <>Send message <ArrowRight size={18} /></>}
      </button>
      {status.state === 'err' && <p className="note err" role="alert">{status.msg}</p>}
    </form>
  );
}
