import { useCallback, useEffect, useRef, useState } from 'react';
import { ScanLine, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { adminApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { asList, asPage } from '../../lib/normalize';
import { formatDateTime } from '../../lib/format';
import { Avatar, Badge, Button, Card, ConfirmDialog, EmptyState, Input, PageHeader, Pagination, Select, Skeleton } from '../../components/ui';
import { useEvent } from './EventShell';

export default function Scans() {
  const { eventId } = useEvent();
  const { isAdmin } = useAuth();

  const [checkpoints, setCheckpoints] = useState([]);
  const [filters, setFilters] = useState({ checkpoint_id: '', search: '' });
  const [searchText, setSearchText] = useState('');
  const [page, setPage] = useState(1);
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
      const params = Object.fromEntries(Object.entries({ ...filters, page }).filter(([, value]) => value !== ''));
      const payload = await adminApi.scans(eventId, params);
      setResult(asPage(payload, 'scans'));
    } catch {
      setResult({ items: [], page: 1, lastPage: 1, total: 0 });
    } finally {
      setLoading(false);
    }
  }, [eventId, filters, page]);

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

  return (
    <>
      <PageHeader eyebrow="Activity" title="Scan log" subtitle={`${result.total} scans recorded.`} />

      <Card className="overflow-hidden">
        <div className="grid gap-4 border-b border-ink-50 p-5 md:grid-cols-[1fr_260px]">
          <Input icon={Search} placeholder="Search attendee name, mobile or email" value={searchText} onChange={(event) => onSearch(event.target.value)} />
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

        {loading ? (
          <div className="space-y-3 p-5">
            {[0, 1, 2, 3].map((key) => (
              <Skeleton key={key} className="h-14" />
            ))}
          </div>
        ) : result.items.length === 0 ? (
          <EmptyState icon={ScanLine} title="No scans yet" text="Scans appear here as soon as staff start scanning QR codes." />
        ) : (
          <div className="divide-y divide-ink-50">
            {result.items.map((scan) => {
              const attendee = scan.registration || scan.attendee || {};
              const checkpoint =
                scan.checkpoint || checkpoints.find((item) => Number(item.id) === Number(scan.checkpoint_id)) || {};
              const scanner = scan.scanner || scan.scanned_by_user || {};

              return (
                <div key={scan.id} className="flex items-center gap-4 px-5 py-4">
                  <Avatar name={attendee.name || scan.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-ink-900">{attendee.name || scan.name || 'Attendee'}</p>
                    <p className="truncate text-sm text-ink-400">
                      {scanner.name ? `Scanned by ${scanner.name}` : attendee.mobile || ''}
                    </p>
                  </div>
                  <div className="hidden text-right sm:block">
                    <Badge tone="gold">{checkpoint.name || scan.checkpoint_name || 'Checkpoint'}</Badge>
                    <p className="mt-1 text-xs text-ink-400">{formatDateTime(scan.scanned_at || scan.created_at)}</p>
                  </div>
                  {isAdmin && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-red-500 hover:bg-red-50"
                      onClick={() => setToDelete({ ...scan, attendeeName: attendee.name, checkpointName: checkpoint.name })}
                      aria-label="Remove scan"
                    >
                      <Trash2 className="h-5 w-5" />
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <Pagination page={result.page} lastPage={result.lastPage} total={result.total} onChange={setPage} />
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
