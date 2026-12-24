import { useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Circle,
  Download,
  FileDown,
  Lock,
  MapPin,
  Maximize2,
  Navigation,
  Ticket,
} from 'lucide-react';
import { attendeeApi, publicApi } from '../api/endpoints';
import { downloadFile } from '../lib/download';
import { formatTime, mediaUrl } from '../lib/format';
import { Link } from 'react-router-dom';
import { CreditCard } from 'lucide-react';
import { Badge, Button, Card, EmptyState, Modal, PaymentBadge, ProgressBar, Skeleton, cx } from './ui';

function QuickAction({ icon: Icon, label, href, onClick, disabled, loading, tone = 'bg-brand-50 text-brand-600' }) {
  const content = (
    <>
      <span className={cx('flex h-12 w-12 items-center justify-center rounded-2xl', disabled ? 'bg-ink-50 text-ink-300' : tone)}>
        <Icon className={cx('h-5 w-5', loading && 'animate-pulse')} />
      </span>
      <span className={cx('text-sm font-semibold', disabled ? 'text-ink-300' : 'text-ink-700')}>{label}</span>
    </>
  );

  const className =
    'flex flex-col items-center gap-2 rounded-2xl bg-white p-4 text-center shadow-sm ring-1 ring-ink-100 transition hover:-translate-y-0.5 hover:ring-brand-200 disabled:cursor-not-allowed disabled:hover:translate-y-0';

  if (href && !disabled) {
    return (
      <a href={href} target="_blank" rel="noreferrer" className={className}>
        {content}
      </a>
    );
  }

  return (
    <button type="button" onClick={onClick} disabled={disabled} className={className}>
      {content}
    </button>
  );
}

/**
 * Everything an attendee needs on one screen: QR first, then venue, certificate and progress.
 * Used by the dashboard (no extra click) and by the direct pass link.
 */
export default function PassView({ registrationId }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [qrOpen, setQrOpen] = useState(false);
  const [downloading, setDownloading] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);

    attendeeApi
      .registration(registrationId)
      .then((payload) => active && setData(payload?.data ?? payload))
      .catch(() => active && setData(null))
      .finally(() => active && setLoading(false));

    return () => {
      active = false;
    };
  }, [registrationId]);

  if (loading) {
    return (
      <div className="grid gap-6 lg:grid-cols-[400px_1fr]">
        <Skeleton className="h-[480px] rounded-3xl" />
        <div className="space-y-6">
          <Skeleton className="h-28 rounded-3xl" />
          <Skeleton className="h-64 rounded-3xl" />
        </div>
      </div>
    );
  }

  if (!data?.registration) {
    return (
      <Card>
        <EmptyState icon={Ticket} title="Pass not found" text="Please go back and choose your event again." />
      </Card>
    );
  }

  const { registration, event, checkpoints = [], progress = { scanned: 0, total: 0 }, certificate = {} } = data;
  const qrUrl = mediaUrl(registration.qr_image_url);
  const brochure = mediaUrl(event?.brochure_url);
  const percent = progress.total ? Math.round((progress.scanned / progress.total) * 100) : 0;

  const download = async (kind) => {
    setDownloading(kind);
    try {
      if (kind === 'certificate') {
        await downloadFile(attendeeApi.certificatePath(registration.id), { fallbackName: 'certificate.png' });
      } else {
        await downloadFile(publicApi.qrImagePath(registration.qr_token), {
          fallbackName: `${registration.registration_no || 'entry-pass'}.png`,
        });
      }
    } catch {
      // The toast is already shown by the API layer
    } finally {
      setDownloading('');
    }
  };

  return (
    <div className="space-y-6 animate-slide-up">
      {/* Event summary */}
      <Card className="overflow-hidden">
        <div className="pastel-band flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:p-8">
          {event?.logo_url && (
            <img src={mediaUrl(event.logo_url)} alt="" className="h-16 w-16 shrink-0 rounded-2xl bg-white object-contain p-1.5 shadow-sm" />
          )}
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-2xl font-semibold text-ink-900 sm:text-3xl">{event?.name}</h2>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-ink-500">
                           
              {event?.venue_name && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-brand-500" />
                  {event.venue_name}
                </span>
              )}
            </div>
          </div>
          {/* Free events show no badge, paid events show the payment status */}
          {registration.payment_status && registration.payment_status !== 'not_required' && (
            <div className="self-start sm:self-center">
              <PaymentBadge status={registration.payment_status} />
            </div>
          )}
        </div>
      </Card>

      {event?.payment_mode === 'razorpay' && ['pending', 'rejected'].includes(registration.payment_status) && (
        <Card className="flex flex-col gap-4 border-amber-200 bg-amber-50/60 p-5 sm:flex-row sm:items-center">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-amber-600 shadow-sm">
            <CreditCard className="h-6 w-6" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-bold text-ink-900">Your payment is not complete yet</p>
            <p className="text-sm text-ink-500">Scan the payment QR with any UPI app. It is confirmed automatically.</p>
          </div>
          <Button as={Link} to={`/ticket/${registration.qr_token}`} variant="accent">
            Pay now
          </Button>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-[400px_1fr]">
        {/* Entry pass */}
        <Card className="overflow-hidden lg:self-start">
          <div className="flex flex-col items-center px-6 pb-7 pt-8 text-center">
            <p className="eyebrow">Your entry pass</p>
            <button
              type="button"
              onClick={() => setQrOpen(true)}
              className="group relative mt-5 rounded-3xl bg-white p-4 shadow-[0_20px_40px_-20px_color-mix(in_srgb,var(--color-brand-500)_45%,transparent)] ring-1 ring-brand-100 transition hover:ring-brand-300"
              aria-label="Show QR code full screen"
            >
              <img src={qrUrl} alt="Your QR code" className="h-60 w-60" />
              <span className="absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-md">
                <Maximize2 className="h-4 w-4" />
              </span>
            </button>
            <p className="mt-5 text-xl font-bold text-ink-900">{registration.name}</p>
            {registration.registration_no && (
              <p className="mt-1.5 rounded-full bg-brand-50 px-4 py-1 text-sm font-bold tracking-wider text-brand-700">
                {registration.registration_no}
              </p>
            )}
            <p className="mt-3 text-sm text-ink-400">Show this code at every checkpoint. Tap it to make it bigger.</p>
            <div className="mt-5 grid w-full grid-cols-2 gap-3">
              <Button variant="accent" icon={Maximize2} onClick={() => setQrOpen(true)}>
                Full screen
              </Button>
              <Button variant="secondary" icon={Download} loading={downloading === 'qr'} onClick={() => download('qr')}>
                Save QR
              </Button>
            </div>
          </div>
        </Card>

        <div className="space-y-6">
          {/* Quick actions */}
          <div className="grid grid-cols-3 gap-3">
            <QuickAction icon={Navigation} label="Directions" href={event?.map_url} disabled={!event?.map_url} tone="bg-sky2-100 text-sky2-500" />
            <QuickAction icon={FileDown} label="Brochure" href={brochure} disabled={!brochure} tone="bg-peach-100 text-peach-500" />
            <QuickAction
              icon={certificate.available ? Award : Lock}
              label="Certificate"
              disabled={!certificate.available}
              loading={downloading === 'certificate'}
              onClick={() => download('certificate')}
              tone="bg-mint-100 text-mint-500"
            />
          </div>

          {/* Certificate */}
          <Card className={cx('overflow-hidden', certificate.available && 'border-brand-200')}>
            <div
              className={cx(
                'flex flex-col gap-4 p-6 sm:flex-row sm:items-center',
                certificate.available && 'bg-gradient-to-br from-brand-50 via-white to-pink-50/50'
              )}
            >
              <span
                className={cx(
                  'flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl',
                  certificate.available ? 'bg-gradient-to-br from-brand-400 to-pink-400 text-white shadow-lg shadow-brand-500/30' : 'bg-ink-50 text-ink-300'
                )}
              >
                {certificate.available ? <Award className="h-7 w-7" /> : <Lock className="h-6 w-6" />}
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-lg font-bold text-ink-900">Certificate of participation</h3>
                <p className="mt-0.5 text-sm text-ink-400">
                  {certificate.available
                    ? 'Your certificate is ready to download.'
                    : certificate.reason || 'Your certificate will be available here after the event.'}
                </p>
              </div>
              {certificate.available && (
                <Button variant="accent" icon={Download} loading={downloading === 'certificate'} onClick={() => download('certificate')}>
                  Download
                </Button>
              )}
            </div>
          </Card>

          {/* Checkpoint progress */}
          <Card>
            <div className="flex items-center justify-between gap-4 px-6 pt-6">
              <div>
                <h3 className="text-lg font-bold text-ink-900">Checkpoint progress</h3>
                <p className="text-sm text-ink-400">
                  {progress.scanned} of {progress.total} completed
                </p>
              </div>
              <span className="font-display text-3xl font-semibold text-ink-900">{percent}%</span>
            </div>
            <div className="px-6 pt-4">
              <ProgressBar value={progress.scanned} max={progress.total} />
            </div>

            {checkpoints.length === 0 ? (
              <p className="px-6 py-8 text-sm text-ink-400">Checkpoints will appear here once the event team sets them up.</p>
            ) : (
              <ol className="grid gap-3 p-6 sm:grid-cols-2">
                {checkpoints.map((checkpoint) => (
                  <li
                    key={checkpoint.id}
                    className={cx(
                      'flex items-center gap-3 rounded-2xl p-4 ring-1',
                      checkpoint.scanned ? 'bg-mint-50 ring-emerald-100' : 'bg-white ring-ink-100'
                    )}
                  >
                    <span
                      className={cx(
                        'flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
                        checkpoint.scanned ? 'bg-emerald-500 text-white' : 'bg-ink-50 text-ink-300'
                      )}
                    >
                      {checkpoint.scanned ? <CheckCircle2 className="h-5 w-5" /> : <Circle className="h-4 w-4" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className={cx('truncate font-bold', checkpoint.scanned ? 'text-ink-900' : 'text-ink-500')}>{checkpoint.name}</p>
                      <p className={cx('text-xs', checkpoint.scanned ? 'font-semibold text-emerald-600' : 'text-ink-300')}>
                        {checkpoint.scanned ? `Done at ${formatTime(checkpoint.scanned_at)}` : 'Not yet'}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Card>

          {/* Venue and details */}
          <Card className="grid gap-6 p-6 sm:grid-cols-2">
            <div>
              <p className="eyebrow mb-3">Venue</p>
              <p className="font-bold text-ink-900">{event?.venue_name || 'To be announced'}</p>
              {event?.venue_address && <p className="mt-1 text-sm text-ink-400">{event.venue_address}</p>}
            </div>
            <div>
              <p className="eyebrow mb-3">Your details</p>
              <dl className="space-y-1.5 text-sm">
                {[
                  ['Mobile', registration.mobile],
                  ['Email', registration.email],
                  ['City', registration.city],
                ]
                  .filter(([, value]) => value)
                  .map(([label, value]) => (
                    <div key={label} className="flex gap-2">
                      <dt className="w-14 shrink-0 text-ink-400">{label}</dt>
                      <dd className="min-w-0 break-words font-semibold text-ink-800">{value}</dd>
                    </div>
                  ))}
              </dl>
            </div>
          </Card>
        </div>
      </div>

      <Modal open={qrOpen} onClose={() => setQrOpen(false)} title={registration.name} subtitle={registration.registration_no || 'Show this code at the checkpoint'} size="sm">
        <div className="flex flex-col items-center">
          <img src={qrUrl} alt="Your QR code" className="w-full max-w-xs" />
          <Badge tone="gold" className="mt-4">
            Keep your screen brightness high
          </Badge>
        </div>
      </Modal>
    </div>
  );
}
