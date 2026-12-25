import { useCallback, useEffect, useRef, useState } from 'react';
import { ScanLine, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { adminApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { asList, asPage } from '../../lib/normalize';
import { formatDateTime } from '../../lib/format';
import { Avatar, Badge, Button, Card, ConfirmDialog, Input, PageHeader, Select } from '../../components/ui';
import { useEvent } from './EventShell';
import DataTable from '../../components/DataTable';

export default function Scans() {
  const { eventId } = useEvent();
  const { isAdmin } = useAuth();

  const [checkpoints, setCheckpoints] = useState([]);
  const [filters, setFilters] = useState({ checkpoint_id: '', search: '' });
  const [searchText, setSearchText] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [result, setResult] = useState({ items: [], page: 1, lastPage: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const debounce = useRef(null);

  useEffect(() => {
    // The scan list may send only checkpoint_id, so names come from here.
    // Checkpoint stats work with dashboard.view, which every scan log viewer has.
    adminApi
      .checkpointStats(eventId, { silent: true })
      .then((payload) => asList(payload, 'checkpoints'))
      .then((list) => (list.length ? list : adminApi.checkpoints(eventId, { silent: true }).then((payload) => asList(payload, 'checkpoints'))))
      .then(setCheckpoints)
      .catch(() => setCheckpoints([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = Object.fromEntries(Object.entries({ ...filters, page, per_page: perPage }).filter(([, value]) => value !== ''));
      const payload = await adminApi.scans(eventId, params);
      setResult(asPage(payload, 'scans'));
    } catch {
      setResult({ items: [], page: 1, lastPage: 1, total: 0 });
    } finally {
      setLoading(false);
    }
  }, [eventId, filters, page, perPage]);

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

  const remove = async () => {
    setDeleting(true);
    try {
      await adminApi.deleteScan(eventId, toDelete.id);
      toast.success('Scan removed. The QR code can be scanned again at that checkpoint.');
      setToDelete(null);
      load();
    } catch {
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const checkpointOf = (scan) => scan.checkpoint || checkpoints.find((item) => Number(item.id) === Number(scan.checkpoint_id)) || {};

  const columns = [
    {
      key: 'registration_no',
      header: 'Reg. no',
      className: 'whitespace-nowrap font-bold text-brand-700',
      render: (scan) => scan.registration?.registration_no || '—',
    },
    {
      key: 'name',
      header: 'Name',
      render: (scan) => (
        <div className="flex items-center gap-3">
          <Avatar name={scan.registration?.name} size="sm" />
          <span className="font-semibold text-ink-900">{scan.registration?.name || 'Attendee'}</span>
        </div>
      ),
    },
    { key: 'mobile', header: 'Mobile', className: 'whitespace-nowrap', render: (scan) => scan.registration?.mobile || '—' },
    { key: 'city', header: 'City', render: (scan) => scan.registration?.city || '—' },
    { key: 'checkpoint', header: 'Checkpoint', render: (scan) => <Badge tone="gold">{checkpointOf(scan).name || 'Checkpoint'}</Badge> },
    {
      key: 'scanned_at',
      header: 'Scanned at',
      className: 'whitespace-nowrap text-ink-500',
      render: (scan) => formatDateTime(scan.scanned_at || scan.created_at),
    },
    { key: 'scanner', header: 'Scanned by', render: (scan) => scan.scanner?.name || '—' },
    ...(isAdmin
      ? [
          {
            key: 'actions',
            header: '',
            className: 'w-16 text-right',
            render: (scan) => (
              <Button
                variant="ghost"
                size="icon"
                className="text-red-500 hover:bg-red-50"
                onClick={() => setToDelete({ ...scan, attendeeName: scan.registration?.name, checkpointName: checkpointOf(scan).name })}
                aria-label="Remove scan"
              >
                <Trash2 className="h-5 w-5" />
              </Button>
            ),
          },
        ]
      : []),
  ];

  return (
    <>
      <PageHeader eyebrow="Activity" title="Scan log" subtitle={`${result.total} scans recorded.`} />

      <Card className="overflow-hidden">
        <div className="grid gap-4 border-b border-ink-50 p-5 md:grid-cols-[1fr_260px]">
          <Input icon={Search} placeholder="Search name, mobile, email or registration no" value={searchText} onChange={(event) => onSearch(event.target.value)} />
          <Select
            placeholder="All checkpoints"
            options={checkpoints.map((checkpoint) => ({ value: String(checkpoint.id), label: checkpoint.name }))}
            value={filters.checkpoint_id}
            onChange={(event) => {
              setPage(1);
              setFilters((current) => ({ ...current, checkpoint_id: event.target.value }));
            }}
          />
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
          emptyIcon={ScanLine}
          emptyTitle="No scans found"
          emptyText="Scans appear here as soon as staff start scanning QR codes."
        />
      </Card>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Remove this scan?"
        message={`The scan of ${toDelete?.attendeeName || 'this attendee'} at ${toDelete?.checkpointName || 'this checkpoint'} will be removed, so the QR code can be scanned there again.`}
        confirmLabel="Remove scan"
        loading={deleting}
        onConfirm={remove}
        onClose={() => setToDelete(null)}
      />
    </>
  );
}
