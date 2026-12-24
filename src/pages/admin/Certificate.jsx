import { useCallback, useEffect, useRef, useState } from 'react';
import { Award, Crosshair, Eye, ImagePlus, RefreshCw, Save } from 'lucide-react';
import { toast } from 'sonner';
import { adminApi } from '../../api/endpoints';
import { fetchObjectUrl } from '../../lib/download';
import { humanize, mediaUrl } from '../../lib/format';
import { Badge, Button, Card, CardHeader, FileInput, Input, PageHeader, PageLoader, Select, Toggle } from '../../components/ui';
import { useEvent } from './EventShell';

const DEFAULT_SETTINGS = {
  x: 50,
  y: 50,
  font_size: 48,
  color: '#111827',
  align: 'center',
  max_width: 80,
  font: 'noto-sans-bold',
  require_scan: false,
};

function RangeField({ label, value, min, max, step = 1, suffix = '', onChange }) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-sm">
        <span className="font-semibold text-ink-800">{label}</span>
        <span className="rounded-lg bg-ink-50 px-2 py-0.5 font-mono text-xs font-bold text-ink-700">
          {value}
          {suffix}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-2 w-full cursor-pointer appearance-none rounded-full bg-ink-100 accent-brand-500"
      />
    </div>
  );
}

export default function Certificate() {
  const { eventId } = useEvent();

  const [loading, setLoading] = useState(true);
  const [templateUrl, setTemplateUrl] = useState(null);
  const [released, setReleased] = useState(false);
  const [fonts, setFonts] = useState(['noto-sans-bold', 'noto-sans-regular']);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [template, setTemplate] = useState(null);
  const [sampleName, setSampleName] = useState('Sample Attendee Name');
  const [previewUrl, setPreviewUrl] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [releasing, setReleasing] = useState(false);
  const [errors, setErrors] = useState({});
  const [dirty, setDirty] = useState(false);
  const previewRef = useRef(null);

  const applyPayload = (payload) => {
    const data = payload?.data ?? payload ?? {};
    setTemplateUrl(mediaUrl(data.template_url));
    setReleased(Boolean(data.released));
    if (Array.isArray(data.fonts) && data.fonts.length) setFonts(data.fonts);
    setSettings({ ...DEFAULT_SETTINGS, ...(data.settings || {}) });
    return data;
  };

  const refreshPreview = useCallback(
    async (name = sampleName) => {
      setPreviewLoading(true);
      try {
        const url = await fetchObjectUrl(adminApi.certificatePreviewPath(eventId), { name: name || undefined });
        setPreviewUrl((old) => {
          if (old) URL.revokeObjectURL(old);
          return url;
        });
      } catch {
        // Toast already shown
      } finally {
        setPreviewLoading(false);
      }
    },
    [eventId, sampleName]
  );

  useEffect(() => {
    adminApi
      .certificate(eventId)
      .then((payload) => {
        const data = applyPayload(payload);
        if (data.template_url) refreshPreview();
      })
      .catch(() => {})
      .finally(() => setLoading(false));

    return () => {
      setPreviewUrl((old) => {
        if (old) URL.revokeObjectURL(old);
        return null;
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId]);

  const update = (key) => (value) => {
    setSettings((current) => ({ ...current, [key]: value }));
    setDirty(true);
  };

  const save = async () => {
    if (!template && !templateUrl) {
      setErrors({ template: 'Please upload a certificate template image first.' });
      toast.error('Please upload a certificate template image first.');
      return;
    }

    const formData = new FormData();
    if (template) formData.append('template', template);
    formData.append('x', settings.x);
    formData.append('y', settings.y);
    formData.append('font_size', settings.font_size);
    formData.append('color', settings.color);
    formData.append('align', settings.align);
    formData.append('max_width', settings.max_width);
    formData.append('font', settings.font);
    formData.append('require_scan', settings.require_scan ? '1' : '0');

    setSaving(true);
    setErrors({});

    try {
      const payload = await adminApi.saveCertificate(eventId, formData);
      applyPayload(payload);
      setTemplate(null);
      setDirty(false);
      toast.success('Certificate settings saved.');
      refreshPreview();
    } catch (error) {
      setErrors(error.fieldErrors || {});
    } finally {
      setSaving(false);
    }
  };

  const toggleRelease = async (value) => {
    setReleasing(true);
    try {
      const payload = await adminApi.releaseCertificate(eventId, value);
      applyPayload(payload);
      toast.success(value ? 'Certificates are now available to attendees.' : 'Certificates are hidden from attendees.');
    } catch {
      // Toast already shown
    } finally {
      setReleasing(false);
    }
  };

  // Click on the preview to place the name there
  const placeName = (event) => {
    const box = previewRef.current?.getBoundingClientRect();
    if (!box) return;
    const x = Math.round(((event.clientX - box.left) / box.width) * 1000) / 10;
    const y = Math.round(((event.clientY - box.top) / box.height) * 1000) / 10;
    setSettings((current) => ({ ...current, x: Math.min(100, Math.max(0, x)), y: Math.min(100, Math.max(0, y)) }));
    setDirty(true);
    toast.info('Position set. Save to see the result.', { id: 'position-hint' });
  };

  if (loading) return <PageLoader label="Loading certificate settings…" />;

  const hasTemplate = Boolean(templateUrl);

  return (
    <>
      <PageHeader
        eyebrow="After the event"
        title="Certificate"
        subtitle="Upload your design, place the name, preview and release it to attendees."
        actions={
          <Button variant="accent" icon={Save} loading={saving} onClick={save}>
            Save settings
          </Button>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_400px]">
        <div className="space-y-6">
          <Card className="overflow-hidden">
            <CardHeader
              title="Preview"
              subtitle={hasTemplate ? 'Click anywhere on the image to place the name there.' : 'Upload a template to see the preview.'}
              icon={Eye}
              actions={
                hasTemplate && (
                  <Button variant="secondary" size="sm" icon={RefreshCw} loading={previewLoading} onClick={() => refreshPreview()}>
                    Refresh
                  </Button>
                )
              }
            />
            <div className="bg-[repeating-conic-gradient(#f1f4f9_0%_25%,#ffffff_0%_50%)] bg-[length:24px_24px] p-4 sm:p-8">
              {previewUrl || templateUrl ? (
                <div ref={previewRef} className="relative mx-auto cursor-crosshair overflow-hidden rounded-xl shadow-2xl" onClick={placeName}>
                  <img src={previewUrl || templateUrl} alt="Certificate preview" className="block w-full select-none" draggable={false} />
                  <span
                    className="pointer-events-none absolute flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-brand-500/90 text-white shadow-lg ring-4 ring-white/70"
                    style={{ left: `${settings.x}%`, top: `${settings.y}%` }}
                  >
                    <Crosshair className="h-4 w-4" />
                  </span>
                  {previewLoading && (
                    <div className="absolute inset-0 flex items-center justify-center bg-white/50 backdrop-blur-[2px]">
                      <RefreshCw className="h-8 w-8 animate-spin text-brand-500" />
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex aspect-[1.414/1] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-ink-200 bg-white/70 text-center">
                  <ImagePlus className="h-10 w-10 text-ink-300" />
                  <p className="mt-3 font-semibold text-ink-600">No template yet</p>
                  <p className="text-sm text-ink-400">Upload a JPG or PNG design on the right.</p>
                </div>
              )}
            </div>
            {hasTemplate && (
              <div className="flex flex-col gap-3 border-t border-ink-50 p-5 sm:flex-row sm:items-end">
                <Input label="Sample name" className="flex-1" value={sampleName} onChange={(event) => setSampleName(event.target.value)} />
                <Button variant="secondary" icon={Eye} loading={previewLoading} onClick={() => refreshPreview(sampleName)}>
                  Preview this name
                </Button>
              </div>
            )}
            {dirty && (
              <p className="border-t border-brand-100 bg-brand-50 px-5 py-3 text-sm font-semibold text-brand-700">
                You have unsaved changes. Save to update the preview.
              </p>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card className={released ? 'border-emerald-200' : ''}>
            <div className="flex items-start gap-4 p-6">
              <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${released ? 'bg-emerald-500 text-white' : 'bg-ink-50 text-ink-300'}`}>
                <Award className="h-6 w-6" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-ink-900">Release to attendees</h3>
                  <Badge tone={released ? 'success' : 'neutral'} dot>
                    {released ? 'Live' : 'Hidden'}
                  </Badge>
                </div>
                <p className="mt-1 text-sm text-ink-400">
                  {released ? 'Attendees can download their certificate now.' : 'Attendees cannot download until you release it.'}
                </p>
              </div>
            </div>
            <div className="border-t border-ink-50 px-6 py-2">
              <Toggle label="Certificates released" checked={released} disabled={releasing || !hasTemplate} onChange={toggleRelease} />
            </div>
          </Card>

          <Card>
            <CardHeader title="Template" icon={ImagePlus} />
            <div className="p-6">
              <FileInput
                label="Certificate design"
                accept="image/png,image/jpeg"
                file={template}
                onChange={(file) => {
                  setTemplate(file);
                  setErrors({});
                  setDirty(true);
                }}
                error={errors.template}
                hint="JPG or PNG, 600 to 4000 px wide, up to 5 MB. Leave the name area empty in the design."
                compact
              />
            </div>
          </Card>

          <Card>
            <CardHeader title="Name style" icon={Crosshair} />
            <div className="space-y-6 p-6">
              <RangeField label="Horizontal position" value={settings.x} min={0} max={100} step={0.5} suffix="%" onChange={update('x')} />
              <RangeField label="Vertical position" value={settings.y} min={0} max={100} step={0.5} suffix="%" onChange={update('y')} />
              <RangeField label="Font size" value={settings.font_size} min={10} max={300} suffix="px" onChange={update('font_size')} />
              <RangeField label="Maximum width" value={settings.max_width} min={10} max={100} suffix="%" onChange={update('max_width')} />

              <div className="grid grid-cols-2 gap-4">
                <Select
                  label="Alignment"
                  options={[
                    { value: 'left', label: 'Left' },
                    { value: 'center', label: 'Center' },
                    { value: 'right', label: 'Right' },
                  ]}
                  value={settings.align}
                  onChange={(event) => update('align')(event.target.value)}
                  error={errors.align}
                />
                <Select
                  label="Font"
                  options={fonts.map((font) => ({ value: font, label: humanize(font) }))}
                  value={settings.font}
                  onChange={(event) => update('font')(event.target.value)}
                  error={errors.font}
                />
              </div>

              <div>
                <p className="mb-2 text-sm font-semibold text-ink-800">Text colour</p>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={settings.color}
                    onChange={(event) => update('color')(event.target.value.toUpperCase())}
                    className="h-12 w-16 cursor-pointer rounded-xl border border-ink-100 bg-white p-1"
                  />
                  <Input
                    className="flex-1"
                    value={settings.color}
                    maxLength={7}
                    onChange={(event) => update('color')(event.target.value)}
                    error={errors.color}
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-ink-100 px-4">
                <Toggle
                  label="Only for attendees who attended"
                  description="When on, people who were never scanned at any checkpoint do not get a certificate."
                  checked={Boolean(settings.require_scan)}
                  onChange={update('require_scan')}
                />
              </div>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
