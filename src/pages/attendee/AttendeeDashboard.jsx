import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, CalendarDays, LogOut, Ticket } from 'lucide-react';
import { attendeeApi } from '../../api/endpoints';
import { useAttendee } from '../../context/AttendeeContext';
import { asList } from '../../lib/normalize';
import { formatDate } from '../../lib/format';
import { Button, Card, EmptyState, Skeleton, cx } from '../../components/ui';
import PassView from '../../components/PassView';
import { useEventBranding } from '../../layouts/PublicLayout';
import EventLogoHero from '../../components/EventLogoHero';

/** Upcoming events first (nearest date), then past events (latest first). */
function sortForAttendee(items) {
  const now = Date.now();
  return [...items].sort((a, b) => {
    const aTime = new Date(a.event?.end_at || a.event?.start_at || 0).getTime();
    const bTime = new Date(b.event?.end_at || b.event?.start_at || 0).getTime();
    const aUpcoming = aTime >= now;
    const bUpcoming = bTime >= now;
    if (aUpcoming !== bUpcoming) return aUpcoming ? -1 : 1;
    return aUpcoming ? aTime - bTime : bTime - aTime;
  });
}

/**
 * After login the pass opens straight away, no extra click.
 * Someone registered for more than one event sees simple tabs on top to switch.
 */
export default function AttendeeDashboard() {
  const { attendee, logout } = useAttendee();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    attendeeApi
      .registrations()
      .then((payload) => setItems(sortForAttendee(asList(payload, 'registrations'))))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);

  const fullName = (attendee?.name || '').trim();
  // ?pass=12 picks a registration, ?event=slug (coming from an event page) picks that event's pass
  const eventSlug = searchParams.get('event');
  const selectedId = Number(searchParams.get('pass'));
  const selected =
    items.find((item) => item.id === selectedId) ||
    (eventSlug && items.find((item) => item.event?.slug === eventSlug)) ||
    items[0];

  // The page takes the look of the selected event
  useEventBranding(selected?.event?.slug ? selected.event : null);

  return (
    <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
      <EventLogoHero event={selected?.event} className="mb-6" />

      <div className="mb-8 flex flex-col items-center gap-3 text-center sm:flex-row sm:items-end sm:justify-between sm:text-left">
        <div>
          <p className="eyebrow mb-2">Welcome back</p>
                    <h1 className="heading-display text-3xl sm:text-4xl">{fullName ? `Hello, ${fullName}` : 'Hello'}</h1>
        </div>
        <button
          type="button"
          onClick={async () => {
            const slug = selected?.event?.slug;
            await logout();
            navigate(slug ? `/events/${slug}` : '/');
          }}
          className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-ink-400 hover:bg-white hover:text-ink-900 md:hidden"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </div>

      {loading ? (
        <div className="grid gap-6 lg:grid-cols-[400px_1fr]">
          <Skeleton className="h-[480px] rounded-3xl" />
          <Skeleton className="h-72 rounded-3xl" />
        </div>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            icon={Ticket}
            title="No registrations yet"
            text="When you register for an event with this mobile number or email, your pass will appear here."
            action={
              <Button as={Link} to="/" iconRight={ArrowRight}>
                Browse events
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          {items.length > 1 && (
            <div className="mb-6">
              <p className="mb-3 text-sm font-semibold text-ink-500">You are registered for {items.length} events. Choose one:</p>
              <div className="flex gap-3 overflow-x-auto pb-2">
                {items.map((item) => {
                  const active = item.id === selected?.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSearchParams({ pass: String(item.id) })}
                      className={cx(
                        'flex min-w-[220px] shrink-0 flex-col items-start rounded-2xl px-5 py-3.5 text-left transition',
                        active
                          ? 'bg-ink-900 text-white shadow-lg shadow-ink-900/20'
                          : 'bg-white text-ink-800 ring-1 ring-ink-100 hover:ring-brand-200'
                      )}
                    >
                      <span className="max-w-[260px] truncate font-bold">{item.event?.name}</span>
                      <span className={cx('mt-0.5 inline-flex items-center gap-1.5 text-xs', active ? 'text-white/80' : 'text-ink-400')}>
                        <CalendarDays className="h-3.5 w-3.5" />
                        {formatDate(item.event?.start_at)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {selected && <PassView key={selected.id} registrationId={selected.id} />}
        </>
      )}
    </div>
  );
}