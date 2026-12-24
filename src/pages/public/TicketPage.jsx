import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { CheckCircle2, Download, LogIn, PartyPopper, Ticket, UploadCloud } from 'lucide-react';
import { toast } from 'sonner';
import { publicApi } from '../../api/endpoints';
import { asItem } from '../../lib/normalize';
import { downloadFile } from '../../lib/download';
import { formatDateRange, mediaUrl, money } from '../../lib/format';
import { Button, Card, CopyButton, EmptyState, FileInput, PageLoader, PaymentBadge } from '../../components/ui';
import RazorpayPayBox from '../../components/RazorpayPayBox';
import { useEventBranding } from '../../layouts/PublicLayout';

export default function TicketPage() {
  const { token } = useParams();
  const location = useLocation();
  const justRegistered = Boolean(location.state?.justRegistered);

  const [registration, setRegistration] = useState(null);
  // Right after registering, the event page passes the event along, so the branding shows at once
  const [event, setEvent] = useState(location.state?.event || null);
  const [loading, setLoading] = useState(true);
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const load = async () => {
    try {
      const payload = await publicApi.registration(token, { silent: true });
      const loaded = asItem(payload, 'registration');
      setRegistration(loaded);

      const slug = loaded?.event?.slug;
      if (slug) {
        const result = await publicApi.eventWithBranding(slug).catch(() => null);
        setEvent(result?.event?.slug ? result.event : loaded.event);
      }
    } catch {
      setRegistration(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEventBranding(event?.slug ? event : null);

  const upload = async () => {
    if (!file) {
      setUploadError('Please choose the payment screenshot first.');
      return;
    }

    setUploading(true);
    setUploadError('');

    try {
      await publicApi.uploadPaymentScreenshot(token, file);
      toast.success('Payment screenshot uploaded. The team will verify it soon.');
      setFile(null);
      await load();
    } catch (error) {
      setUploadError(error.fieldErrors?.payment_screenshot || '');
    } finally {
      setUploading(false);
    }
  };

  if (loading) return <PageLoader label="Loading your pass…" />;

  if (!registration) {
    return (
      <div className="mx-auto max-w-xl px-5 py-20">
        <Card>
          <EmptyState
            icon={Ticket}
            title="Pass not found"
            text="This pass link is not valid. Log in with your registered mobile number to see your pass."
            action={
              <Button as={Link} to="/my/login" icon={LogIn}>
                Attendee login
              </Button>
            }
          />
        </Card>
      </div>
    );
  }

  const status = registration.payment_status;
  const needsPayment = event?.is_paid && (status === 'pending' || status === 'rejected');
  const hasScreenshot = Boolean(registration.payment_screenshot_url);

  return (
    <div className="mx-auto max-w-5xl px-5 py-12 sm:px-8 sm:py-16">
      {justRegistered && (
        <div className="mb-10 text-center animate-slide-up">
          <span className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/60 animate-pop">
            <PartyPopper className="h-8 w-8" />
          </span>
          <h1 className="heading-display text-4xl">You are registered</h1>
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,420px)_1fr]">
        <Card className="overflow-hidden animate-scale-in">
          <div className="pastel-band relative px-7 py-7">
            <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-brand-400/15" />
            <p className="relative text-xs font-bold uppercase tracking-[0.16em] text-brand-600">Entry pass</p>
            <h2 className="relative mt-2 font-display text-2xl font-semibold text-ink-900">{event?.name || registration.event?.name}</h2>
          </div>

          <div className="relative border-b-2 border-dashed border-ink-100">
            <span className="absolute -left-4 -top-4 h-8 w-8 rounded-full bg-canvas" />
            <span className="absolute -right-4 -top-4 h-8 w-8 rounded-full bg-canvas" />
          </div>

          <div className="flex flex-col items-center px-7 py-8">
            <div className="rounded-3xl bg-white p-4 shadow-lg ring-1 ring-ink-100">
              <img src={publicApi.qrImageUrl(token)} alt="Your QR code" className="h-56 w-56" />
            </div>
            <p className="mt-6 text-xl font-bold text-ink-900">{registration.name}</p>
            {registration.registration_no && (
              <p className="mt-1 rounded-full bg-brand-50 px-3 py-1 text-sm font-bold tracking-wide text-brand-700">{registration.registration_no}</p>
            )}
            <p className="text-sm text-ink-400">{registration.email}</p>
                       {/* Free events show no badge, paid events show the payment status */}
            {status !== 'not_required' && (
              <div className="mt-4">
                <PaymentBadge status={status} />
              </div>
            )}
            <Button
              variant="secondary"
              icon={Download}
              className="mt-6 w-full"
              onClick={() => downloadFile(publicApi.qrImagePath(token), { fallbackName: 'my-entry-pass.png' })}
            >
              Download QR code
            </Button>
          </div>
        </Card>

        <div className="space-y-6">
          {needsPayment && event?.payment_mode === 'razorpay' && <RazorpayPayBox token={token} onPaid={load} />}

          {needsPayment && event?.payment_mode !== 'razorpay' && (
            <Card className="p-6 sm:p-8 animate-slide-up">
              <p className="eyebrow mb-2">Complete your payment</p>
              <h3 className="text-xl font-bold text-ink-900">
                {status === 'rejected' ? 'Please upload a new payment screenshot' : 'Upload your payment screenshot'}
              </h3>
              {registration.payment_remark && status === 'rejected' && (
                <p className="mt-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">Note from the team: {registration.payment_remark}</p>
              )}

              <div className="mt-5 space-y-3 rounded-2xl bg-brand-50/70 p-5 ring-1 ring-brand-100">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm text-ink-500">Amount</span>
                  <span className="text-lg font-extrabold text-ink-900">{money(event.fee_amount)}</span>
                </div>
                {event.payment_upi_id && (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-sm text-ink-500">
                      UPI ID: <span className="font-bold text-ink-900">{event.payment_upi_id}</span>
                    </span>
                    <CopyButton text={event.payment_upi_id} label="Copy UPI ID" />
                  </div>
                )}
                {event.payment_qr_url && (
                  <div className="flex flex-col items-center rounded-xl bg-white p-4">
                    <img src={mediaUrl(event.payment_qr_url)} alt="Payment QR code" className="h-48 w-48 object-contain" />
                    <p className="mt-2 text-sm font-semibold text-ink-600">Scan with any UPI app to pay</p>
                  </div>
                )}
                {event.payment_instructions && (
                  <p className="whitespace-pre-line text-sm text-ink-500">{event.payment_instructions}</p>
                )}
              </div>

              {hasScreenshot && status === 'pending' ? (
                <p className="mt-5 flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
                  <CheckCircle2 className="h-5 w-5" /> Screenshot received. Verification is in progress.
                </p>
              ) : (
                <div className="mt-5 space-y-4">
                  <FileInput
                    label="Payment screenshot"
                    accept="image/*"
                    file={file}
                    onChange={(selected) => {
                      setFile(selected);
                      setUploadError('');
                    }}
                    error={uploadError}
                  />
                  <Button variant="accent" size="lg" className="w-full" icon={UploadCloud} loading={uploading} onClick={upload}>
                    Upload screenshot
                  </Button>
                </div>
              )}
            </Card>
          )}

          <Card className="p-6 sm:p-8">
            <p className="eyebrow mb-2">Good to know</p>
            <ul className="space-y-3 text-[15px] text-ink-600">
              <li className="flex gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-brand-500" />
                Your QR code is valid at every checkpoint, once per checkpoint.
              </li>
              <li className="flex gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-brand-500" />
                Log in anytime with your mobile number to see your pass, venue details and certificate.
              </li>
              <li className="flex gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-brand-500" />
                Keep your screen brightness high while scanning at the gate.
              </li>
            </ul>
            <Button
              as={Link}
              to={event?.slug ? `/my/login?event=${encodeURIComponent(event.slug)}` : '/my/login'}
              variant="secondary"
              icon={LogIn}
              className="mt-6"
            >
              See My QR Code
            </Button>
          </Card>
        </div>
      </div>
    </div>
  );
}
