import { Link } from 'react-router-dom';
import { mediaUrl } from '../lib/format';
import { cx } from './ui';

/**
 * The event logo, large and centred, at the top of an event page.
 * Used on the pass login and the pass page, the same way as on the registration page.
 * The second logo (organiser) is shown after a thin line when the event has one.
 */
export default function EventLogoHero({ event, className }) {
  const logo = mediaUrl(event?.logo_url);
  const partnerLogo = mediaUrl(event?.partner_logo_url);
  if (!event || !logo) return null;

  return (
    <Link to={`/events/${event.slug}`} className={cx('mx-auto flex w-fit items-center gap-4 sm:gap-6', className)} aria-label={event.name}>
      <img src={logo} alt={`${event.name} logo`} className="h-36 w-auto object-contain drop-shadow-sm sm:h-44" />
      {partnerLogo && (
        <>
          <span className="h-20 w-px shrink-0 bg-ink-200 sm:h-28" />
          <img src={partnerLogo} alt="Partner logo" className="h-20 w-auto object-contain sm:h-28" />
        </>
      )}
    </Link>
  );
}