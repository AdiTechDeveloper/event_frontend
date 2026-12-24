import { useCallback, useEffect, useState } from 'react';
import { Check, CheckCircle2, CreditCard, Image as ImageIcon, X, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { adminApi } from '../../api/endpoints';
import { asPage } from '../../lib/normalize';
import { formatDateTime, mediaUrl, money } from '../../lib/format';
import { Avatar, Button, Card, EmptyState, Modal, PageHeader, Pagination, PaymentBadge, Skeleton, Tabs, Textarea, cx } from '../../components/ui';
import { useEvent } from './EventShell';

const TABS = [
  { value: 'pending', label: 'Pending' },
  { value: 'verified', label: 'Verified' },
  { value: 'rejected', label: 'Rejected' },
];

export default function Payments() {
  const { eventId } = useEvent();

  const [status, setStatus] = useState('pending');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ items: [], page: 1, lastPage: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState([]);
  const [busyId, setBusyId] = useState(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [screenshot, setScreenshot] = useState(null);
  const [rejecting, setRejecting] = useState(null); // { ids: [], name }
  const [remark, setRemark] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setSelectedIds([]);
    try {
      const payload = await adminApi.payments(eventId, { status, payment_status: status, page });
      setResult(asPage(payload, 'registrations', 'payments'));
    } catch {
      setResult({ items: [], page: 1, lastPage: 1, total: 0 });
    } finally {
      setLoading(false);
    }
  }, [eventId, status, page]);

  useEffect(() => {
    load();
  }, [load]);

  const verify = async (registration) => {
    setBusyId(registration.id);
    try {
      await adminApi.updatePayment(eventId, registration.id, 'verified');
      toast.success(`Payment of ${registration.name} verified.`);
      load();
    } catch {
      // Toast already shown
    } finally {
      setBusyId(null);
    }
  };

  const submitReject = async () => {
    const ids = rejecting.ids;
    setBulkBusy(true);
    try {
      if (ids.length === 1) {
        await adminApi.updatePayment(eventId, ids[0], 'rejected', remark.trim());
      } else {
        await adminApi.bulkPayments(eventId, ids, 'rejected', remark.trim());
      }
      toast.success(ids.length === 1 ? 'Payment marked as rejected.' : `${ids.length} payments marked as rejected.`);
      setRejecting(null);
      setRemark('');
      load();
    } catch {
      // Toast already shown
    } finally {
      setBulkBusy(false);
    }
  };

  const bulkVerify = async () => {
    setBulkBusy(true);
    try {
      await adminApi.bulkPayments(eventId, selectedIds, 'verified');
      toast.success(`${selectedIds.length} payments verified.`);
      load();
    } catch {
      // Toast already shown
    } finally {
      setBulkBusy(false);
    }
  };

  const toggle = (id) => setSelectedIds((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  const allSelected = result.items.length > 0 && selectedIds.length === result.items.length;

  return (
    <>
      <PageHeader eyebrow="Finance" title="Payments" subtitle="Check payment screenshots and mark them verified or rejected." />

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <Tabs
          tabs={TABS}
          value={status}
          onChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
        />
        {status !== 'verified' && selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 animate-fade-in">
            <span className="mr-1 text-sm font-semibold text-ink-600">{selectedIds.length} selected</span>
            <Button variant="success" size="sm" icon={Check} loading={bulkBusy} onClick={bulkVerify}>
              Verify selected
            </Button>
            {status === 'pending' && (
              <Button variant="danger-soft" size="sm" icon={X} onClick={() => setRejecting({ ids: selectedIds })}>
                Reject selected
              </Button>
            )}
          </div>
        )}
      </div>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="space-y-3 p-5">
            {[0, 1, 2, 3].map((key) => (
              <Skeleton key={key} className="h-20" />
            ))}
          </div>
        ) : result.items.length === 0 ? (
          <EmptyState
            icon={status === 'verified' ? CheckCircle2 : CreditCard}
            title={status === 'pending' ? 'All caught up' : `No ${status} payments`}
            text={status === 'pending' ? 'There are no payments waiting for verification.' : undefined}
          />
        ) : (
          <>
            {status !== 'verified' && (
              <label className="flex cursor-pointer items-center gap-3 border-b border-ink-50 px-5 py-3 text-sm font-semibold text-ink-500">
                <input
                  type="checkbox"
                  className="h-5 w-5 rounded accent-brand-500"
                  checked={allSelected}
                  onChange={() => setSelectedIds(allSelected ? [] : result.items.map((item) => item.id))}
                />
                Select all on this page
              </label>
            )}

            <div className="divide-y divide-ink-50">
              {result.items.map((registration) => {
                const shot = mediaUrl(registration.payment_screenshot_url);
                const checked = selectedIds.includes(registration.id);

                return (
                  <div
                    key={registration.id}
                    className={cx('flex flex-col gap-4 px-5 py-4 transition sm:flex-row sm:items-center', checked && 'bg-brand-50/50')}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-4">
                      {status !== 'verified' && (
                        <input
                          type="checkbox"
                          className="h-5 w-5 shrink-0 rounded accent-brand-500"
                          checked={checked}
                          onChange={() => toggle(registration.id)}
                          aria-label={`Select ${registration.name}`}
                        />
                      )}
                      <button
                        type="button"
                        disabled={!shot}
                        onClick={() => setScreenshot({ url: shot, name: registration.name })}
                        className={cx(
                          'relative h-16 w-16 shrink-0 overflow-hidden rounded-xl ring-1 ring-ink-100',
                          shot ? 'cursor-zoom-in' : 'cursor-default'
                        )}
                      >
                        {shot ? (
                          <img src={shot} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <span className="flex h-full w-full flex-col items-center justify-center bg-ink-50 text-ink-300">
                            <ImageIcon className="h-5 w-5" />
                          </span>
                        )}
                      </button>
                      <div className="min-w-0">
                        <p className="truncate font-bold text-ink-900">
                          {registration.name}
                          {registration.registration_no && (
                            <span className="ml-2 text-xs font-bold text-brand-600">{registration.registration_no}</span>
                          )}
                        </p>
                        <p className="truncate text-sm text-ink-400">
                          {registration.mobile} {registration.email ? `· ${registration.email}` : ''}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2">
                          <PaymentBadge status={registration.payment_status} short />
                          {registration.payment_amount && (
                            <span className="text-xs font-semibold text-ink-500">{money(registration.payment_amount)}</span>
                          )}
                          {registration.payment_method === 'razorpay' ? (
                            <span className="rounded-full bg-sky2-100 px-2 py-0.5 text-xs font-bold text-sky2-500">Paid online</span>
                          ) : (
                            !shot && <span className="text-xs text-ink-400">No screenshot yet</span>
                          )}
                          {registration.payment_verified_at && (
                            <span className="text-xs text-ink-400">on {formatDateTime(registration.payment_verified_at)}</span>
                          )}
                        </div>
                        {registration.payment_remark && <p className="mt-1 text-xs text-red-600">Remark: {registration.payment_remark}</p>}
                      </div>
                    </div>

                    <div className="flex gap-2 sm:shrink-0">
                      {status !== 'verified' && (
                        <Button
                          variant="success"
                          size="sm"
                          icon={Check}
                          loading={busyId === registration.id}
                          onClick={() => verify(registration)}
                          className="flex-1 sm:flex-none"
                        >
                          Verify
                        </Button>
                      )}
                      {status !== 'rejected' && (
                        <Button
                          variant="danger-soft"
                          size="sm"
                          icon={XCircle}
                          onClick={() => setRejecting({ ids: [registration.id], name: registration.name })}
                          className="flex-1 sm:flex-none"
                        >
                          Reject
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        <Pagination page={result.page} lastPage={result.lastPage} total={result.total} onChange={setPage} />
      </Card>

      <Modal open={Boolean(screenshot)} onClose={() => setScreenshot(null)} title={`Payment screenshot · ${screenshot?.name || ''}`} size="lg">
        {screenshot && <img src={screenshot.url} alt="Payment screenshot" className="mx-auto max-h-[70vh] rounded-2xl" />}
      </Modal>

      <Modal
        open={Boolean(rejecting)}
        onClose={() => setRejecting(null)}
        title={rejecting?.ids?.length > 1 ? `Reject ${rejecting.ids.length} payments` : `Reject payment of ${rejecting?.name || ''}`}
        subtitle="The attendee keeps their QR pass. They can upload a new screenshot."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRejecting(null)}>
              Cancel
            </Button>
            <Button variant="danger" loading={bulkBusy} onClick={submitReject}>
              Reject payment
            </Button>
          </>
        }
      >
        <Textarea
          label="Reason (shown to the attendee)"
          rows={3}
          value={remark}
          onChange={(event) => setRemark(event.target.value)}
          placeholder="For example: Amount does not match the entry fee."
        />
      </Modal>
    </>
  );
}
