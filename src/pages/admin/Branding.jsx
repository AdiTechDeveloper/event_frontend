import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ExternalLink, ImagePlus, MessageCircle, Palette, RotateCcw, Save, Trash2, Type } from 'lucide-react';
import { toast } from 'sonner';
import { adminApi } from '../../api/endpoints';
import { useEvent } from './EventShell';
import { mediaUrl } from '../../lib/format';
import { FONTS, PRESETS, loadThemeFonts, resolveTheme, themeVars } from '../../lib/theme';
import { Badge, Button, Card, CardHeader, FileInput, Input, PageHeader, Select, Skeleton, Textarea, Toggle, cx } from '../../components/ui';

const COLOR_FIELDS = [
  { key: 'primary', label: 'Accent colour', hint: 'Buttons, highlights and the open rings' },
  { key: 'background', label: 'Page background' },
  { key: 'text', label: 'Text and dark buttons' },
  { key: 'muted', label: 'Secondary text' },
];

const fontOptions = FONTS.map((font) => ({ value: font, label: font }));

function ColorField({ label, hint, value, onChange }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);

  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold text-ink-800">{label}</p>
      <div className="flex items-center gap-3">
        <label className="relative h-12 w-14 shrink-0 cursor-pointer overflow-hidden rounded-xl ring-1 ring-ink-100" style={{ background: value }}>
          <input type="color" value={value} onChange={(event) => onChange(event.target.value.toUpperCase())} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" aria-label={label} />
        </label>
        <input
          value={text}
          maxLength={7}
          onChange={(event) => {
            const next = event.target.value.toUpperCase();
            setText(next);
            if (/^#[0-9A-F]{6}$/.test(next)) onChange(next);
          }}
          className="h-12 w-full rounded-xl border border-ink-100 bg-white px-4 font-mono text-[15px] uppercase text-ink-900 shadow-sm focus:border-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-200/50"
        />
      </div>
      {hint && <p className="text-xs text-ink-400">{hint}</p>}
    </div>
  );
}

/** A small copy of the public page, drawn with the chosen colours and fonts. */
function ThemePreview({ theme, event, logoUrl, partnerUrl }) {
  const resolved = resolveTheme(theme);

  return (
    <div
      style={themeVars(theme)}
      data-event-theme={resolved.preset}
      data-heading-case={resolved.heading_uppercase ? 'upper' : undefined}
      className="overflow-hidden rounded-3xl bg-canvas font-sans text-ink-900 ring-1 ring-ink-100"
    >
      <div className="flex h-16 items-center justify-between gap-3 border-b border-ink-100 px-4">
        <div className="flex min-w-0 items-center gap-3">
          {logoUrl ? <img src={logoUrl} alt="" className="h-11 w-auto" /> : <span className="truncate font-display text-sm">{event?.name}</span>}
          {partnerUrl && (
            <>
              <span className="h-8 w-px bg-ink-200" />
              {resolved.partner_label && <span className="text-[8px] font-bold uppercase tracking-[0.16em] text-ink-400">{resolved.partner_label}</span>}
              <img src={partnerUrl} alt="" className="h-8 w-auto" />
            </>
          )}
        </div>
        <span className="rounded-lg bg-ink-900 px-3 py-1.5 text-xs font-semibold text-white">My pass</span>
      </div>

      <div className="relative h-24 overflow-hidden bg-gradient-to-br from-brand-100 via-canvas to-canvas">
        <span className="event-ring absolute -right-6 -top-10 h-32 w-32 border-[10px] text-brand-500/25" />
        <span className="absolute right-20 top-10 h-3 w-3 rounded-full bg-brand-500" />
      </div>

      <div className="space-y-4 p-5">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-brand-600">Register</p>
          <p className="mt-1 font-display text-2xl leading-tight text-ink-900">{event?.name || 'Event name'}</p>
          <p className="mt-1 text-sm text-ink-500">Fill in your details. Your QR pass is created instantly.</p>
        </div>
        <div className="rounded-xl border border-ink-100 bg-white px-3 py-2.5 text-sm text-ink-300">Full name</div>
        <div className="flex gap-2">
          <span className="flex-1 rounded-xl bg-gradient-to-r from-brand-500 to-brand-600 py-2.5 text-center text-sm font-semibold text-white">Register now</span>
          <span className="rounded-xl bg-ink-900 px-4 py-2.5 text-sm font-semibold text-white">Pass</span>
        </div>
      </div>
    </div>
  );
}

function fillSample(template, event) {
  const sample = {
    '{name}': 'Rahul Shah',
    '{event}': event?.name || 'Event name',
    '{registration_no}': 'TEC-0001',
    '{date}': 'Sunday, 7 February 2027, 10:00 AM',
    '{venue}': event?.venue_name || 'To be announced',
    '{pass_link}': 'https://your-site.com/ticket/…',
    '{payment_note}': '',
  };
  let text = template;
  Object.entries(sample).forEach(([key, value]) => {
    text = text.split(key).join(value);
  });
  return text.replace(/\n{3,}/g, '\n\n').trim();
}

const DRIVER_INFO = {
  log: { tone: 'warning', label: 'Test mode', text: 'Messages are written to storage/logs/laravel.log, nothing is sent yet.' },
  http: { tone: 'success', label: 'Live', text: 'Messages go out through your WhatsApp panel.' },
  meta: {
    tone: 'success',
    label: 'Live (Meta)',
    text: 'Messages go out with your approved Meta template "registration_thank_you". The wording is set in WhatsApp Manager, so the text below is not used.',
  },
  mart2meta: {
    tone: 'success',
    label: 'Live (Mart2Meta)',
    text: 'Messages go out with your approved Mart2Meta template. The wording is set in the panel, so the text below is not used.',
  },
  off: { tone: 'neutral', label: 'Not set up', text: 'Set WHATSAPP_DRIVER in the backend .env file to send messages.' },
};

export default function Branding() {
  const { event, eventId, reloadEvent } = useEvent();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [theme, setTheme] = useState(resolveTheme(null));
  const [logoUrl, setLogoUrl] = useState(null);
  const [partnerUrl, setPartnerUrl] = useState(null);
  const [partnerFile, setPartnerFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [welcomeOn, setWelcomeOn] = useState(true);
  const [message, setMessage] = useState('');
  const [defaultMessage, setDefaultMessage] = useState('');
  const [placeholders, setPlaceholders] = useState([]);
  const [driver, setDriver] = useState('log');
  const [errors, setErrors] = useState({});

  const apply = (payload) => {
    const data = payload?.data ?? payload;
    setTheme(resolveTheme(data.theme));
    setLogoUrl(mediaUrl(data.logo_url));
    setPartnerUrl(mediaUrl(data.partner_logo_url));
    setWelcomeOn(Boolean(data.whatsapp_welcome_enabled));
    setMessage(data.whatsapp_welcome_message || '');
    setDefaultMessage(data.whatsapp_default_message || '');
    setPlaceholders(data.whatsapp_placeholders || []);
    setDriver(data.whatsapp_driver || 'off');
  };

  useEffect(() => {
    adminApi
      .branding(eventId)
      .then(apply)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [eventId]);

  useEffect(() => {
    loadThemeFonts(theme);
  }, [theme]);

  const set = (key, value) => setTheme((current) => ({ ...current, [key]: value }));

  const choosePreset = (key) => {
    const { label, ...values } = PRESETS[key];
    setTheme((current) => ({ ...current, ...values, preset: key }));
  };

  const activePreset = useMemo(() => {
    const preset = PRESETS[theme.preset];
    if (!preset) return null;
    const same = ['primary', 'background', 'text', 'muted', 'heading_font', 'body_font', 'heading_uppercase'].every(
      (key) => String(preset[key]).toUpperCase() === String(theme[key]).toUpperCase()
    );
    return same ? theme.preset : null;
  }, [theme]);

  const uploadPartner = async () => {
    if (!partnerFile) return;
    setUploading(true);
    try {
      const payload = await adminApi.uploadPartnerLogo(eventId, partnerFile);
      setPartnerUrl(mediaUrl(payload.partner_logo_url));
      setPartnerFile(null);
      toast.success('Second logo saved.');
    } catch {
      // The toast is shown by the API layer
    } finally {
      setUploading(false);
    }
  };

  const removePartner = async () => {
    setUploading(true);
    try {
      await adminApi.removePartnerLogo(eventId);
      setPartnerUrl(null);
      toast.success('Second logo removed.');
    } catch {
      // The toast is shown by the API layer
    } finally {
      setUploading(false);
    }
  };

  const insertPlaceholder = (placeholder) => setMessage((current) => `${current}${current.endsWith(' ') || !current ? '' : ' '}${placeholder}`);

  const save = async () => {
    setSaving(true);
    setErrors({});
    try {
      const payload = await adminApi.saveBranding(eventId, {
        theme,
        whatsapp_welcome_enabled: welcomeOn,
        whatsapp_welcome_message: message,
      });
      apply(payload);
      reloadEvent?.();
      toast.success('Branding saved. The event pages now use this look.');
    } catch (error) {
      setErrors(error.fieldErrors || {});
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-20 rounded-3xl" />
        <Skeleton className="h-96 rounded-3xl" />
      </div>
    );
  }

  const driverInfo = DRIVER_INFO[driver] || DRIVER_INFO.off;

  return (
    <>
      <PageHeader
        eyebrow="Branding"
        title="Look and messages"
        subtitle="Colours, fonts and logos of this event's registration page, ticket and attendee pass, and the WhatsApp thank-you message."
        actions={
          <>
            {event?.slug && (
              <Button as="a" href={`/events/${event.slug}`} target="_blank" rel="noreferrer" variant="secondary" icon={ExternalLink}>
                Open event page
              </Button>
            )}
            <Button variant="accent" icon={Save} loading={saving} onClick={save}>
              Save changes
            </Button>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-6">
          {/* Colours and fonts */}
          <Card>
            <CardHeader icon={Palette} title="Colours and fonts" subtitle="Start from a ready look, then change anything you like." />
            <div className="space-y-6 p-6 pt-2">
              <div className="grid gap-3 sm:grid-cols-2">
                {Object.entries(PRESETS).map(([key, preset]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => choosePreset(key)}
                    className={cx(
                      'flex items-center gap-4 rounded-2xl p-4 text-left ring-2 transition',
                      activePreset === key ? 'ring-brand-500' : 'ring-ink-100 hover:ring-ink-200'
                    )}
                  >
                    <span className="flex shrink-0 overflow-hidden rounded-xl ring-1 ring-ink-100">
                      {[preset.background, preset.primary, preset.text].map((color) => (
                        <span key={color} className="h-12 w-6" style={{ background: color }} />
                      ))}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold text-ink-900">{preset.label}</span>
                      <span className="block text-sm text-ink-400">
                        {preset.heading_font} and {preset.body_font}
                      </span>
                    </span>
                    {activePreset === key && <CheckCircle2 className="h-6 w-6 shrink-0 text-brand-600" />}
                  </button>
                ))}
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                {COLOR_FIELDS.map((field) => (
                  <ColorField key={field.key} label={field.label} hint={field.hint} value={theme[field.key]} onChange={(value) => set(field.key, value)} />
                ))}
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <Select label="Heading font" options={fontOptions} value={theme.heading_font} onChange={(event) => set('heading_font', event.target.value)} error={errors['theme.heading_font']} />
                <Select label="Body font" options={fontOptions} value={theme.body_font} onChange={(event) => set('body_font', event.target.value)} error={errors['theme.body_font']} />
              </div>

              <Toggle
                label="Headings in capital letters"
                description="Like the TRIDENT brand book: ENTER THE POWER CIRCLE."
                checked={theme.heading_uppercase}
                onChange={(value) => set('heading_uppercase', value)}
              />
            </div>
          </Card>

          {/* Logos */}
          <Card>
            <CardHeader icon={ImagePlus} title="Logos in the header" subtitle="The event logo comes from Event settings. Add a second logo, for example the organiser." />
            <div className="space-y-5 p-6 pt-2">
              <div className="flex items-center gap-4 rounded-2xl bg-ink-50/60 p-4">
                {logoUrl ? (
                  <img src={logoUrl} alt="Event logo" className="h-16 w-16 rounded-xl bg-white object-contain p-1 ring-1 ring-ink-100" />
                ) : (
                  <span className="flex h-16 w-16 items-center justify-center rounded-xl bg-white text-ink-300 ring-1 ring-ink-100">
                    <ImagePlus className="h-6 w-6" />
                  </span>
                )}
                <div className="min-w-0 text-sm">
                  <p className="font-bold text-ink-900">Event logo</p>
                  <p className="text-ink-400">{logoUrl ? 'Shown first, at full size.' : 'Not added yet. Upload it in Event settings.'}</p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                <FileInput
                  label="Second logo (optional)"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  file={partnerFile}
                  onChange={setPartnerFile}
                  previewUrl={partnerUrl}
                  hint="PNG with a transparent background works best. Up to 2 MB. It is shown smaller than the event logo."
                  compact
                />
                <div className="flex gap-2 sm:pb-7">
                  {partnerFile && (
                    <Button variant="accent" loading={uploading} onClick={uploadPartner}>
                      Upload
                    </Button>
                  )}
                  {partnerUrl && !partnerFile && (
                    <Button variant="danger-soft" icon={Trash2} loading={uploading} onClick={removePartner}>
                      Remove
                    </Button>
                  )}
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <Input
                  label="Text next to the second logo"
                  placeholder="Presented by"
                  maxLength={60}
                  value={theme.partner_label}
                  onChange={(event) => set('partner_label', event.target.value)}
                  error={errors['theme.partner_label']}
                />
                <Input
                  label="Footer line"
                  icon={Type}
                  placeholder="Presented by BNI Poseidon · LT X4"
                  maxLength={200}
                  value={theme.footer_text}
                  onChange={(event) => set('footer_text', event.target.value)}
                  error={errors['theme.footer_text']}
                />
              </div>
            </div>
          </Card>

          {/* WhatsApp */}
          <Card>
            <CardHeader
              icon={MessageCircle}
              title="WhatsApp thank-you message"
              subtitle="Sent to the mobile number right after someone registers."
              actions={<Badge tone={driverInfo.tone} dot>{driverInfo.label}</Badge>}
            />
            <div className="space-y-5 p-6 pt-2">
              <p className="rounded-xl bg-ink-50/70 px-4 py-3 text-sm text-ink-500">{driverInfo.text}</p>

              <Toggle label="Send the thank-you message" description="Turn off if this event should not send WhatsApp messages." checked={welcomeOn} onChange={setWelcomeOn} />

              {welcomeOn && (
                <>
                  <Textarea
                    label="Message"
                    rows={10}
                    maxLength={1500}
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    error={errors.whatsapp_welcome_message}
                  />
                  <div>
                    <p className="mb-2 text-sm font-semibold text-ink-700">Tap to add details:</p>
                    <div className="flex flex-wrap gap-2">
                      {placeholders.map((placeholder) => (
                        <button
                          key={placeholder}
                          type="button"
                          onClick={() => insertPlaceholder(placeholder)}
                          className="rounded-lg bg-brand-50 px-3 py-2 font-mono text-xs font-bold text-brand-700 ring-1 ring-brand-100 hover:bg-brand-100"
                        >
                          {placeholder}
                        </button>
                      ))}
                      <Button variant="ghost" size="sm" icon={RotateCcw} onClick={() => setMessage(defaultMessage)}>
                        Use default text
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </Card>
        </div>

        {/* Live preview */}
        <div className="space-y-6 xl:sticky xl:top-6 xl:self-start">
          <Card className="p-5">
            <p className="eyebrow mb-4">Preview</p>
            <ThemePreview theme={theme} event={event} logoUrl={logoUrl} partnerUrl={partnerUrl} />
          </Card>

          {welcomeOn && (
            <Card className="p-5">
              <p className="eyebrow mb-4">WhatsApp preview</p>
              <div className="rounded-2xl bg-[#e7ddd3] p-4">
                <div className="ml-auto max-w-[92%] whitespace-pre-line rounded-2xl rounded-tr-sm bg-[#d9fdd3] px-4 py-3 text-sm leading-relaxed text-[#111b21] shadow-sm">
                  {fillSample(message || defaultMessage, event)}
                </div>
              </div>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
