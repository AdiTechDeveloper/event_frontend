import { useCallback, useEffect, useState } from 'react';
import { Edit3, Mail, Phone, Plus, ShieldCheck, Trash2, UserCog, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { adminApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { asList, names } from '../../lib/normalize';
import { humanize } from '../../lib/format';
import { Avatar, Badge, Button, Card, Checkbox, ConfirmDialog, EmptyState, Input, Modal, PageHeader, Skeleton, Toggle } from '../../components/ui';

const PERMISSION_LABELS = {
  'dashboard.view': { label: 'View dashboard', text: 'Stats, checkpoint activity and scan log' },
  'events.manage': { label: 'Manage events', text: 'Event details and registration form' },
  'registrations.view': { label: 'View registrations', text: 'See attendee list and details' },
  'registrations.delete': { label: 'Delete registrations', text: 'Remove an attendee' },
  'registrations.export': { label: 'Export registrations', text: 'Download CSV files' },
  'payments.verify': { label: 'Verify payments', text: 'Approve or reject screenshots' },
  'whatsapp.send': { label: 'Send WhatsApp', text: 'Send QR passes on WhatsApp' },
  'checkpoints.manage': { label: 'Manage checkpoints', text: 'Create checkpoints and assign staff' },
  'staff.manage': { label: 'Manage staff', text: 'Create and edit staff accounts' },
  'certificates.manage': { label: 'Manage certificates', text: 'Template, preview and release' },
};

const emptyForm = { name: '', username: '', email: '', mobile: '', password: '', is_active: true, permissions: [], event_ids: [] };

export default function Team({ kind }) {
  const isAdminKind = kind === 'admin';
  const { can } = useAuth();

  const api = isAdminKind
    ? { list: adminApi.admins, create: adminApi.createAdmin, update: adminApi.updateAdmin, remove: adminApi.deleteAdmin }
    : { list: () => adminApi.staff({ per_page: 100 }), create: adminApi.createStaff, update: adminApi.updateStaff, remove: adminApi.deleteStaff };

  const [people, setPeople] = useState([]);
  const [events, setEvents] = useState([]);
  const [permissions, setPermissions] = useState(Object.keys(PERMISSION_LABELS));
  const [loading, setLoading] = useState(true);

  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    try {
      const payload = await api.list();
      setPeople(asList(payload, isAdminKind ? 'admins' : 'staff', 'users'));
    } catch {
      setPeople([]);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);

  useEffect(() => {
    setLoading(true);
    load();

    if (can('events.manage')) {
      adminApi
        .events({ silent: true })
        .then((payload) => setEvents(asList(payload, 'events')))
        .catch(() => setEvents([]));
    }

    if (!isAdminKind) {
      adminApi
        .permissions({ silent: true })
        .then((payload) => {
          const list = names(asList(payload, 'permissions'));
          if (list.length) setPermissions(list);
        })
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);

  const open = (person) => {
    setErrors({});
    setEditing(person || 'new');
    setForm(
      person
        ? {
            name: person.name || '',
            username: person.username || '',
            email: person.email || '',
            mobile: person.mobile || '',
            password: '',
            is_active: person.is_active !== false,
            permissions: names(person.permissions ?? person.all_permissions),
            event_ids: (person.event_ids || (person.events || []).map((event) => event.id ?? event)).map(Number),
          }
        : emptyForm
    );
  };

  const save = async () => {
    const found = {};
    if (!form.name.trim()) found.name = 'Please enter the name.';
    if (!/^[a-z0-9._-]{3,30}$/.test(form.username.trim())) {
      found.username = 'Use 3 to 30 small letters, numbers, dot, dash or underscore. No spaces.';
    }
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) found.email = 'Please enter a valid email address.';
    if (editing === 'new' && form.password.length < 8) found.password = 'The password must be at least 8 characters.';
    if (editing !== 'new' && form.password && form.password.length < 8) found.password = 'The password must be at least 8 characters.';
    setErrors(found);
    if (Object.keys(found).length) return;

    const body = {
      name: form.name.trim(),
      username: form.username.trim(),
      email: form.email.trim() || null,
      mobile: form.mobile.trim() || null,
      is_active: form.is_active,
      event_ids: form.event_ids,
    };
    if (form.password) {
      body.password = form.password;
      body.password_confirmation = form.password;
    }
    if (!isAdminKind) body.permissions = form.permissions;

    setSaving(true);
    try {
      if (editing === 'new') {
        await api.create(body);
        toast.success(`${isAdminKind ? 'Admin' : 'Staff member'} added.`);
      } else {
        await api.update(editing.id, body);
        toast.success('Changes saved.');
      }
      setEditing(null);
      load();
    } catch (error) {
      setErrors(error.fieldErrors || {});
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    setDeleting(true);
    try {
      await api.remove(toDelete.id);
      toast.success('Account removed.');
      setToDelete(null);
      load();
    } catch {
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const toggleList = (key, value) =>
    setForm((current) => ({
      ...current,
      [key]: current[key].includes(value) ? current[key].filter((item) => item !== value) : [...current[key], value],
    }));

  const title = isAdminKind ? 'Admins' : 'Staff';

  return (
    <>
      <PageHeader
        eyebrow="Team"
        title={title}
        subtitle={
          isAdminKind
            ? 'Admins manage only the events you assign to them.'
            : 'Staff scan QR codes at checkpoints. Give extra permissions only when needed.'
        }
        actions={
          <Button variant="accent" icon={Plus} onClick={() => open(null)}>
            Add {isAdminKind ? 'admin' : 'staff'}
          </Button>
        }
      />

      <Card className="overflow-hidden">
        {loading ? (
          <div className="space-y-3 p-5">
            {[0, 1, 2].map((key) => (
              <Skeleton key={key} className="h-16" />
            ))}
          </div>
        ) : people.length === 0 ? (
          <EmptyState icon={isAdminKind ? ShieldCheck : UserCog} title={`No ${title.toLowerCase()} yet`} text="Add your first team member to get started." />
        ) : (
          <div className="divide-y divide-ink-50">
            {people.map((person) => {
              const personEvents = (person.events || []).map((event) => event.name).filter(Boolean);

              return (
                <div key={person.id} className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-4">
                    <Avatar name={person.name} />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-bold text-ink-900">{person.name}</p>
                        <Badge tone={person.is_active === false ? 'neutral' : 'success'} dot>
                          {person.is_active === false ? 'Inactive' : 'Active'}
                        </Badge>
                      </div>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-400">
                        {person.username && (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-ink-600">
                            <UserRound className="h-3.5 w-3.5" /> {person.username}
                          </span>
                        )}
                        {person.email && (
                          <span className="inline-flex items-center gap-1.5">
                            <Mail className="h-3.5 w-3.5" /> {person.email}
                          </span>
                        )}
                        {person.mobile && (
                          <span className="inline-flex items-center gap-1.5">
                            <Phone className="h-3.5 w-3.5" /> {person.mobile}
                          </span>
                        )}
                      </p>
                      {personEvents.length > 0 && <p className="mt-1 truncate text-xs text-ink-400">Events: {personEvents.join(', ')}</p>}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="secondary" size="sm" icon={Edit3} onClick={() => open(person)}>
                      Edit
                    </Button>
                    <Button variant="ghost" size="icon" className="text-red-500 hover:bg-red-50" onClick={() => setToDelete(person)} aria-label="Remove account">
                      <Trash2 className="h-5 w-5" />
                    </Button>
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
        title={editing === 'new' ? `Add ${isAdminKind ? 'admin' : 'staff member'}` : `Edit ${form.name || 'account'}`}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button variant="accent" loading={saving} onClick={save}>
              {editing === 'new' ? 'Create account' : 'Save changes'}
            </Button>
          </>
        }
      >
        <div className="space-y-8">
          <div className="grid gap-5 sm:grid-cols-2">
            <Input label="Full name" required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} error={errors.name} />
            <Input
              label="Username"
              required
              hint="Used to sign in. Small letters and numbers, no spaces."
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={form.username}
              onChange={(event) => setForm({ ...form, username: event.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, '') })}
              error={errors.username}
            />
            <Input label="Email (optional)" type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} error={errors.email} />
            <Input
              label="Mobile"
              inputMode="numeric"
              maxLength={10}
              value={form.mobile}
              onChange={(event) => setForm({ ...form, mobile: event.target.value.replace(/\D/g, '') })}
              error={errors.mobile}
            />
            <Input
              label={editing === 'new' ? 'Password' : 'New password'}
              type="password"
              autoComplete="new-password"
              required={editing === 'new'}
              hint={editing === 'new' ? 'At least 8 characters.' : 'Leave empty to keep the current password.'}
              value={form.password}
              onChange={(event) => setForm({ ...form, password: event.target.value })}
              error={errors.password}
            />
          </div>

          <div className="rounded-2xl border border-ink-100 px-4">
            <Toggle
              label="Account active"
              description="Inactive accounts cannot log in or scan."
              checked={form.is_active}
              onChange={(value) => setForm({ ...form, is_active: value })}
            />
          </div>

          {events.length > 0 && (
            <div>
              <p className="mb-3 text-sm font-semibold text-ink-800">Events</p>
              {errors.event_ids && <p className="mb-2 text-sm text-red-600">{errors.event_ids}</p>}
              <div className="grid gap-2.5 sm:grid-cols-2">
                {events.map((event) => (
                  <Checkbox key={event.id} label={event.name} checked={form.event_ids.includes(Number(event.id))} onChange={() => toggleList('event_ids', Number(event.id))} />
                ))}
              </div>
            </div>
          )}

          {!isAdminKind && (
            <div>
              <p className="mb-1 text-sm font-semibold text-ink-800">Extra permissions</p>
              <p className="mb-3 text-sm text-ink-400">Scanning at assigned checkpoints does not need any permission.</p>
              {errors.permissions && <p className="mb-2 text-sm text-red-600">{errors.permissions}</p>}
              <div className="grid gap-2.5 sm:grid-cols-2">
                {permissions.map((permission) => (
                  <Checkbox
                    key={permission}
                    label={PERMISSION_LABELS[permission]?.label || humanize(permission)}
                    description={PERMISSION_LABELS[permission]?.text}
                    checked={form.permissions.includes(permission)}
                    onChange={() => toggleList('permissions', permission)}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Remove this account?"
        message={`${toDelete?.name} will no longer be able to log in. Their past scans stay in the scan log.`}
        confirmLabel="Remove account"
        loading={deleting}
        onConfirm={remove}
        onClose={() => setToDelete(null)}
      />
    </>
  );
}
