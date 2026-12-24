import { useCallback, useEffect, useState } from 'react';
import { Edit3, MapPin, Plus, ScanLine, Trash2, UserPlus, Users } from 'lucide-react';
import { toast } from 'sonner';
import { adminApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { asList } from '../../lib/normalize';
import { formatNumber } from '../../lib/format';
import {
  Badge,
  Button,
  Card,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  Skeleton,
  Textarea,
  Toggle,
} from '../../components/ui';
import { useEvent } from './EventShell';

const emptyForm = { name: '', description: '', sort_order: '', is_active: true };

function staffBelongsToEvent(member, eventId) {
  const ids = member.event_ids || (member.events || []).map((event) => event.id ?? event);
  return !ids || ids.length === 0 ? true : ids.map(Number).includes(Number(eventId));
}

export default function Checkpoints() {
  const { eventId } = useEvent();
  const { can } = useAuth();

  const [checkpoints, setCheckpoints] = useState([]);
  const [loading, setLoading] = useState(true);

  const [editing, setEditing] = useState(null); // null | 'new' | checkpoint
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [assigning, setAssigning] = useState(null);
  const [staff, setStaff] = useState([]);
  const [staffLoading, setStaffLoading] = useState(false);
  const [chosenStaff, setChosenStaff] = useState([]);

  const load = useCallback(async () => {
    try {
      const [listPayload, statsPayload] = await Promise.all([
        adminApi.checkpoints(eventId),
        adminApi.checkpointStats(eventId, { silent: true }).catch(() => null),
      ]);

      const counts = new Map(
        asList(statsPayload, 'checkpoints').map((item) => [
          item.id,
          Number(item.scans_count ?? item.scan_count ?? item.total_scans ?? item.scans ?? item.count ?? 0),
        ])
      );

      setCheckpoints(
        asList(listPayload, 'checkpoints')
          .map((checkpoint) => ({
            ...checkpoint,
            scanCount: counts.get(checkpoint.id) ?? checkpoint.scans_count ?? 0,
          }))
          .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.id - b.id)
      );
    } catch {
      setCheckpoints([]);
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    load();
  }, [load]);

  const openForm = (checkpoint) => {
    setEditing(checkpoint || 'new');
    setErrors({});
    setForm(
      checkpoint
        ? {
            name: checkpoint.name || '',
            description: checkpoint.description || '',
            sort_order: checkpoint.sort_order ?? '',
            is_active: checkpoint.is_active !== false,
          }
        : { ...emptyForm, sort_order: (checkpoints.length + 1) * 10 }
    );
  };

  const save = async () => {
    if (!form.name.trim()) {
      setErrors({ name: 'Please enter a checkpoint name.' });
      return;
    }

    const body = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      sort_order: form.sort_order === '' ? 0 : Number(form.sort_order),
      is_active: form.is_active,
    };

    setSaving(true);
    try {
      if (editing === 'new') {
        await adminApi.createCheckpoint(eventId, body);
        toast.success('Checkpoint added.');
      } else {
        await adminApi.updateCheckpoint(eventId, editing.id, body);
        toast.success('Checkpoint saved.');
      }
      setEditing(null);
      load();
    } catch (error) {
      setErrors(error.fieldErrors || {});
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (checkpoint) => {
    try {
      await adminApi.updateCheckpoint(eventId, checkpoint.id, {
        name: checkpoint.name,
        description: checkpoint.description,
        sort_order: checkpoint.sort_order ?? 0,
        is_active: checkpoint.is_active === false,
      });
      toast.success(checkpoint.is_active === false ? 'Checkpoint turned on.' : 'Checkpoint turned off.');
      load();
    } catch {
      // Toast already shown
    }
  };

  const remove = async () => {
    setDeleting(true);
    try {
      await adminApi.deleteCheckpoint(eventId, toDelete.id);
      toast.success('Checkpoint deleted.');
      setToDelete(null);
      load();
    } catch {
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const openAssign = async (checkpoint) => {
    setAssigning(checkpoint);
    setChosenStaff((checkpoint.staff || []).map((member) => member.id));

    if (staff.length === 0) {
      setStaffLoading(true);
      try {
        const payload = await adminApi.staff({ event_id: eventId, per_page: 100 });
        setStaff(asList(payload, 'staff', 'users').filter((member) => staffBelongsToEvent(member, eventId)));
      } catch {
        setStaff([]);
      } finally {
        setStaffLoading(false);
      }
    }
  };

  const saveAssign = async () => {
    setSaving(true);
    try {
      await adminApi.assignCheckpointStaff(eventId, assigning.id, chosenStaff);
      toast.success('Staff assignment saved.');
      setAssigning(null);
      load();
    } catch {
      // Toast already shown
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="On-ground"
        title="Checkpoints"
        subtitle="Every QR code can be scanned once at each checkpoint."
        actions={
          <Button variant="accent" icon={Plus} onClick={() => openForm(null)}>
            Add checkpoint
          </Button>
        }
      />

      {loading ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} className="h-52 rounded-3xl" />
          ))}
        </div>
      ) : checkpoints.length === 0 ? (
        <Card>
          <EmptyState
            icon={MapPin}
            title="No checkpoints yet"
            text="Add places where QR codes will be scanned, for example Entry Gate, Food Area or Workshop Hall."
            action={
              <Button variant="accent" icon={Plus} onClick={() => openForm(null)}>
                Add first checkpoint
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {checkpoints.map((checkpoint, index) => {
            const active = checkpoint.is_active !== false;
            const staffList = checkpoint.staff || [];

            return (
              <Card key={checkpoint.id} className="flex flex-col p-6 animate-slide-up" style={{ animationDelay: `${index * 50}ms` }}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${active ? 'bg-brand-100 text-brand-600' : 'bg-ink-50 text-ink-300'}`}>
                      <MapPin className="h-5 w-5" />
                    </span>
                    <div>
                      <h3 className="text-lg font-bold text-ink-900">{checkpoint.name}</h3>
                      <Badge tone={active ? 'success' : 'neutral'} dot>
                        {active ? 'Active' : 'Off'}
                      </Badge>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openForm(checkpoint)}
                    className="rounded-xl p-2.5 text-ink-300 transition hover:bg-ink-50 hover:text-ink-700"
                    aria-label="Edit checkpoint"
                  >
                    <Edit3 className="h-5 w-5" />
                  </button>
                </div>

                {checkpoint.description && <p className="mt-4 text-sm text-ink-400">{checkpoint.description}</p>}

                <div className="mt-5 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-ink-50/60 p-4">
                    <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-ink-400">
                      <ScanLine className="h-3.5 w-3.5" /> Scans
                    </p>
                    <p className="mt-1 text-2xl font-extrabold text-ink-900">{formatNumber(checkpoint.scanCount)}</p>
                  </div>
                  <div className="rounded-2xl bg-ink-50/60 p-4">
                    <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-ink-400">
                      <Users className="h-3.5 w-3.5" /> Staff
                    </p>
                    <p className="mt-1 text-2xl font-extrabold text-ink-900">{staffList.length}</p>
                  </div>
                </div>

                {staffList.length > 0 && (
                  <p className="mt-3 truncate text-sm text-ink-400">{staffList.map((member) => member.name).join(', ')}</p>
                )}

                <div className="mt-auto flex flex-wrap gap-2 pt-5">
                  <Button variant="secondary" size="sm" icon={UserPlus} onClick={() => openAssign(checkpoint)} className="flex-1">
                    Assign staff
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => toggleActive(checkpoint)}>
                    {active ? 'Turn off' : 'Turn on'}
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => setToDelete(checkpoint)} aria-label="Delete checkpoint" className="text-red-500 hover:bg-red-50">
                    <Trash2 className="h-5 w-5" />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'Add checkpoint' : 'Edit checkpoint'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button variant="accent" loading={saving} onClick={save}>
              {editing === 'new' ? 'Add checkpoint' : 'Save'}
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          <Input
            label="Name"
            required
            autoFocus
            placeholder="Entry Gate"
            value={form.name}
            onChange={(event) => {
              setForm({ ...form, name: event.target.value });
              setErrors({});
            }}
            error={errors.name}
          />
          <Textarea label="Description" rows={2} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
          <Input
            label="Display order"
            type="number"
            hint="Smaller numbers are shown first."
            value={form.sort_order}
            onChange={(event) => setForm({ ...form, sort_order: event.target.value })}
            error={errors.sort_order}
          />
          <Toggle label="Active" description="Staff can scan only at active checkpoints." checked={form.is_active} onChange={(value) => setForm({ ...form, is_active: value })} />
        </div>
      </Modal>

      <Modal
        open={Boolean(assigning)}
        onClose={() => setAssigning(null)}
        title={`Staff at ${assigning?.name || ''}`}
        subtitle="Selected staff can scan QR codes at this checkpoint."
        footer={
          <>
            <Button variant="secondary" onClick={() => setAssigning(null)}>
              Cancel
            </Button>
            <Button variant="accent" loading={saving} onClick={saveAssign}>
              Save assignment
            </Button>
          </>
        }
      >
        {staffLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-14" />
            <Skeleton className="h-14" />
          </div>
        ) : staff.length === 0 ? (
          <EmptyState
            icon={Users}
            className="py-6"
            title="No staff for this event"
            text={can('staff.manage') ? 'Create staff accounts in the Staff section and add them to this event.' : 'Ask your admin to add staff to this event.'}
          />
        ) : (
          <div className="grid gap-2.5">
            {staff.map((member) => (
              <Checkbox
                key={member.id}
                label={member.name}
                description={member.email}
                checked={chosenStaff.includes(member.id)}
                onChange={(checked) =>
                  setChosenStaff((current) => (checked ? [...current, member.id] : current.filter((id) => id !== member.id)))
                }
              />
            ))}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete checkpoint?"
        message={`"${toDelete?.name}" will be removed. A checkpoint that already has scans cannot be deleted. Turn it off instead.`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={remove}
        onClose={() => setToDelete(null)}
      />
    </>
  );
}
