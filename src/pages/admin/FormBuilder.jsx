import { useCallback, useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Edit3, Eye, EyeOff, ListChecks, Lock, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { adminApi } from '../../api/endpoints';
import { asList } from '../../lib/normalize';
import { toFieldKey } from '../../lib/format';
import { Badge, Button, Card, ConfirmDialog, EmptyState, Input, Modal, PageHeader, Select, Skeleton, Textarea, Toggle } from '../../components/ui';
import { useEvent } from './EventShell';

const FIELD_TYPES = [
  { value: 'text', label: 'Short text' },
  { value: 'textarea', label: 'Long text' },
  { value: 'number', label: 'Number' },
  { value: 'email', label: 'Email' },
  { value: 'mobile', label: 'Mobile number' },
  { value: 'date', label: 'Date' },
  { value: 'select', label: 'Dropdown' },
  { value: 'radio', label: 'Single choice' },
  { value: 'checkbox', label: 'Multiple choice' },
  { value: 'file', label: 'File upload' },
];

const CHOICE_TYPES = ['select', 'radio', 'checkbox'];

// The built-in City field can be typed in or picked from a list
const CITY_TYPES = [
  { value: 'text', label: 'Short text' },
  { value: 'select', label: 'Dropdown' },
];
// Name and mobile are always required. Email can be optional or hidden.
const LOCKED_KEYS = ['name', 'mobile'];
const typeLabel = (type) => FIELD_TYPES.find((item) => item.value === type)?.label || type;

const emptyField = {
  label: '',
  field_key: '',
  type: 'text',
  placeholder: '',
  help_text: '',
  optionsText: '',
  accept: 'image',
  is_required: false,
  is_active: true,
};

export default function FormBuilder() {
  const { eventId } = useEvent();

  const [fields, setFields] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyField);
  const [keyTouched, setKeyTouched] = useState(false);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [reordering, setReordering] = useState(false);

  const load = useCallback(async () => {
    try {
      const payload = await adminApi.formFields(eventId);
      setFields(asList(payload, 'fields', 'form_fields').sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.id - b.id));
    } catch {
      setFields([]);
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    load();
  }, [load]);

  const open = (field) => {
    setErrors({});
    setKeyTouched(Boolean(field));
    setEditing(field || 'new');
    setForm(
      field
        ? {
            label: field.label || '',
            field_key: field.field_key || '',
            type: field.type || 'text',
            placeholder: field.placeholder || '',
            help_text: field.help_text || '',
            optionsText: (field.options || []).map((option) => (typeof option === 'string' ? option : option.label)).join('\n'),
            accept: field.settings?.accept || 'image',
            is_required: Boolean(field.is_required),
            is_active: field.is_active !== false,
          }
        : emptyField
    );
  };

  const save = async () => {
    const found = {};
    const options = form.optionsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    if (!form.label.trim()) found.label = 'Please enter a label.';
    if (editing === 'new' && !form.field_key) found.field_key = 'Please enter a key.';
    if (CHOICE_TYPES.includes(form.type) && options.length < 2) found.optionsText = 'Please add at least two options, one per line.';
    setErrors(found);
    if (Object.keys(found).length) return;

    const body = {
      label: form.label.trim(),
      type: form.type,
      placeholder: form.placeholder.trim() || null,
      help_text: form.help_text.trim() || null,
      options: CHOICE_TYPES.includes(form.type) ? options : null,
      settings: form.type === 'file' ? { accept: form.accept, max_kb: 5120 } : null,
      is_required: form.is_required,
      is_active: form.is_active,
    };
    if (editing === 'new') body.field_key = form.field_key;

    setSaving(true);
    try {
      if (editing === 'new') {
        await adminApi.createField(eventId, { ...body, sort_order: (fields.length + 1) * 10 });
        toast.success('Field added to the form.');
      } else {
        await adminApi.updateField(eventId, editing.id, body);
        toast.success('Field saved.');
      }
      setEditing(null);
      load();
    } catch (error) {
      setErrors(error.fieldErrors || {});
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (field) => {
    try {
      await adminApi.updateField(eventId, field.id, { is_active: field.is_active === false });
      load();
    } catch {
      // Toast already shown
    }
  };

  const move = async (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= fields.length) return;

    const next = fields.slice();
    [next[index], next[target]] = [next[target], next[index]];
    setFields(next);
    setReordering(true);

    try {
      await adminApi.reorderFields(eventId, next.map((field) => field.id));
    } catch {
      load();
    } finally {
      setReordering(false);
    }
  };

  const remove = async () => {
    setDeleting(true);
    try {
      await adminApi.deleteField(eventId, toDelete.id);
      toast.success('Field removed.');
      setToDelete(null);
      load();
    } catch {
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const isSystem = editing && editing !== 'new' && editing.is_system;
  const isLocked = isSystem && LOCKED_KEYS.includes(editing.field_key);

  return (
    <>
      <PageHeader
        eyebrow="Registration"
        title="Registration form"
        subtitle="Name and mobile number are always required. Email can be optional. Add any extra questions you need."
        actions={
          <Button variant="accent" icon={Plus} onClick={() => open(null)}>
            Add field
          </Button>
        }
      />

      <Card className="overflow-hidden">
        {loading ? (
          <div className="space-y-3 p-5">
            {[0, 1, 2, 3].map((key) => (
              <Skeleton key={key} className="h-16" />
            ))}
          </div>
        ) : fields.length === 0 ? (
          <EmptyState icon={ListChecks} title="No fields yet" text="Add the questions people answer while registering." />
        ) : (
          <div className="divide-y divide-ink-50">
            {fields.map((field, index) => {
              const active = field.is_active !== false;

              return (
                <div key={field.id} className={`flex items-center gap-3 px-4 py-4 sm:px-6 ${active ? '' : 'bg-ink-50/40'}`}>
                  <div className="flex flex-col">
                    <button
                      type="button"
                      disabled={index === 0 || reordering}
                      onClick={() => move(index, -1)}
                      className="rounded-lg p-1.5 text-ink-300 hover:bg-ink-50 hover:text-ink-700 disabled:opacity-30"
                      aria-label="Move up"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={index === fields.length - 1 || reordering}
                      onClick={() => move(index, 1)}
                      className="rounded-lg p-1.5 text-ink-300 hover:bg-ink-50 hover:text-ink-700 disabled:opacity-30"
                      aria-label="Move down"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className={`font-bold ${active ? 'text-ink-900' : 'text-ink-400'}`}>{field.label}</p>
                      {field.is_required && <Badge tone="gold">Required</Badge>}
                      {field.is_system && (
                        <Badge>
                          <Lock className="h-3 w-3" /> Built-in
                        </Badge>
                      )}
                      {!active && <Badge>Hidden</Badge>}
                    </div>
                    <p className="mt-0.5 text-sm text-ink-400">
                      {typeLabel(field.type)} · <span className="font-mono text-xs">{field.field_key}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-1">
                    {!LOCKED_KEYS.includes(field.field_key) && (
                      <Button variant="ghost" size="icon" onClick={() => toggleActive(field)} aria-label={active ? 'Hide field' : 'Show field'} title={active ? 'Hide from form' : 'Show on form'}>
                        {active ? <Eye className="h-5 w-5" /> : <EyeOff className="h-5 w-5" />}
                      </Button>
                    )}
                    <Button variant="ghost" size="icon" onClick={() => open(field)} aria-label="Edit field">
                      <Edit3 className="h-5 w-5" />
                    </Button>
                    {!field.is_system && (
                      <Button variant="ghost" size="icon" className="text-red-500 hover:bg-red-50" onClick={() => setToDelete(field)} aria-label="Delete field">
                        <Trash2 className="h-5 w-5" />
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'Add a field' : 'Edit field'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button variant="accent" loading={saving} onClick={save}>
              {editing === 'new' ? 'Add field' : 'Save'}
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          <Input
            label="Question label"
            required
            autoFocus
            placeholder="T-shirt size"
            value={form.label}
            onChange={(event) => {
              const label = event.target.value;
              setForm((current) => ({ ...current, label, field_key: keyTouched ? current.field_key : toFieldKey(label) }));
              setErrors((current) => ({ ...current, label: undefined }));
            }}
            error={errors.label}
          />

          {editing === 'new' && (
            <Input
              label="Field key"
              required
              hint="Used in exports. Only small letters, numbers and underscores."
              value={form.field_key}
              onChange={(event) => {
                setKeyTouched(true);
                setForm({ ...form, field_key: toFieldKey(event.target.value) });
              }}
              error={errors.field_key}
            />
          )}

          {!isSystem && <Select label="Answer type" options={FIELD_TYPES} value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })} />}
          {isSystem && editing.field_key === 'city' && (
            <Select
              label="Answer type"
              hint="Choose Dropdown to give a list of cities."
              options={CITY_TYPES}
              value={form.type}
              onChange={(event) => setForm({ ...form, type: event.target.value })}
            />
          )}

          {CHOICE_TYPES.includes(form.type) && (
            <Textarea
              label="Options"
              required
              rows={8}
              hint={`One option per line. Up to 500 options. ${form.optionsText.split('\n').filter((line) => line.trim()).length} added.`}
              placeholder={'S\nM\nL\nXL'}
              value={form.optionsText}
              onChange={(event) => setForm({ ...form, optionsText: event.target.value })}
              error={errors.optionsText || errors.options}
            />
          )}

          {form.type === 'file' && !isSystem && (
            <Select
              label="Allowed files"
              options={[
                { value: 'image', label: 'Images only' },
                { value: 'document', label: 'Documents (PDF, Word)' },
              ]}
              value={form.accept}
              onChange={(event) => setForm({ ...form, accept: event.target.value })}
            />
          )}

          {!['radio', 'checkbox', 'file'].includes(form.type) && (
            <Input label="Placeholder" value={form.placeholder} onChange={(event) => setForm({ ...form, placeholder: event.target.value })} />
          )}
          <Input label="Help text" hint="Small note shown under the field." value={form.help_text} onChange={(event) => setForm({ ...form, help_text: event.target.value })} />

          <div className="divide-y divide-ink-50 rounded-2xl border border-ink-100 px-4">
            <Toggle
              label="Required"
              description={isLocked ? 'This built-in field is always required.' : 'People must answer this question.'}
              checked={isLocked ? true : form.is_required}
              disabled={isLocked}
              onChange={(value) => setForm({ ...form, is_required: value })}
            />
            <Toggle
              label="Show on form"
              description={isLocked ? 'This built-in field is always shown.' : 'Turn off to hide without deleting.'}
              checked={isLocked ? true : form.is_active}
              disabled={isLocked}
              onChange={(value) => setForm({ ...form, is_active: value })}
            />
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete this field?"
        message={`"${toDelete?.label}" will be removed from the form. Answers already given stay in old registrations.`}
        confirmLabel="Delete field"
        loading={deleting}
        onConfirm={remove}
        onClose={() => setToDelete(null)}
      />
    </>
  );
}