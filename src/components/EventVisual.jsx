import { mediaUrl } from '../lib/format';
import { cx } from './ui';

// A soft pastel pair is picked from the event name, so every event gets its own colour
const PALETTES = [
  'from-brand-200 via-brand-100 to-pink-100',
  'from-sky-200 via-sky2-50 to-brand-100',
  'from-emerald-100 via-mint-50 to-sky-100',
  'from-orange-100 via-peach-50 to-pink-100',
  'from-pink-200 via-pink-50 to-brand-100',
];

function paletteFor(name = '') {
  let total = 0;
  for (const char of String(name)) total += char.charCodeAt(0);
  return PALETTES[total % PALETTES.length];
}

/** Open rings in the event colour, for events without a banner image. */
function BrandPlaceholder({ event, className, rounded }) {
  return (
    <div className={cx('relative h-full w-full overflow-hidden bg-gradient-to-br from-brand-100 via-canvas to-canvas', rounded, className)}>
      <span className="event-ring absolute -left-16 -top-24 h-72 w-72 border-[18px] text-brand-500/15 sm:h-96 sm:w-96" />
            <span className="absolute -right-20 top-72 h-56 w-56 sm:right-16 sm:top-6 sm:h-72 sm:w-72">
        <span className="event-ring absolute inset-0 border-[14px] text-brand-500/25" />
        {/* The dot is the guest, stepping in through the gap */}
        <span className="absolute left-[60%] top-[26%] h-5 w-5 rounded-full bg-brand-500 sm:h-6 sm:w-6" />
      </span>
      <span className="event-ring absolute bottom-[-6rem] left-1/3 h-64 w-64 border-[10px] text-ink-900/10" />
      <span className="sr-only">{event?.name}</span>
    </div>
  );
}

/**
 * Event banner, or a placeholder when the event has no banner yet.
 * variant="brand" draws the placeholder in the event's own colours (event pages).
 */
export default function EventVisual({ event, className, rounded = 'rounded-3xl', showInitials = true, variant = 'pastel' }) {
  const banner = mediaUrl(event?.banner_url);

  if (banner) {
    return <img src={banner} alt={event?.name || ''} className={cx('h-full w-full object-cover', rounded, className)} />;
  }

  if (variant === 'brand') {
    return <BrandPlaceholder event={event} className={className} rounded={rounded} />;
  }

  const letters = String(event?.name || 'Event')
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();

  return (
    <div
      className={cx(
        'relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br',
        paletteFor(event?.name),
        rounded,
        className
      )}
    >
      <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/50 blur-2xl" />
      <div className="absolute -bottom-12 -left-8 h-40 w-40 rounded-full bg-white/40 blur-2xl" />
      {showInitials && (
        <span className="relative font-display text-5xl font-semibold tracking-wide text-ink-900/25">{letters}</span>
      )}
    </div>
  );
}
