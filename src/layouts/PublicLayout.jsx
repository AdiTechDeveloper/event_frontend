import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Menu, Ticket, X } from 'lucide-react';
import Logo, { APP_NAME } from '../components/Logo';
import { Button, cx } from '../components/ui';
import { useAttendee } from '../context/AttendeeContext';
import { mediaUrl } from '../lib/format';
import { loadThemeFonts, resolveTheme, themeVars } from '../lib/theme';

const BrandingContext = createContext(() => {});

// The last event branding is kept for this browser tab, so the next page
// (or a refresh) shows the event's colours at once, without a flash of the default look
const BRANDING_KEY = 'ev_branding';

function readSavedBranding() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(BRANDING_KEY) || 'null');
    return saved?.slug ? saved : null;
  } catch {
    return null;
  }
}

function saveBranding(event) {
  try {
    const { slug, name, theme, logo_url, partner_logo_url } = event;
    sessionStorage.setItem(BRANDING_KEY, JSON.stringify({ slug, name, theme, logo_url, partner_logo_url }));
  } catch {
    // Private mode or full storage: the page still works, it may just flash once
  }
}

/**
 * The saved branding is used at the start only when it belongs to the page being opened:
 * the same event slug, or a ticket or pass page (they always belong to an event).
 */
function initialBranding(location) {
  const saved = readSavedBranding();
  if (!saved) return null;

  const eventMatch = location.pathname.match(/^\/events\/([^/]+)/);
  if (eventMatch) return decodeURIComponent(eventMatch[1]) === saved.slug ? saved : null;

  const slugInLink = new URLSearchParams(location.search).get('event');
  if (slugInLink) return slugInLink === saved.slug ? saved : null;

  return /^\/(ticket|my)(\/|$)/.test(location.pathname) ? saved : null;
}

/**
 * True on a page that belongs to an event (registration page, ticket, or a link with ?event=).
 * Until its branding arrives, the app's own header and footer stay hidden.
 */
function belongsToEvent(location) {
  return /^\/(events\/[^/]+|ticket\/)/.test(location.pathname) || new URLSearchParams(location.search).has('event');
}

/**
 * Call on a public page that belongs to one event.
 * The header, footer and colours then follow that event's branding.
 * The branding stays when the page closes, so the next event page does not flash.
 */
export function useEventBranding(event) {
  const setBranding = useContext(BrandingContext);
  const key = event ? `${event.slug}|${JSON.stringify(event.theme || {})}|${event.logo_url}|${event.partner_logo_url}` : '';

  useEffect(() => {
    if (!event?.slug) return;
    setBranding(event);
    saveBranding(event);
    // The key changes only when the branding itself changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, setBranding]);
}

/** Event logo, then the second logo (for example the organiser) after a thin line. */
function EventLogos({ event, theme, size = 'md' }) {
  const logo = mediaUrl(event.logo_url);
  const partner = mediaUrl(event.partner_logo_url);
  const big = size !== 'sm';
  const large = size === 'lg';

  return (
    <Link to={`/events/${event.slug}`} className="flex min-w-0 items-center gap-3 sm:gap-5" aria-label={event.name}>
      {logo ? (
        <img
          src={logo}
          alt={event.name}
          className={cx('w-auto shrink-0 object-contain', large ? 'h-28 sm:h-32' : big ? 'h-[4.5rem] sm:h-24' : 'h-16')}
        />
      ) : (
        <span className="truncate font-display text-lg text-ink-900 sm:text-xl">{event.name}</span>
      )}
      {partner && (
        <>
          <span className={cx('w-px shrink-0 bg-ink-200', large ? 'h-14' : big ? 'h-10' : 'h-8')} />
          <span className="flex shrink-0 items-center gap-2">
            {theme.partner_label && (
              <span className="hidden max-w-[5.5rem] text-[10px] font-bold uppercase leading-tight tracking-[0.18em] text-ink-400 sm:block">
                {theme.partner_label}
              </span>
            )}
            <img src={partner} alt={theme.partner_label || 'Partner logo'} className={cx('w-auto object-contain', large ? 'h-20 sm:h-24' : big ? 'h-14 sm:h-[4.5rem]' : 'h-12')} />
          </span>
        </>
      )}
    </Link>
  );
}

// Credit shown at the bottom of every event page
const TECH_PARTNER = {
  label: 'Conference Management & Technology Partner',
  name: 'The Adi Tech',
  logo: '/brand/theaditech-logo.svg',
  address: '205, Lilamani Corporate Heights, Chandramauli Society, Ahmedabad, Gujarat 380013',
  phone: '+91 95585 69467',
  phoneLink: 'tel:+919558569467',
  website: 'https://theaditech.com/',
  websiteLabel: 'theaditech.com',
};

function TechPartner() {
  return (
    <div className="mt-2 flex w-full max-w-xl flex-col items-center gap-3 border-t border-ink-100 pt-7">
      <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-ink-400">{TECH_PARTNER.label}</p>
      <a href={TECH_PARTNER.website} target="_blank" rel="noreferrer" aria-label={TECH_PARTNER.name}>
        <img src={TECH_PARTNER.logo} alt={TECH_PARTNER.name} className="h-16 w-auto object-contain sm:h-20" />
      </a>
      <p className="max-w-sm text-sm leading-relaxed text-ink-500">{TECH_PARTNER.address}</p>
      <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm font-semibold">
        <a href={TECH_PARTNER.phoneLink} className="text-ink-700 hover:text-ink-900">
          {TECH_PARTNER.phone}
        </a>
        <a href={TECH_PARTNER.website} target="_blank" rel="noreferrer" className="text-ink-700 hover:text-ink-900">
          {TECH_PARTNER.websiteLabel}
        </a>
      </div>
    </div>
  );
}

export default function PublicLayout() {
  const { isAuthenticated, attendee, logout } = useAttendee();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const [branding, setBrandingState] = useState(() => initialBranding(location));
  // First visit to an event page: nothing is saved yet, so wait for the event instead of
  // showing the app's purple header and footer for a moment
  const [waitingForEvent, setWaitingForEvent] = useState(() => !initialBranding(location) && belongsToEvent(location));

  const setBranding = useCallback((value) => {
    setBrandingState(value);
    setWaitingForEvent(false);
  }, []);

  // If the event never loads (wrong link), show the normal header after a few seconds
  useEffect(() => {
    if (!waitingForEvent) return undefined;
    const timer = setTimeout(() => setWaitingForEvent(false), 5000);
    return () => clearTimeout(timer);
  }, [waitingForEvent]);

  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo({ top: 0 });

    // The list of all events has the app's own look
    if (location.pathname === '/') setBranding(null);
  }, [location.pathname, setBranding]);

  const theme = useMemo(() => (branding ? resolveTheme(branding.theme) : null), [branding]);
  const style = useMemo(() => (branding ? themeVars(branding.theme) : undefined), [branding]);

  useEffect(() => {
    if (branding) loadThemeFonts(branding.theme);
  }, [branding]);

  const navClass = ({ isActive }) =>
    cx(
      'rounded-xl px-4 py-2.5 text-[15px] font-semibold transition',
      isActive ? 'bg-ink-50 text-ink-900' : 'text-ink-500 hover:text-ink-900'
    );

  const signOut = async () => {
    await logout();
    navigate(branding ? `/events/${branding.slug}` : '/');
  };

  // Event pages (registration, ticket, login, pass) show the big logo themselves,
  // so on a phone the top bar is hidden and the page starts with the logo
  const hideTopBarOnPhone = Boolean(branding);
  const hideChrome = waitingForEvent && !branding;

  const loginLink = branding ? `/my/login?event=${encodeURIComponent(branding.slug)}` : '/my/login';
  const passLink = branding ? `/my?event=${encodeURIComponent(branding.slug)}` : '/my';

  return (
    <BrandingContext.Provider value={setBranding}>
      <div
        className="flex min-h-screen flex-col bg-canvas font-sans text-ink-900"
        style={style}
        data-event-theme={branding ? theme.preset : undefined}
        data-heading-case={theme?.heading_uppercase ? 'upper' : undefined}
      >
        <header
          className={cx(
            'sticky top-0 z-40 border-b border-ink-100/70 bg-canvas/90 backdrop-blur-xl',
            hideTopBarOnPhone && 'hidden md:block',
            hideChrome && 'hidden'
          )}
        >
          <div className={cx('mx-auto flex items-center justify-between gap-4 px-5 sm:px-8', branding ? 'h-24 max-w-6xl sm:h-28' : 'h-20 max-w-7xl')}>
            {branding ? <EventLogos event={branding} theme={theme} /> : <Logo />}

            {!branding && (
              <nav className="hidden items-center gap-1 md:flex">
                <NavLink to="/" end className={navClass}>
                  Events
                </NavLink>
                <NavLink to="/my" className={navClass}>
                  My passes
                </NavLink>
              </nav>
            )}

            <div className="hidden items-center gap-3 md:flex">
              {isAuthenticated ? (
                <>
                  {branding ? (
                    <Button as={Link} to={passLink} variant="secondary" size="sm" icon={Ticket}>
                      My pass
                    </Button>
                  ) : (
                    <span className="text-sm text-ink-400">{attendee?.name || attendee?.email || attendee?.mobile}</span>
                  )}
                  <Button variant="secondary" size="sm" icon={LogOut} onClick={signOut}>
                    Sign out
                  </Button>
                </>
              ) : (
                <Button as={Link} to={loginLink} variant={branding ? 'primary' : 'accent'} size="sm" icon={Ticket}>
                  {branding ? 'My pass' : 'Attendee login'}
                </Button>
              )}
            </div>

            <button
              type="button"
              className="rounded-xl p-2.5 text-ink-700 hover:bg-ink-50 md:hidden"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label="Open menu"
            >
              {menuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>

          {menuOpen && (
            <div className="border-t border-ink-100/60 bg-canvas px-5 pb-6 pt-3 md:hidden animate-fade-in">
              <nav className="flex flex-col gap-1">
                {branding ? (
                  <NavLink to={`/events/${branding.slug}`} end className={navClass}>
                    Event and registration
                  </NavLink>
                ) : (
                  <NavLink to="/" end className={navClass}>
                    Events
                  </NavLink>
                )}
                <NavLink to={isAuthenticated ? passLink : loginLink} className={navClass}>
                  {branding ? 'My pass' : 'My passes'}
                </NavLink>
              </nav>
              <div className="mt-4">
                {isAuthenticated ? (
                  <Button variant="secondary" className="w-full" icon={LogOut} onClick={signOut}>
                    Sign out
                  </Button>
                ) : (
                  <Button as={Link} to={loginLink} className="w-full" icon={Ticket}>
                    Log in to see my pass
                  </Button>
                )}
              </div>
            </div>
          )}
        </header>

        <main className="flex-1">
          <Outlet />
        </main>

        <footer className={cx('border-t border-ink-100/70 bg-white/60', hideChrome && 'hidden')}>
          {branding ? (
            <div className="mx-auto flex max-w-6xl flex-col items-center gap-5 px-5 py-12 text-center sm:px-8">
              <EventLogos event={branding} theme={theme} size="lg" />
              {theme.footer_text && <p className="max-w-xl text-sm font-semibold text-ink-600">{theme.footer_text}</p>}
              <TechPartner />
              <div className="flex flex-wrap items-center justify-center gap-5 text-sm text-ink-400">
                {isAuthenticated ? (
                  <>
                    <Link to={passLink} className="font-semibold hover:text-ink-900">
                      My pass
                    </Link>
                    <button type="button" onClick={signOut} className="font-semibold hover:text-ink-900">
                      Sign out
                    </button>
                  </>
                ) : (
                  <Link to={loginLink} className="font-semibold hover:text-ink-900">
                    Get QRcode
                  </Link>
                )}
                <span>
                  © {new Date().getFullYear()} {branding.name}
                </span>
              </div>
            </div>
          ) : (
            <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-8">
              <div>
                <Logo />
                <p className="mt-3 text-sm text-ink-400">Seamless registrations, QR entry and certificates.</p>
              </div>
              <div className="flex flex-wrap items-center gap-5 text-sm text-ink-400">
                <Link to="/my/login" className="hover:text-ink-900">
                  Attendee login
                </Link>
                <Link to="/admin/login" className="hover:text-ink-900">
                  Staff login
                </Link>
                <span>
                  © {new Date().getFullYear()} {APP_NAME}
                </span>
              </div>
            </div>
          )}
        </footer>
      </div>
    </BrandingContext.Provider>
  );
}
