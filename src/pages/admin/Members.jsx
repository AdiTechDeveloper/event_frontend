import { useCallback, useEffect, useRef, useState } from 'react';
import { Pencil, Plus, Save, Search, Trash2, Upload, UsersRound } from 'lucide-react';
import { toast } from 'sonner';
// Version 9: the first sheet of an Excel file as rows of cells
import { readSheet } from 'read-excel-file/browser';
import { adminApi } from '../../api/endpoints';
import { asList, asPage } from '../../lib/normalize';
import DataTable from '../../components/DataTable';
import { Button, Card, Checkbox, ConfirmDialog, Input, Modal, PageHeader, Select, Toggle } from '../../components/ui';
import { useEvent } from './EventShell';

const emptyMember = { name: '', mobile: '', company: '', city: '', email: '' };

// Excel column names that are understood, in any letter case
const COLUMN_NAMES = {
  name: ['name', 'member name', 'full name', 'member'],
  mobile: ['mobile', 'phone', 'mobile number', 'phone number', 'contact', 'whatsapp'],
  company: ['company', 'company name', 'firm', 'business', 'business name'],
  city: ['city', 'location'],
  email: ['email', 'email id', 'e-mail', 'email address'],
};

/** Turns the rows of an Excel sheet into members, using the header row to find the columns. */
function rowsToMembers(rows) {
  const headerIndex = rows.findIndex((row) => row.some((cell) => cell && COLUMN_NAMES.name.includes(String(cell).trim().toLowerCase())));
  if (headerIndex === -1) return { error: 'The first row must have column names, for example: Member Name, Phone, Company Name, City.' };

  const header = rows[headerIndex].map((cell) => String(cell ?? '').trim().toLowerCase());
  const column = Object.fromEntries(Object.entries(COLUMN_NAMES).map(([key, names]) => [key, header.findIndex((name) => names.includes(name))]));

  if (column.mobile === -1) return { error: 'No mobile column found. Name it "Mobile" or "Phone".' };

  const members = rows
    .slice(headerIndex + 1)
    .map((row) =>
      Object.fromEntries(
        Object.entries(column).map(([key, index]) => [key, index === -1 || row[index] === null || row[index] === undefined ? '' : String(row[index]).trim()])
      )
    )
    .filter((member) => member.name || member.mobile);

  return { members };
}

export default function Members() {
  const { eventId } = useEvent();
  const fileInput = useRef(null);
  const debounce = useRef(null);

  const [settings, setSettings] = useState(null);
  const [fields, setFields] = useState([]);
  const [savingSettings, setSavingSettings] = useState(false);

  const [search, setSearch] = useState('');
  const [searchText, setSearchText] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [result, setResult] = useState({ items: [], page: 1, lastPage: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyMember);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importReport, setImportReport] = useState(null);

  useEffect(() => {
    adminApi.memberSettings(eventId).then((payload) => setSettings(payload?.data || payload));
    adminApi.formFields(eventId).then((payload) => setFields(asList(payload, 'fields', 'data')));
  }, [eventId]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const payload = await adminApi.members(eventId, { search: search || undefined, page, per_page: perPage });
      setResult(asPage(payload, 'data'));
    } catch {
      setResult({ items: [], page: 1, lastPage: 1, total: 0 });
    } finally {
      setLoading(false);
    }
  }, [eventId, search, page, perPage]);

  useEffect(() => {
    load();
  }, [load]);

  const onSearch = (value) => {
    setSearchText(value);
    clearTimeout(debounce.current);
    debounce.current = setTimeout(() => {
      setPage(1);
      setSearch(value.trim());
    }, 400);
  };

  /* ---------- Settings ---------- */

  const hideable = fields.filter((field) => field.is_active !== false && !['name', 'mobile'].includes(field.field_key));
  const choiceTypes = ['select', 'radio'];

  const toggleHidden = (key, checked) => {
    setSettings((current) => {
      const hidden = new Set(current.hide_fields || []);
      checked ? hidden.add(key) : hidden.delete(key);
      const answers = { ...(current.answers || {}) };
      if (!checked) delete answers[key];
      return { ...current, hide_fields: [...hidden], answers };
    });
  };

  const saveSettings = async () => {
    setSavingSettings(true);
    try {
      const payload = await adminApi.saveMemberSettings(eventId, settings);
      setSettings(payload?.data || settings);
      toast.success('Member settings saved.');
    } catch (error) {
      toast.error(Object.values(error.fieldErrors || {})[0] || 'The settings could not be saved.');
    } finally {
      setSavingSettings(false);
    }
  };

  /* ---------- Add and edit ---------- */

  const openForm = (member = null) => {
    setEditing(member || {});
    setForm(member ? { ...emptyMember, ...member, company: member.company || '', city: member.city || '', email: member.email || '' } : emptyMember);
    setErrors({});
  };

  const saveMember = async () => {
    const found = {};
    if (form.name.trim().length < 2) found.name = 'Please enter the member name.';
    if (!/^[6-9]\d{9}$/.test(form.mobile.replace(/\D/g, ''))) found.mobile = 'Please enter a valid 10 digit mobile number.';
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    const body = { ...form, mobile: form.mobile.replace(/\D/g, '') };
    try {
      if (editing?.id) await adminApi.updateMember(eventId, editing.id, body);
      else await adminApi.addMember(eventId, body);
      toast.success(editing?.id ? 'Member updated.' : 'Member added.');
      setEditing(null);
      load();
    } catch (error) {
      setErrors(error.fieldErrors || {});
    } finally {
      setSaving(false);
    }
  };

  /* ---------- Import ---------- */

  const importFile = async (file) => {
    if (!file) return;
    setImporting(true);
    setImportReport(null);

    try {
      const rows = await readSheet(file);
      const { members, error } = rowsToMembers(rows);
      if (error) {
        toast.error(error);
        return;
      }

      const payload = await adminApi.importMembers(eventId, members);
      setImportReport(payload);
      toast.success(payload?.message || 'Members imported.');
      setPage(1);
      load();
      adminApi.memberSettings(eventId).then((settingsPayload) => setSettings(settingsPayload?.data || settingsPayload));
    } catch (error) {
      toast.error(error?.message || 'This file could not be read. Please use an .xlsx Excel file.');
    } finally {
      setImporting(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const columns = [
    { key: 'name', header: 'Name', className: 'font-semibold text-ink-900' },
    { key: 'mobile', header: 'Mobile', className: 'whitespace-nowrap' },
    { key: 'company', header: 'Company', render: (row) => row.company || '—' },
    { key: 'city', header: 'City', render: (row) => row.city || '—' },
    {
      key: 'actions',
      header: '',
      className: 'w-28 text-right whitespace-nowrap',
      render: (row) => (
        <>
          <Button variant="ghost" size="icon" onClick={() => openForm(row)} aria-label="Edit member">
            <Pencil className="h-5 w-5" />
          </Button>
          <Button variant="ghost" size="icon" className="text-red-500 hover:bg-red-50" onClick={() => setToDelete(row)} aria-label="Remove member">
            <Trash2 className="h-5 w-5" />
          </Button>
        </>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Registration form"
        title="Members"
        subtitle="Members type their mobile number on the form and their details are filled in."
        actions={
          <>
            <input ref={fileInput} type="file" accept=".xlsx" className="hidden" onChange={(event) => importFile(event.target.files?.[0])} />
            <Button variant="secondary" icon={Upload} loading={importing} onClick={() => fileInput.current?.click()}>
              Import Excel
            </Button>
            <Button icon={Plus} onClick={() => openForm()}>
              Add member
            </Button>
          </>
        }
      />

      {settings && (
        <Card className="mb-6 p-5 sm:p-6">
          <Toggle
            label='Ask "Are you a member?" first'
            description={settings.enabled ? 'On. Members get their details filled in.' : 'Off. Everyone sees the normal form.'}
            checked={settings.enabled}
            onChange={(enabled) => setSettings({ ...settings, enabled })}
          />

          {settings.enabled && (
            <div className="mt-5 space-y-6 border-t border-ink-50 pt-5">
              <Input
                label="Question at the top of the form"
                required
                value={settings.question || ''}
                onChange={(event) => setSettings({ ...settings, question: event.target.value })}
                hint='For example: "Are you a BNI Poseidon member?"'
              />

              <div>
                <p className="text-sm font-semibold text-ink-800">Questions members do not see</p>
                <p className="mt-0.5 text-sm text-ink-400">Name and mobile are always shown. A hidden question is not required for members.</p>
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  {hideable.map((field) => {
                    const hidden = (settings.hide_fields || []).includes(field.field_key);
                    const options = (field.options || []).map((option) => (typeof option === 'string' ? option : option.value ?? option.label));

                    return (
                      <div key={field.field_key} className="space-y-2">
                        <Checkbox checked={hidden} onChange={(checked) => toggleHidden(field.field_key, checked)} label={field.label} />
                        {hidden && choiceTypes.includes(field.type) && options.length > 0 && (
                          <Select
                            label={`Answer saved for members`}
                            placeholder="Leave empty"
                            options={[{ value: '', label: 'Leave empty' }, ...options.map((value) => ({ value, label: value }))]}
                            value={settings.answers?.[field.field_key] || ''}
                            onChange={(event) =>
                              setSettings({ ...settings, answers: { ...(settings.answers || {}), [field.field_key]: event.target.value } })
                            }
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          <div className="mt-5 flex justify-end">
            <Button icon={Save} loading={savingSettings} onClick={saveSettings}>
              Save settings
            </Button>
          </div>
        </Card>
      )}

      {importReport?.skipped?.length > 0 && (
        <Card className="mb-6 border-amber-200 bg-amber-50/60 p-5 text-sm text-amber-900">
          <p className="font-bold">{importReport.message}</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {importReport.skipped.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-ink-50 p-5 sm:flex-row sm:items-center">
          <Input className="flex-1" icon={Search} placeholder="Search name, mobile, company or city" value={searchText} onChange={(event) => onSearch(event.target.value)} />
          {result.total > 0 && (
            <Button variant="danger-soft" icon={Trash2} onClick={() => setConfirmClear(true)}>
              Remove all
            </Button>
          )}
        </div>

        <DataTable
          columns={columns}
          rows={result.items}
          loading={loading}
          page={result.page}
          lastPage={result.lastPage}
          total={result.total}
          perPage={perPage}
          onPageChange={setPage}
          onPerPageChange={(size) => {
            setPage(1);
            setPerPage(size);
          }}
          emptyIcon={UsersRound}
          emptyTitle="No members yet"
          emptyText="Import an Excel file with Member Name, Phone, Company Name and City columns, or add members one by one."
        />
      </Card>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?.id ? 'Edit member' : 'Add member'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button loading={saving} onClick={saveMember}>
              Save
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input label="Name" required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} error={errors.name} />
          <Input
            label="Mobile number"
            required
            inputMode="numeric"
            maxLength={10}
            value={form.mobile}
            onChange={(event) => setForm({ ...form, mobile: event.target.value.replace(/\D/g, '').slice(0, 10) })}
            error={errors.mobile}
          />
          <Input label="Company name" value={form.company} onChange={(event) => setForm({ ...form, company: event.target.value })} error={errors.company} />
          <Input label="City" value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} error={errors.city} />
          <Input label="Email (optional)" type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} error={errors.email} />
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={async () => {
          await adminApi.deleteMember(eventId, toDelete.id);
          toast.success('Member removed.');
          setToDelete(null);
          load();
        }}
        title="Remove this member?"
        message={toDelete ? `${toDelete.name} will no longer get their details filled in. Their registrations stay as they are.` : ''}
        confirmLabel="Remove"
        tone="danger"
      />

      <ConfirmDialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        onConfirm={async () => {
          const payload = await adminApi.deleteAllMembers(eventId);
          toast.success(payload?.message || 'All members removed.');
          setConfirmClear(false);
          setPage(1);
          load();
        }}
        title="Remove every member?"
        message="The member list of this event is emptied. Registrations stay as they are. You can import the Excel file again."
        confirmLabel="Remove all"
        tone="danger"
      />
    </>
  );
}