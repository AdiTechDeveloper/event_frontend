import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  MapPin,
  QrCode,
  ScanLine,
  Users,
  XCircle,
} from 'lucide-react';
import { adminApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { asItem, asList } from '../../lib/normalize';
import { formatDateRange, formatNumber, humanize } from '../../lib/format';
import { Badge, Button, Card, CardHeader, CopyButton, EmptyState, PageHeader, ProgressBar, Skeleton, StatCard } from '../../components/ui';
import { useEvent } from './EventShell';

// Friendly labels and icons for stats keys the backend may return
const KNOWN_STATS = {
  total_registrations: { label: 'Total registrations', icon: Users, tone: 'navy' },
  registrations: { label: 'Total registrations', icon: Users, tone: 'navy' },
  total: { label: 'Total registrations', icon: Users, tone: 'navy' },
  today_registrations: { label: 'Registered today', icon: Clock },
  registrations_today: { label: 'Registered today', icon: Clock },
  today: { label: 'Registered today', icon: Clock },
  payments_verified: { label: 'Payments verified', icon: CheckCircle2 },
  verified: { label: 'Payments verified', icon: CheckCircle2 },
  payments_pending: { label: 'Payments pending', icon: CreditCard },
  pending: { label: 'Payments pending', icon: CreditCard },
  payments_remaining: { label: 'Payments remaining', icon: CreditCard },
  payments_rejected: { label: 'Payments rejected', icon: XCircle },
  rejected: { label: 'Payments rejected', icon: XCircle },
  total_scans: { label: 'Total scans', icon: ScanLine },
  scans: { label: 'Total scans', icon: ScanLine },
  checkpoints: { label: 'Checkpoints', icon: MapPin },
};

const isNumeric = (value) => value !== null && value !== '' && !Number.isNaN(Number(value)) && typeof value !== 'boolean';

/** Turns any stats object into a flat list of number cards plus an optional city list. */
function readStats(payload) {
  const source = asItem(payload, 'stats') || {};
  const numbers = [];
  let cities = [];

  const walk = (object, prefix = '') => {
    for (const [key, value] of Object.entries(object || {})) {
      const fullKey = prefix ? `${prefix}_${key}` : key;

      if (isNumeric(value) && !/(^|_)id$/.test(key)) {
        numbers.push({ key: fullKey, value: Number(value) });
      } else if (Array.isArray(value)) {
        if (/city|cities/i.test(key) && value.length) {
          cities = value
            .map((item) => ({
              name: item.city || item.name || item.label || 'Not given',
              count: Number(item.total ?? item.count ?? item.registrations ?? item.value ?? 0),
            }))
            .sort((a, b) => b.count - a.count);
        }
      } else if (value && typeof value === 'object') {
        // { by_city: { Ahmedabad: 20 } }
        if (/city|cities/i.test(key)) {
          cities = Object.entries(value)
            .map(([name, count]) => ({ name: name || 'Not given', count: Number(count) || 0 }))
            .sort((a, b) => b.count - a.count);
        } else {
          walk(value, fullKey);
        }
      }
    }
  };

  walk(source);

  const seen = new Set();
  const cards = numbers
    .map((item) => {
      const known = KNOWN_STATS[item.key];
      const label = known?.label || humanize(item.key);
      return { ...item, label, icon: known?.icon || BarChart3, tone: known?.tone || 'white' };
    })
    .filter((item) => {
      if (seen.has(item.label)) return false;
      seen.add(item.label);
      return true;
    })
    .sort((a, b) => (a.tone === 'navy' ? -1 : b.tone === 'navy' ? 1 : 0));

  return { cards, cities };
}

function readCheckpointStats(payload) {
  return asList(payload, 'checkpoints').map((item) => ({
    id: item.id,
    name: item.name,
    isActive: item.is_active !== false,
    count: Number(item.scans_count ?? item.scan_count ?? item.total_scans ?? item.scans ?? item.count ?? 0),
  }));
}

export default function EventOverview() {
  const { event, eventId } = useEvent();
  const { can } = useAuth();

  const [stats, setStats] = useState({ cards: [], cities: [] });
  const [checkpoints, setCheckpoints] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!can('dashboard.view')) {
      setLoading(false);
      return;
    }

    Promise.all([
      adminApi.stats(eventId).then(readStats).catch(() => ({ cards: [], cities: [] })),
      adminApi.checkpointStats(eventId).then(readCheckpointStats).catch(() => []),
    ])
      .then(([statsResult, checkpointResult]) => {
        setStats(statsResult);
        setCheckpoints(checkpointResult);
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId]);

  const publicLink = event?.slug ? `${window.location.origin}/events/${event.slug}` : null;
  const totalCard = stats.cards.find((card) => card.tone === 'navy');
  const totalRegistrations = totalCard?.value || 0;
  const maxCity = stats.cities[0]?.count || 1;

  const quickLinks = [
    { to: 'registrations', label: 'Registrations', text: 'Search, filter and export', icon: Users, show: can('registrations.view') },
    { to: 'payments', label: 'Payments', text: 'Verify screenshots', icon: CreditCard, show: can('payments.verify') },
    { to: 'checkpoints', label: 'Checkpoints', text: 'Gates and staff', icon: MapPin, show: can('checkpoints.manage') },
    { to: 'certificate', label: 'Certificate', text: 'Template and release', icon: Award, show: can('certificates.manage') },
  ].filter((item) => item.show);

  return (
    <>
      <PageHeader
        eyebrow="Event dashboard"
        title={event?.name}
        subtitle={
          event?.start_at ? (
            <span className="inline-flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-4 w-4 text-brand-500" />
                {formatDateRange(event.start_at, event.end_at)}
              </span>
              {event.venue_name && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-brand-500" />
                  {event.venue_name}
                </span>
              )}
            </span>
          ) : undefined
        }
        actions={
          <Button as={Link} to="/scanner" variant="accent" icon={QrCode}>
            Open scanner
          </Button>
        }
      />

      {publicLink && (
        <Card className="mb-8 flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <div className="flex gap-2">
              <Badge tone={event.is_published ? 'success' : 'neutral'} dot>
                {event.is_published ? 'Published' : 'Draft'}
              </Badge>
              <Badge tone={event.registration_open ? 'gold' : 'neutral'}>
                {event.registration_open ? 'Registrations open' : 'Registrations closed'}
              </Badge>
            </div>
            <p className="hidden truncate text-sm text-ink-400 md:block">{publicLink}</p>
          </div>
          <div className="flex gap-2">
            <CopyButton text={publicLink} label="Copy public link" />
            <Button as="a" href={publicLink} target="_blank" rel="noreferrer" variant="secondary" size="sm" icon={ExternalLink}>
              View page
            </Button>
          </div>
        </Card>
      )}

      {can('dashboard.view') ? (
        <>
          {loading ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
              {[0, 1, 2, 3].map((key) => (
                <Skeleton key={key} className="h-36 rounded-3xl" />
              ))}
            </div>
          ) : stats.cards.length > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
              {stats.cards.slice(0, 8).map((card, index) => (
                <StatCard
                  key={card.key}
                  label={card.label}
                  value={formatNumber(card.value)}
                  icon={card.icon}
                  tone={card.tone === 'navy' ? 'violet' : ['sky', 'mint', 'peach', 'white'][index % 4]}
                />
              ))}
            </div>
          ) : null}

          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader title="Checkpoint activity" subtitle="Scans recorded at each checkpoint" icon={ScanLine} />
              {loading ? (
                <div className="space-y-4 p-6">
                  <Skeleton className="h-10" />
                  <Skeleton className="h-10" />
                </div>
              ) : checkpoints.length === 0 ? (
                <EmptyState
                  icon={MapPin}
                  className="py-10"
                  title="No checkpoints yet"
                  text="Add checkpoints like Entry Gate or Food Area to start scanning."
                  action={
                    can('checkpoints.manage') && (
                      <Button as={Link} to="checkpoints" size="sm" variant="secondary">
                        Add checkpoints
                      </Button>
                    )
                  }
                />
              ) : (
                <div className="space-y-5 p-6">
                  {checkpoints.map((checkpoint) => (
                    <div key={checkpoint.id ?? checkpoint.name}>
                      <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                        <span className="flex items-center gap-2 font-semibold text-ink-800">
                          {checkpoint.name}
                          {!checkpoint.isActive && <Badge>Inactive</Badge>}
                        </span>
                        <span className="font-bold text-ink-900">
                          {formatNumber(checkpoint.count)}
                          {totalRegistrations > 0 && <span className="ml-1 font-normal text-ink-400">/ {formatNumber(totalRegistrations)}</span>}
                        </span>
                      </div>
                      <ProgressBar value={checkpoint.count} max={totalRegistrations || Math.max(...checkpoints.map((c) => c.count), 1)} />
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card>
              <CardHeader title="Top cities" subtitle="Where your attendees are coming from" icon={MapPin} />
              {loading ? (
                <div className="space-y-4 p-6">
                  <Skeleton className="h-8" />
                  <Skeleton className="h-8" />
                </div>
              ) : stats.cities.length === 0 ? (
                <EmptyState icon={MapPin} className="py-10" title="No city data yet" text="City-wise numbers will show here as people register." />
              ) : (
                <div className="space-y-4 p-6">
                  {stats.cities.slice(0, 8).map((city) => (
                    <div key={city.name} className="flex items-center gap-4">
                      <span className="w-28 shrink-0 truncate text-sm font-semibold text-ink-700">{city.name}</span>
                      <div className="h-8 flex-1 overflow-hidden rounded-lg bg-ink-50">
                        <div
                          className="flex h-full items-center justify-end rounded-lg bg-gradient-to-r from-brand-300 to-pink-200 px-3 text-xs font-bold text-ink-900 transition-all duration-700"
                          style={{ width: `${Math.max(12, (city.count / maxCity) * 100)}%` }}
                        >
                          {city.count}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </>
      ) : null}

      {quickLinks.length > 0 && (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {quickLinks.map((item) => (
            <Link key={item.to} to={item.to} className="group card flex items-center gap-4 p-5 transition hover:-translate-y-0.5 hover:border-brand-200">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
                <item.icon className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold text-ink-900">{item.label}</span>
                <span className="block truncate text-sm text-ink-400">{item.text}</span>
              </span>
              <ArrowRight className="h-5 w-5 text-ink-200 transition group-hover:translate-x-1 group-hover:text-brand-500" />
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
