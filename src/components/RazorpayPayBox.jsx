import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Loader2, RefreshCw, Smartphone } from 'lucide-react';
import { toast } from 'sonner';
import { publicApi } from '../api/endpoints';
import { formatDateTime, money } from '../lib/format';
import { Button, Card, Skeleton } from './ui';

// How often the page asks the server whether the payment arrived
const CHECK_EVERY_MS = 6000;

/**
 * Shows the fixed amount Razorpay QR of one registration and keeps checking
 * the payment. Calls onPaid() once the payment is confirmed.
 */
export default function RazorpayPayBox({ token, onPaid }) {
  const [qr, setQr] = useState(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [checking, setChecking] = useState(false);
  const [paid, setPaid] = useState(false);
  const paidRef = useRef(false);

  // Kept in a ref, so a new onPaid function from the parent does not reload the QR
  const onPaidRef = useRef(onPaid);
  onPaidRef.current = onPaid;

  const loadQr = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const payload = await publicApi.razorpayQr(token);
      if (payload?.status === 'verified') {
        paidRef.current = true;
        setPaid(true);
        onPaidRef.current?.();
        return;
      }
      setQr(payload);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [token]);

  const checkStatus = useCallback(
    async (manual = false) => {
      if (paidRef.current) return;
      if (manual) setChecking(true);

      try {
        const payload = await publicApi.razorpayStatus(token);
        if (payload?.status === 'verified') {
          paidRef.current = true;
          setPaid(true);
          toast.success('Payment received. Thank you!');
          onPaidRef.current?.();
        } else if (manual) {
          toast.info('We have not received the payment yet. If you just paid, it can take a few seconds.');
        }
      } catch {
        if (manual) toast.error('Could not check the payment right now. Please try again.');
      } finally {
        if (manual) setChecking(false);
      }
    },
    [token]
  );

  useEffect(() => {
    loadQr();
  }, [loadQr]);

  // Keep checking while the QR is on screen
  useEffect(() => {
    if (!qr || paid) return undefined;
    const timer = setInterval(() => checkStatus(false), CHECK_EVERY_MS);
    return () => clearInterval(timer);
  }, [qr, paid, checkStatus]);

  if (paid) {
    return (
      <Card className="flex items-center gap-4 border-emerald-200 bg-mint-50 p-6 animate-scale-in">
        <CheckCircle2 className="h-10 w-10 shrink-0 text-emerald-500" />
        <div>
          <p className="text-lg font-bold text-ink-900">Payment received</p>
          <p className="text-sm text-ink-500">Your payment is confirmed. You are all set for the event.</p>
        </div>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden animate-slide-up">
      <div className="pastel-band px-6 py-5">
        <p className="eyebrow">Complete your payment</p>
        <p className="mt-1 font-display text-2xl font-semibold text-ink-900">{qr?.amount ? money(qr.amount) : 'Pay online'}</p>
      </div>

      <div className="flex flex-col items-center p-6 text-center">
        {loading ? (
          <Skeleton className="h-64 w-64 rounded-3xl" />
        ) : failed ? (
          <div className="py-6">
            <p className="font-semibold text-ink-800">The payment QR could not be loaded.</p>
            <Button variant="secondary" icon={RefreshCw} className="mt-4" onClick={loadQr}>
              Try again
            </Button>
          </div>
        ) : (
          <>
            <div className="rounded-3xl bg-white p-3 shadow-lg ring-1 ring-brand-100">
              <img src={qr?.qr_image_url} alt="Payment QR code" className="h-64 w-64 object-contain" />
            </div>
            <p className="mt-4 flex items-center gap-2 text-sm font-semibold text-ink-700">
              <Smartphone className="h-4 w-4 text-brand-500" /> Scan with GPay, PhonePe, Paytm or any UPI app
            </p>
            <p className="mt-1 text-sm text-ink-400">The amount is already filled in. Your payment is confirmed automatically.</p>
            {qr?.expires_at && <p className="mt-1 text-xs text-ink-400">This QR works until {formatDateTime(qr.expires_at)}</p>}

            <div className="mt-5 flex items-center gap-2 rounded-full bg-ink-50 px-4 py-2 text-xs font-semibold text-ink-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-500" /> Waiting for your payment…
            </div>

            <Button variant="secondary" className="mt-4 w-full" icon={RefreshCw} loading={checking} onClick={() => checkStatus(true)}>
              I have paid, check now
            </Button>
          </>
        )}
      </div>
    </Card>
  );
}
