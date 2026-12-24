import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, MapPin, QrCode, Award, ShieldCheck, Sparkles } from 'lucide-react';
import { publicApi } from '../../api/endpoints';
import { asList } from '../../lib/normalize';
import { dayAndMonth, formatDateRange, money } from '../../lib/format';
import { Badge, Button, EmptyState, Skeleton } from '../../components/ui';
import EventVisual from '../../components/EventVisual';

function EventCard({ event, index }) {
  const date = dayAndMonth(event.start_at);
  const open = event.registration_open !== false;

  return (
    <Link
      to={`/events/${event.slug}`}
      className="group card flex flex-col overflow-hidden transition duration-300 hover:-translate-y-1 hover:shadow-[0_20px_40px_-20px_rgba(11,26,49,0.35)] animate-slide-up"
      style={{ animationDelay: `${index * 60}ms` }}
    >
      <div className="relative aspect-[16/9] overflow-hidden">
        <EventVisual event={event} rounded="rounded-none" className="transition duration-700 group-hover:scale-105" />
        <div className="absolute left-4 top-4 flex flex-col items-center rounded-2xl bg-white/95 px-3.5 py-2 shadow-lg backdrop-blur">
          <span className="text-xl font-extrabold leading-none text-ink-900">{date.day}</span>
          <span className="mt-0.5 text-[11px] font-bold tracking-wider text-brand-600">{date.month}</span>
        </div>
        <div className="absolute right-4 top-4">
          {open ? (
            <Badge tone="success" dot className="bg-white/95">
              Registrations open
            </Badge>
          ) : (
            <Badge tone="neutral" className="bg-white/95">
              Registrations closed
            </Badge>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-6">
        <h3 className="heading-display text-2xl leading-snug transition group-hover:text-ink-700">{event.name}</h3>
        {event.short_description && (
          <p className="mt-2 line-clamp-2 text-[15px] leading-relaxed text-ink-400">{event.short_description}</p>
        )}

        <div className="mt-5 space-y-2.5 text-sm text-ink-500">
          <p className="flex items-center gap-2.5">
            <CalendarDays className="h-4 w-4 shrink-0 text-brand-500" />
            {formatDateRange(event.start_at, event.end_at)}
          </p>
          {event.venue_name && (
            <p className="flex items-center gap-2.5">
              <MapPin className="h-4 w-4 shrink-0 text-brand-500" />
              <span className="truncate">{event.venue_name}</span>
            </p>
          )}
        </div>

        <div className="mt-6 flex items-center justify-between border-t border-ink-50 pt-5">
          <span className="text-lg font-extrabold text-ink-900">
            {event.is_paid ? money(event.fee_amount) : 'Free entry'}
          </span>
          <span className="inline-flex items-center gap-1.5 text-sm font-bold text-brand-600 transition group-hover:gap-2.5">
            View details <ArrowRight className="h-4 w-4" />
          </span>
        </div>
      </div>
    </Link>
  );
}

export default function EventsList() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    publicApi
      .events()
      .then((payload) => setEvents(asList(payload, 'events')))
      .catch(() => setEvents([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <section className="pastel-hero relative overflow-hidden">
        <div className="relative mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24">
          {/* Decorative entry pass, only on large screens */}
          <div className="pointer-events-none absolute right-10 top-1/2 hidden w-80 -translate-y-1/2 rotate-[4deg] xl:block animate-scale-in" aria-hidden="true">
            <div className="overflow-hidden rounded-3xl bg-white text-ink-900 shadow-[0_40px_80px_-30px_rgba(114,88,221,0.45)] ring-1 ring-brand-100">
              <div className="pastel-band px-6 py-5">
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-brand-600">Entry pass</p>
                <p className="mt-1 font-display text-xl font-semibold">Business Summit</p>
              </div>
              <div className="relative border-b-2 border-dashed border-ink-100">
                <span className="absolute -left-3 -top-3 h-6 w-6 rounded-full bg-[#f9f8ff]" />
                <span className="absolute -right-3 -top-3 h-6 w-6 rounded-full bg-[#f9f8ff]" />
              </div>
              <div className="flex items-center gap-5 p-6">
                <div className="grid h-24 w-24 shrink-0 grid-cols-5 gap-1 rounded-xl bg-ink-50 p-2.5">
                  {[1, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 0, 1, 1, 1, 1, 0, 1, 1].map((on, index) => (
                    <span key={index} className={on ? 'rounded-[2px] bg-ink-800' : ''} />
                  ))}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-wider text-ink-400">Attendee</p>
                  <p className="font-bold">Your name here</p>
                  <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Verified
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="max-w-3xl animate-slide-up">
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-brand-200 bg-white/70 px-4 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-brand-600 backdrop-blur">
              <Sparkles className="h-3.5 w-3.5" /> Business events
            </p>
            <h1 className="font-display text-4xl font-semibold leading-[1.08] tracking-tight text-ink-900 sm:text-6xl">
              Meet, connect and grow at events that{' '}
              <span className="bg-gradient-to-r from-brand-500 via-pink-400 to-sky-400 bg-clip-text text-transparent">matter</span>.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-500">
              Register in under a minute and get your personal QR entry pass instantly. Your certificate follows after the event.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button
                variant="accent"
                size="lg"
                iconRight={ArrowRight}
                onClick={() => document.getElementById('events')?.scrollIntoView({ behavior: 'smooth' })}
              >
                Explore events
              </Button>
              <Button as={Link} to="/my/login" size="lg" variant="secondary">
                Find my pass
              </Button>
            </div>
          </div>

          <div className="mt-16 grid max-w-3xl gap-4 sm:grid-cols-3">
            {[
              { icon: QrCode, title: 'Instant QR pass', text: 'Delivered the moment you register', tone: 'bg-brand-100 text-brand-600' },
              { icon: ShieldCheck, title: 'Fast check-in', text: 'One scan at every checkpoint', tone: 'bg-sky2-100 text-sky2-500' },
              { icon: Award, title: 'Certificates', text: 'Download from your dashboard', tone: 'bg-peach-100 text-peach-500' },
            ].map((item) => (
              <div key={item.title} className="rounded-2xl border border-white bg-white/70 p-5 shadow-sm backdrop-blur">
                <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${item.tone}`}>
                  <item.icon className="h-5 w-5" />
                </span>
                <p className="mt-3 font-bold text-ink-900">{item.title}</p>
                <p className="mt-1 text-sm text-ink-400">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="events" className="mx-auto max-w-7xl scroll-mt-24 px-5 py-16 sm:px-8 sm:py-20">
        <div className="mb-10 flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow mb-2">Upcoming</p>
            <h2 className="heading-display text-3xl sm:text-4xl">Events open for you</h2>
            <div className="brand-rule mt-4" />
          </div>
        </div>

        {loading ? (
          <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((key) => (
              <div key={key} className="card overflow-hidden">
                <Skeleton className="aspect-[16/9] rounded-none" />
                <div className="space-y-3 p-6">
                  <Skeleton className="h-7 w-3/4" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="card">
            <EmptyState
              icon={CalendarDays}
              title="No events are open right now"
              text="New events will appear here as soon as they are announced."
            />
          </div>
        ) : (
          <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event, index) => (
              <EventCard key={event.id ?? event.slug} event={event} index={index} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
