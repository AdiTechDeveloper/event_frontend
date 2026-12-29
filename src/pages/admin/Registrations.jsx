import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, ExternalLink, Mail, MapPin, Phone, Search, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { adminApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { asList, asPage } from '../../lib/normalize';
import { downloadFile } from '../../lib/download';
import { formatDateTime, humanize, mediaUrl } from '../../lib/format';
import {
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Input,
  Modal,
  PageHeader,
  PaymentBadge,
  Select,
} from '../../components/ui';
import { useEvent } from './EventShell';
import DataTable from '../../components/DataTable';

const PAYMENT_FILTERS = [
  { value: 'verified', label: 'Verified' },
  { value: 'pending', label: 'Pending' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'not_required', label: 'Free' },
];

function answerText(value) {
  if (Array.isArray(value)) return value.join(', ');
  if (value && typeof value === 'object') return Object.values(value).join(', ');
  return value === null || value === undefined || value === '' ? '—' : String(value);
}

function categoryLabel(categories, value) {
  return categories.find((item) => item.value === value)?.label || (value ? value.charAt(0).toUpperCase() + value.slice(1) : 'Delegate');
}

function DetailModal({ registration, onClose, canDelete, onDelete, categories, onCategoryChange }) {
  const [savingCategory, setSavingCategory] = useState(false);

  if (!registration) return null;
  const answers = registration.answers && typeof registration.answers === 'object' ? Object.entries(registration.answers) : [];
  const photo = mediaUrl(registration.photo_url);

  return (
    <Modal
      open
      onClose={onClose}
      title="Registration details"
      size="lg"
      footer={
        <>
          {canDelete && (
            <Button variant="danger-soft" icon={Trash2} onClick={() => onDelete(registration)} className="sm:mr-auto">
              Delete
            </Button>
          )}
          {registration.qr_token && (
            <Button as={Link} to={`/ticket/${registration.qr_token}`} target="_blank" variant="secondary" icon={ExternalLink}>
              Open pass
            </Button>
          )}
          <Button onClick={onClose}>Close</Button>
        </>
      }
    >
      <div className="flex flex-col gap-6 sm:flex-row">
        {photo ? (
          <img src={photo} alt="" className="h-28 w-28 shrink-0 rounded-2xl object-cover ring-1 ring-ink-100" />
        ) : (
          <Avatar name={registration.name} size="lg" />
        )}
        <div className="min-w-0 flex-1">
          <h3 className="text-2xl font-bold text-ink-900">{registration.name}</h3>
          {registration.registration_no && (
            <p className="mt-1 inline-block rounded-full bg-brand-50 px-3 py-1 text-sm font-bold tracking-wide text-brand-700">
              {registration.registration_no}
            </p>
          )}
          <div className="mt-3 space-y-1.5 text-sm text-ink-500">
            {registration.email && (
              <p className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-brand-500" /> {registration.email}
              </p>
            )}
            {registration.mobile && (
              <p className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-brand-500" /> {registration.mobile}
              </p>
            )}
            {registration.city && (
              <p className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-brand-500" /> {registration.city}
              </p>
            )}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <PaymentBadge status={registration.payment_status} />
            <span className="text-xs text-ink-400">Registered {formatDateTime(registration.created_at)}</span>
          </div>
        </div>
      </div>

      {categories.length > 0 && (
        <div className="mt-8 max-w-xs">
          {canDelete ? (
            <Select
              label="Registration category"
              options={categories}
              value={registration.category || 'delegate'}
              disabled={savingCategory}
              onChange={async (event) => {
                setSavingCategory(true);
                try {
                  await onCategoryChange(registration, event.target.value);
                } finally {
                  setSavingCategory(false);
                }
              }}
            />
          ) : (
            <>
              <p className="eyebrow mb-2">Registration category</p>
              <Badge tone="gold">{categoryLabel(categories, registration.category)}</Badge>
            </>
          )}
        </div>
      )}

      {answers.length > 0 && (
        <div className="mt-8">
          <p className="eyebrow mb-4">Form answers</p>
          <dl className="grid gap-4 rounded-2xl bg-ink-50/50 p-5 sm:grid-cols-2">
            {answers.map(([key, value]) => (
              <div key={key}>
                <dt className="text-xs font-bold uppercase tracking-wider text-ink-400">{humanize(key)}</dt>
                <dd className="mt-1 break-words font-semibold text-ink-900">
                  {typeof value === 'string' && /^(https?:\/\/|\/storage\/)/.test(value) ? (
                    <a href={mediaUrl(value)} target="_blank" rel="noreferrer" className="text-brand-600 underline">
                      View file
                    </a>
                  ) : (
                    answerText(value)
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </Modal>
  );
}

export default function Registrations() {
  const { eventId } = useEvent();
  const { can } = useAuth();

  const [filters, setFilters] = useState({ search: '', city: '', payment_status: '' });
  const [searchText, setSearchText] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [result, setResult] = useState({ items: [], page: 1, lastPage: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [categories, setCategories] = useState([]);
  const [referenceField, setReferenceField] = useState(null);
  const debounce = useRef(null);

  // Which form field is "Reference by", and the list of registration categories
  useEffect(() => {
    adminApi
      .formFields(eventId)
      .then((payload) => {
        const fields = asList(payload, 'fields', 'data');
        setReferenceField(fields.find((field) => /refer|refrence|reference/i.test(`${field.field_key} ${field.label}`)) || null);
      })
      .catch(() => setReferenceField(null));

    adminApi
      .registrationCategories(eventId)
      .then((payload) => setCategories(asList(payload, 'data')))
      .catch(() => setCategories([]));
  }, [eventId]);

  const changeCategory = async (registration, category) => {
    try {
      const payload = await adminApi.updateRegistrationCategory(eventId, registration.id, category);
      const update = (row) => (row.id === registration.id ? { ...row, category } : row);
      setResult((current) => ({ ...current, items: current.items.map(update) }));
      setSelected((current) => (current && current.id === registration.id ? { ...current, category } : current));
      toast.success(payload?.message || 'Category updated.');
    } catch {
      toast.error('The category could not be changed. Please try again.');
    }
  };

  const params = useCallback(
    () => Object.fromEntries(Object.entries({ ...filters, page, per_page: perPage }).filter(([, value]) => value !== '' && value !== null)),
    [filters, page, perPage]
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const payload = await adminApi.registrations(eventId, params());
      setResult(asPage(payload, 'registrations'));
    } catch {
      setResult({ items: [], page: 1, lastPage: 1, total: 0 });
    } finally {
      setLoading(false);
    }
  }, [eventId, params]);

  useEffect(() => {
    load();
  }, [load]);

  const onSearch = (value) => {
    setSearchText(value);
    clearTimeout(debounce.current);
    debounce.current = setTimeout(() => {
      setPage(1);
      setFilters((current) => ({ ...current, search: value.trim() }));
    }, 400);
  };

  const setFilter = (key) => (event) => {
    setPage(1);
    setFilters((current) => ({ ...current, [key]: event.target.value }));
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const { page: _page, per_page: _perPage, ...exportParams } = params();
      await downloadFile(adminApi.registrationsExportPath(eventId), { params: exportParams, fallbackName: 'registrations.csv' });
      toast.success('Export downloaded.');
    } catch {
      // Toast already shown
    } finally {
      setExporting(false);
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await adminApi.deleteRegistration(eventId, toDelete.id);
      toast.success('Registration deleted.');
      setToDelete(null);
      setSelected(null);
      load();
    } catch {
      // Toast already shown
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: 'registration_no',
      header: 'Reg. no',
      className: 'whitespace-nowrap font-bold text-brand-700',
      render: (row) => row.registration_no || '—',
    },
    {
      key: 'name',
      header: 'Name',
      render: (row) => (
        <div className="flex items-center gap-3">
          <Avatar name={row.name} src={mediaUrl(row.photo_url)} size="sm" />
          <span className="font-semibold text-ink-900">{row.name}</span>
        </div>
      ),
    },
    { key: 'mobile', header: 'Mobile', className: 'whitespace-nowrap' },
    { key: 'city', header: 'City', render: (row) => row.city || '—' },
    {
      key: 'reference',
      header: referenceField?.label || 'Reference by',
      render: (row) => answerText(referenceField ? row.answers?.[referenceField.field_key] : null),
    },
    {
      key: 'category',
      header: 'Category',
      render: (row) => <Badge tone="gold">{categoryLabel(categories, row.category)}</Badge>,
    },
    {
      key: 'created_at',
      header: 'Registered',
      className: 'whitespace-nowrap text-ink-400',
      render: (row) => formatDateTime(row.created_at),
    },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Attendees"
        title="Registrations"
        subtitle={`${result.total} ${result.total === 1 ? 'person has' : 'people have'} registered${filters.search || filters.city || filters.payment_status ? ' (filtered)' : ''}.`}
        actions={
          can('registrations.export') && (
            <Button variant="secondary" icon={Download} loading={exporting} onClick={exportCsv}>
              Export CSV
            </Button>
          )
        }
      />

      <Card className="overflow-hidden">
        <div className="grid gap-4 border-b border-ink-50 p-5 md:grid-cols-[1fr_200px_200px]">
          <Input icon={Search} placeholder="Search by name, mobile, email or registration ID" value={searchText} onChange={(event) => onSearch(event.target.value)} />
          <Input icon={MapPin} placeholder="City" value={filters.city} onChange={setFilter('city')} />
          <Select placeholder="All payments" options={PAYMENT_FILTERS} value={filters.payment_status} onChange={setFilter('payment_status')} />
        </div>

        <DataTable
          columns={columns}
          rows={result.items}
          loading={loading}
          onRowClick={setSelected}
          page={result.page}
          lastPage={result.lastPage}
          total={result.total}
          perPage={perPage}
          onPageChange={setPage}
          onPerPageChange={(size) => {
            setPage(1);
            setPerPage(size);
          }}
          emptyIcon={Users}
          emptyTitle="No registrations found"
        />
      </Card>

      <DetailModal
        categories={categories}
        onCategoryChange={changeCategory}
        registration={selected}
        onClose={() => setSelected(null)}
        canDelete={can('registrations.delete')}
        onDelete={setToDelete}
      />

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete this registration?"
        message={`${toDelete?.name}'s registration, QR pass and scan history will be removed. This cannot be undone.`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={confirmDelete}
        onClose={() => setToDelete(null)}
      />
    </>
  );
}