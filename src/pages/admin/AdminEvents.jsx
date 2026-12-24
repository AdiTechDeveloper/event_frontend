import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, MapPin, Pencil, Plus, QrCode } from 'lucide-react';
import { adminApi, scannerApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { asList } from '../../lib/normalize';
import { formatDateRange } from '../../lib/format';
import { Badge, Button, Card, EmptyState, PageHeader, Skeleton } from '../../components/ui';
import EventVisual from '../../components/EventVisual';

/** Staff without events.manage cannot list events, so their events come from their checkpoints. */
async function loadEventsFromCheckpoints() {
  const checkpoints = asList(await scannerApi.myCheckpoints({ silent: true }), 'checkpoints');
  const map = new Map();

  for (const checkpoint of checkpoints) {
    const event = checkpoint.event || (checkpoint.event_id ? { id: checkpoint.event_id, name: `Event #${checkpoint.event_id}` } : null);
    if (event?.id && !map.has(event.id)) map.set(event.id, event);
  }

  return [...map.values()];
}

export default function AdminEvents() {
  const { can, isSuperAdmin, user } = useAuth();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const request = can('events.manage')
      ? adminApi.events().then((payload) => asList(payload, 'events'))
      : loadEventsFromCheckpoints();

    request
      .then(setEvents)
      .catch(() => setEvents([]))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hour = Number(new Intl.DateTimeFormat('en-IN', { hour: 'numeric', hour12: false, timeZone: 'Asia/Kolkata' }).format(new Date()));
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <>
      <PageHeader
        eyebrow={`${greeting}${user?.name ? `, ${user.name.split(' ')[0]}` : ''}`}
        title="Your events"
        subtitle="Choose an event to see registrations, payments, checkpoints and more."
        actions={
          <>
            <Button as={Link} to="/scanner" variant="secondary" icon={QrCode}>
              Scanner
            </Button>
            {isSuperAdmin && (
              <Button as={Link} to="/admin/events/new" variant="accent" icon={Plus}>
                New event
              </Button>
            )}
          </>
        }
      />

      {loading ? (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((key) => (
            <Card key={key} className="overflow-hidden">
              <Skeleton className="h-36 rounded-none" />
              <div className="space-y-3 p-6">
                <Skeleton className="h-6 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            </Card>
          ))}
        </div>
      ) : events.length === 0 ? (
        <Card>
          <EmptyState
            icon={CalendarDays}
            title="No events yet"
            text={
              isSuperAdmin
                ? 'Create your first event to start taking registrations.'
                : 'You have not been assigned to any event yet. Please contact the super admin.'
            }
            action={
              isSuperAdmin && (
                <Button as={Link} to="/admin/events/new" variant="accent" icon={Plus}>
                  Create event
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {events.map((event, index) => (
            <div
              key={event.id}
              className="group card flex flex-col overflow-hidden transition duration-300 hover:-translate-y-1 hover:shadow-[0_24px_48px_-24px_rgba(114,88,221,0.35)] animate-slide-up"
              style={{ animationDelay: `${index * 60}ms` }}
            >
              <Link to={`/admin/events/${event.id}`} className="block flex-1">
                <div className="relative h-36 overflow-hidden">
                  <EventVisual event={event} rounded="rounded-none" className="transition duration-700 group-hover:scale-105" />
                  <div className="absolute left-4 top-4 flex gap-2">
                    {event.is_published !== undefined && (
                      <Badge tone={event.is_published ? 'success' : 'neutral'} dot className="bg-white/95">
                        {event.is_published ? 'Published' : 'Draft'}
                      </Badge>
                    )}
                  </div>
                </div>
                <div className="p-6 pb-4">
                  <h3 className="text-lg font-bold text-ink-900">{event.name}</h3>
                  <div className="mt-3 space-y-2 text-sm text-ink-400">
                    {event.start_at && (
                      <p className="flex items-center gap-2">
                        <CalendarDays className="h-4 w-4 text-brand-500" />
                        {formatDateRange(event.start_at, event.end_at)}
                      </p>
                    )}
                    {event.venue_name && (
                      <p className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-brand-500" />
                        <span className="truncate">{event.venue_name}</span>
                      </p>
                    )}
                    {event.registrations_count !== undefined && (
                      <p>
                        <span className="font-bold text-ink-900">{event.registrations_count}</span> registrations
                      </p>
                    )}
                  </div>
                </div>
              </Link>
              <div className="flex gap-2 border-t border-ink-50 px-6 py-4">
                <Button as={Link} to={`/admin/events/${event.id}`} size="sm" variant="accent" iconRight={ArrowRight} className="flex-1">
                  Manage
                </Button>
                {can('events.manage') && (
                  <Button as={Link} to={`/admin/events/${event.id}/settings`} size="sm" variant="secondary" icon={Pencil}>
                    Edit
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
