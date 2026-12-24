import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, FileText, Image, MapPin, Save, Trash2, Wallet, ClipboardCheck } from 'lucide-react';
import { toast } from 'sonner';
import { adminApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { asItem } from '../../lib/normalize';
import { fromInputDateTime, mediaUrl, toInputDateTime } from '../../lib/format';
import { Badge, Button, Card, CardHeader, ConfirmDialog, CopyButton, FileInput, Input, PageHeader, Textarea, Toggle, cx } from '../../components/ui';
import { useEvent } from './EventShell';

function emptyForm() {
  return {
    name: '',
    short_description: '',
    description: '',
    start_at: '',
    end_at: '',
    venue_name: '',
    venue_address: '',
    map_url: '',
    is_published: false,
    registration_open: true,
    registration_deadline: '',
    is_paid: false,
    fee_amount: '',
    payment_upi_id: '',
    payment_instructions: '',
  };
}

function formFromEvent(event) {
  return {
    name: event.name || '',
    short_description: event.short_description || '',
    description: event.description || '',
    start_at: toInputDateTime(event.start_at),
    end_at: toInputDateTime(event.end_at),
    venue_name: event.venue_name || '',
    venue_address: event.venue_address || '',
    map_url: event.map_url || '',
    is_published: Boolean(event.is_published),
    registration_open: event.registration_open !== false,
    registration_deadline: toInputDateTime(event.registration_deadline),
    is_paid: Boolean(event.is_paid),
    fee_amount: event.fee_amount ?? '',
    payment_upi_id: event.payment_upi_id || '',
    payment_instructions: event.payment_instructions || '',
  };
}

function EditWrapper() {
  const context = useEvent();
  // The key makes React start a fresh form whenever another event is opened
  return <EventFormInner key={context.event?.id} mode="edit" event={context.event} reloadEvent={context.reloadEvent} />;
}

export default function EventForm({ mode }) {
  return mode === 'edit' ? <EditWrapper /> : <EventFormInner mode="create" />;
}

function EventFormInner({ mode, event, reloadEvent }) {
  const navigate = useNavigate();
  const { isSuperAdmin } = useAuth();
  const isEdit = mode === 'edit';

  const [form, setForm] = useState(() => (isEdit && event ? formFromEvent(event) : emptyForm()));
  const [banner, setBanner] = useState(null);
  const [brochure, setBrochure] = useState(null);
  const [logo, setLogo] = useState(null);
  const [paymentQr, setPaymentQr] = useState(null);
  const [payment, setPayment] = useState({
    payment_mode: 'manual',
    razorpay_key_id: '',
    razorpay_key_secret: '',
    razorpay_webhook_secret: '',
  });
  const [paymentInfo, setPaymentInfo] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  // Saved payment settings (secrets are never sent back, only whether they are saved)
  useEffect(() => {
    if (!isEdit || !event?.id) return;

    adminApi
      .paymentSettings(event.id, { silent: true })
      .then((payload) => {
        const info = payload?.data ?? payload;
        setPaymentInfo(info);
        setPayment((current) => ({
          ...current,
          payment_mode: info?.payment_mode || 'manual',
          razorpay_key_id: info?.razorpay_key_id || '',
        }));
      })
      .catch(() => setPaymentInfo(null));
  }, [isEdit, event?.id]);

  const setPay = (key) => (valueOrEvent) => {
    const value = valueOrEvent?.target ? valueOrEvent.target.value : valueOrEvent;
    setPayment((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  /** Logo and payment settings are saved after the main event details. */
  const saveExtras = async (eventId) => {
    if (logo) {
      await adminApi.uploadLogo(eventId, logo);
    }

    if (form.is_paid) {
      const paymentData = new FormData();
      paymentData.append('payment_mode', payment.payment_mode);
      if (payment.razorpay_key_id.trim()) paymentData.append('razorpay_key_id', payment.razorpay_key_id.trim());
      if (payment.razorpay_key_secret.trim()) paymentData.append('razorpay_key_secret', payment.razorpay_key_secret.trim());
      if (payment.razorpay_webhook_secret.trim()) paymentData.append('razorpay_webhook_secret', payment.razorpay_webhook_secret.trim());
      if (paymentQr) paymentData.append('payment_qr', paymentQr);

      const payload = await adminApi.savePaymentSettings(eventId, paymentData);
      setPaymentInfo(payload?.data ?? payload);
      setPayment((current) => ({ ...current, razorpay_key_secret: '', razorpay_webhook_secret: '' }));
    }
  };
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const set = (key) => (valueOrEvent) => {
    const value = valueOrEvent?.target ? valueOrEvent.target.value : valueOrEvent;
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const validate = () => {
    const found = {};
    if (!form.name.trim()) found.name = 'Please enter the event name.';
    if (!form.start_at) found.start_at = 'Please choose when the event starts.';
    if (!form.end_at) found.end_at = 'Please choose when the event ends.';
    if (form.start_at && form.end_at && form.end_at < form.start_at) found.end_at = 'The end time must be after the start time.';
    if (form.is_paid && !(Number(form.fee_amount) > 0)) found.fee_amount = 'Please enter the entry fee.';
    if (form.is_paid && payment.payment_mode === 'razorpay') {
      if (!payment.razorpay_key_id.trim()) found.razorpay_key_id = 'Please enter the Razorpay Key ID.';
      if (!payment.razorpay_key_secret.trim() && !paymentInfo?.has_key_secret) {
        found.razorpay_key_secret = 'Please enter the Razorpay Key Secret.';
      }
    }
    setErrors(found);
    return found;
  };

  const submit = async (submitEvent) => {
    submitEvent.preventDefault();

    if (Object.keys(validate()).length) {
      toast.error('Please check the highlighted fields.');
      return;
    }

    const formData = new FormData();
    for (const [key, value] of Object.entries(form)) {
      if (typeof value === 'boolean') {
        formData.append(key, value ? '1' : '0');
      } else if (['start_at', 'end_at', 'registration_deadline'].includes(key)) {
        formData.append(key, fromInputDateTime(value));
      } else {
        formData.append(key, value ?? '');
      }
    }
    if (banner) formData.append('banner', banner);
    if (brochure) formData.append('brochure', brochure);

    setSaving(true);

    try {
      if (isEdit) {
        await adminApi.updateEvent(event.id, formData);
        await saveExtras(event.id);
        toast.success('Event saved.');
        setBanner(null);
        setBrochure(null);
        setLogo(null);
        setPaymentQr(null);
        await reloadEvent();
      } else {
        const payload = await adminApi.createEvent(formData);
        const created = asItem(payload, 'event');

        if (created?.id) {
          try {
            await saveExtras(created.id);
          } catch {
            // The event exists, so open its settings to fix the logo or payment details there
            toast.info('The event was created. Please check the logo or payment settings once more.');
            navigate(`/admin/events/${created.id}/settings`, { replace: true });
            return;
          }
        }

        toast.success('Event created. Next, set up the registration form.');
        navigate(created?.id ? `/admin/events/${created.id}` : '/admin', { replace: true });
      }
    } catch (error) {
      setErrors(error.fieldErrors || {});
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    setDeleting(true);
    try {
      await adminApi.deleteEvent(event.id);
      toast.success('Event deleted.');
      navigate('/admin', { replace: true });
    } catch {
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      <PageHeader
        eyebrow={isEdit ? 'Event settings' : 'New event'}
        title={isEdit ? 'Edit event details' : 'Create an event'}
        subtitle="These details appear on the public event page and on attendee passes."
        actions={
          <Button type="submit" variant="accent" icon={Save} loading={saving}>
            {isEdit ? 'Save changes' : 'Create event'}
          </Button>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Basic information" icon={FileText} />
            <div className="space-y-5 p-6">
              <Input label="Event name" required value={form.name} onChange={set('name')} error={errors.name} placeholder="Business Networking Meet 2027" />
              <Input
                label="Short description"
                value={form.short_description}
                onChange={set('short_description')}
                error={errors.short_description}
                maxLength={255}
                hint="One line shown on event cards."
              />
              <Textarea label="Full description" rows={6} value={form.description} onChange={set('description')} error={errors.description} />
            </div>
          </Card>

          <Card>
            <CardHeader title="Schedule" icon={CalendarDays} />
            <div className="grid gap-5 p-6 sm:grid-cols-2">
              <Input label="Starts at" type="datetime-local" required value={form.start_at} onChange={set('start_at')} error={errors.start_at} />
              <Input label="Ends at" type="datetime-local" required value={form.end_at} onChange={set('end_at')} error={errors.end_at} />
            </div>
          </Card>

          <Card>
            <CardHeader title="Venue" icon={MapPin} />
            <div className="space-y-5 p-6">
              <Input label="Venue name" value={form.venue_name} onChange={set('venue_name')} error={errors.venue_name} />
              <Input label="Venue address" value={form.venue_address} onChange={set('venue_address')} error={errors.venue_address} />
              <Input
                label="Google Maps link"
                type="url"
                value={form.map_url}
                onChange={set('map_url')}
                error={errors.map_url}
                placeholder="https://maps.google.com/..."
              />
            </div>
          </Card>

          <Card>
            <CardHeader title="Payment" icon={Wallet} />
            <div className="space-y-5 p-6">
              <Toggle
                label="This is a paid event"
                description="Attendees still get their QR pass immediately. You verify payments separately."
                checked={form.is_paid}
                onChange={set('is_paid')}
              />
              {form.is_paid && (
                <div className="space-y-5 animate-fade-in">
                  <div className="grid gap-5 sm:grid-cols-2">
                    <Input
                      label="Entry fee (₹)"
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      value={form.fee_amount}
                      onChange={set('fee_amount')}
                      error={errors.fee_amount}
                    />
                  </div>

                  <div>
                    <p className="mb-2 text-sm font-semibold text-ink-800">How will people pay?</p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {[
                        {
                          value: 'manual',
                          title: 'UPI ID or QR + screenshot',
                          text: 'People pay to your UPI and upload a screenshot. You verify it in Payments.',
                        },
                        {
                          value: 'razorpay',
                          title: 'Razorpay (automatic)',
                          text: 'Each person gets a QR for the exact fee. Payment is confirmed automatically.',
                        },
                      ].map((option) => {
                        const selected = payment.payment_mode === option.value;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() => setPay('payment_mode')(option.value)}
                            className={cx(
                              'rounded-2xl border p-4 text-left transition',
                              selected ? 'border-brand-400 bg-brand-50 ring-4 ring-brand-100' : 'border-ink-100 bg-white hover:border-ink-200'
                            )}
                          >
                            <span className="block font-bold text-ink-900">{option.title}</span>
                            <span className="mt-1 block text-sm text-ink-500">{option.text}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {payment.payment_mode === 'manual' ? (
                    <div className="space-y-5 animate-fade-in">
                      <Input label="UPI ID" value={form.payment_upi_id} onChange={set('payment_upi_id')} error={errors.payment_upi_id} placeholder="business@upi" />
                      <FileInput
                        label="Payment QR code (optional)"
                        accept="image/*"
                        file={paymentQr}
                        onChange={setPaymentQr}
                        error={errors.payment_qr}
                        previewUrl={mediaUrl(paymentInfo?.payment_qr_url || event?.payment_qr_url)}
                        hint="Your UPI QR image. It is shown in the registration form so people can scan and pay."
                      />
                    </div>
                  ) : (
                    <div className="space-y-5 rounded-2xl border border-brand-100 bg-brand-50/40 p-5 animate-fade-in">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-bold text-ink-900">Razorpay account</p>
                        {paymentInfo?.online_payment_ready ? (
                          <Badge tone="success" dot>
                            Connected
                          </Badge>
                        ) : (
                          <Badge tone="warning" dot>
                            Not connected yet
                          </Badge>
                        )}
                      </div>
                      <Input
                        label="Key ID"
                        required
                        placeholder="rzp_live_xxxxxxxx"
                        value={payment.razorpay_key_id}
                        onChange={setPay('razorpay_key_id')}
                        error={errors.razorpay_key_id}
                        hint="Razorpay Dashboard → Account & Settings → API Keys."
                      />
                      <Input
                        label="Key Secret"
                        type="password"
                        autoComplete="new-password"
                        required={!paymentInfo?.has_key_secret}
                        placeholder={paymentInfo?.has_key_secret ? 'Saved. Leave empty to keep it.' : ''}
                        value={payment.razorpay_key_secret}
                        onChange={setPay('razorpay_key_secret')}
                        error={errors.razorpay_key_secret}
                        hint="The keys are checked with Razorpay when you save. The secret is stored encrypted."
                      />
                      <Input
                        label="Webhook secret"
                        type="password"
                        autoComplete="new-password"
                        placeholder={paymentInfo?.has_webhook_secret ? 'Saved. Leave empty to keep it.' : 'Any strong text you also type in Razorpay'}
                        value={payment.razorpay_webhook_secret}
                        onChange={setPay('razorpay_webhook_secret')}
                        error={errors.razorpay_webhook_secret}
                      />
                      {paymentInfo?.webhook_url && (
                        <div className="rounded-xl bg-white p-4 ring-1 ring-ink-100">
                          <p className="text-sm font-semibold text-ink-800">Webhook URL for Razorpay</p>
                          <p className="mt-1 break-all font-mono text-xs text-ink-500">{paymentInfo.webhook_url}</p>
                          <div className="mt-3">
                            <CopyButton text={paymentInfo.webhook_url} label="Copy URL" />
                          </div>
                          <p className="mt-3 text-xs text-ink-400">
                            In Razorpay: Account &amp; Settings → Webhooks → Add new webhook. Paste this URL, type the same webhook
                            secret, and tick the event qr_code.credited. Payments are also checked from the pass page every few
                            seconds, so they are confirmed even before the webhook is set up.
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                  <Textarea
                    label="Payment instructions"
                    rows={3}
                    value={form.payment_instructions}
                    onChange={set('payment_instructions')}
                    error={errors.payment_instructions}
                  />
                </div>
              )}
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Visibility" icon={ClipboardCheck} />
            <div className="divide-y divide-ink-50 px-6 py-2">
              <Toggle label="Published" description="Show this event on the public site." checked={form.is_published} onChange={set('is_published')} />
              <Toggle
                label="Registrations open"
                description="Allow new people to register."
                checked={form.registration_open}
                onChange={set('registration_open')}
              />
              <div className="py-4">
                <Input
                  label="Registration deadline"
                  type="datetime-local"
                  value={form.registration_deadline}
                  onChange={set('registration_deadline')}
                  error={errors.registration_deadline}
                  hint="Optional. Registrations close automatically after this."
                />
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Media" icon={Image} />
            <div className="space-y-5 p-6">
              <FileInput
                label="Banner image"
                accept="image/*"
                file={banner}
                onChange={setBanner}
                error={errors.banner}
                previewUrl={mediaUrl(event?.banner_url)}
                hint="Wide image, about 1600 × 900 px."
              />
              <FileInput
                label="Event logo (optional)"
                accept="image/*"
                file={logo}
                onChange={setLogo}
                error={errors.logo}
                previewUrl={mediaUrl(event?.logo_url)}
                hint="Square image, shown above the event name. PNG with a clear background looks best."
              />
              <FileInput
                label="Brochure (PDF)"
                accept=".pdf"
                file={brochure}
                onChange={setBrochure}
                error={errors.brochure}
                hint={event?.brochure_url ? 'A brochure is already uploaded. Choose a file to replace it.' : undefined}
              />
            </div>
          </Card>

          {isEdit && isSuperAdmin && (
            <Card className="border-red-100 p-6">
              <h3 className="font-bold text-ink-900">Delete event</h3>
              <p className="mt-1 text-sm text-ink-400">This removes the event with all registrations, checkpoints and scans. It cannot be undone.</p>
              <Button variant="danger-soft" icon={Trash2} className="mt-4" onClick={() => setConfirmDelete(true)}>
                Delete this event
              </Button>
            </Card>
          )}
        </div>
      </div>

      <div className="sticky bottom-4 mt-8 flex justify-end">
        <Button type="submit" variant="accent" size="lg" icon={Save} loading={saving} className="shadow-2xl">
          {isEdit ? 'Save changes' : 'Create event'}
        </Button>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this event?"
        message={`"${event?.name}" and everything in it will be deleted permanently. This cannot be undone.`}
        confirmLabel="Delete permanently"
        loading={deleting}
        onConfirm={remove}
        onClose={() => setConfirmDelete(false)}
      />
    </form>
  );
}
