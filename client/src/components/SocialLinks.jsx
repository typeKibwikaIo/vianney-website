import { InstagramIcon } from './Icons.jsx';

const ICONS = { instagram: InstagramIcon };

/** Social links as round icon buttons. Networks without an icon here show their name instead. */
export default function SocialLinks({ links, ...props }) {
  const items = (links || []).filter((s) => s.url);
  if (!items.length) return null;
  return (
    <div className="socials" {...props}>
      {items.map((s) => {
        const Icon = ICONS[(s.label || '').trim().toLowerCase()];
        return (
          <a key={s.label} href={s.url} target="_blank" rel="noopener noreferrer" className={Icon ? 'is-icon' : undefined} aria-label={Icon ? s.label : undefined} title={Icon ? s.label : undefined}>
            {Icon ? <Icon size={22} /> : s.label}
          </a>
        );
      })}
    </div>
  );
}
