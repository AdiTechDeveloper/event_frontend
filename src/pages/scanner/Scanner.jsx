import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Html5Qrcode } from 'html5-qrcode';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CameraOff,
  CheckCircle2,
  Keyboard,
  LogOut,
  MapPin,
  RefreshCw,
  ScanLine,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { scannerApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { asList } from '../../lib/normalize';
import { isHumanMessage } from '../../lib/errors';
import { Button, Input, Modal, cx } from '../../components/ui';
import { LOGO_SRC } from '../../components/Logo';

const READER_ID = 'qr-reader';
const LAST_CHECKPOINT_KEY = 'ev_scanner_checkpoint';
const RESULT_SECONDS = 2.4;
const SAME_CODE_COOLDOWN_MS = 4000;

// What each backend result looks like on screen
const RESULTS = {
  allowed: { tone: 'success', title: 'Access granted', icon: CheckCircle2, fallback: 'Welcome!' },
  already_scanned: { tone: 'warning', title: 'Already scanned', icon: AlertTriangle, fallback: 'This QR code was already scanned here.' },
  invalid_qr: { tone: 'danger', title: 'Invalid QR code', icon: XCircle, fallback: 'This QR code is not registered.' },
  wrong_event: { tone: 'danger', title: 'Different event', icon: XCircle, fallback: 'This pass belongs to another event.' },
  not_assigned: { tone: 'danger', title: 'Not allowed here', icon: XCircle, fallback: 'You are not assigned to this checkpoint.' },
  checkpoint_inactive: { tone: 'danger', title: 'Checkpoint closed', icon: XCircle, fallback: 'This checkpoint is turned off.' },
  account_inactive: { tone: 'danger', title: 'Account inactive', icon: XCircle, fallback: 'Your account is inactive. Please contact the admin.' },
  checkpoint_not_found: { tone: 'danger', title: 'Checkpoint not found', icon: XCircle, fallback: 'Please choose your checkpoint again.' },
  network: { tone: 'danger', title: 'No connection', icon: XCircle, fallback: 'Could not reach the server. Please check the internet and scan again.' },
  error: { tone: 'danger', title: 'Scan failed', icon: XCircle, fallback: 'Something went wrong. Please scan again.' },
};

const STATUS_TO_CODE = { 200: 'allowed', 201: 'allowed', 409: 'already_scanned', 404: 'invalid_qr' };

const TONE_STYLES = {
  success: 'from-emerald-500 to-emerald-700',
  warning: 'from-amber-400 to-amber-600',
  danger: 'from-red-500 to-red-700',
};

function readResult(response, error) {
  if (error && !error.response) return { code: 'network', data: {} };

  const status = response?.status ?? error?.response?.status;
  const data = response?.data ?? error?.response?.data ?? {};
  const raw = data.result || data.status || data.code;
  const code = RESULTS[raw] ? raw : STATUS_TO_CODE[status] || (status >= 200 && status < 300 ? 'allowed' : 'error');

  return { code, data };
}

function attendeeFrom(data) {
  return data.registration || data.attendee || data.data?.registration || data.data?.attendee || null;
}

export default function Scanner() {
  const { user, logout, hasAdminAccess } = useAuth();
  const navigate = useNavigate();

  const [checkpoints, setCheckpoints] = useState([]);
  const [loadingCheckpoints, setLoadingCheckpoints] = useState(true);
  const [checkpointId, setCheckpointId] = useState(() => localStorage.getItem(LAST_CHECKPOINT_KEY) || '');
  const [cameraOn, setCameraOn] = useState(false);
  const [starting, setStarting] = useState(false);
  const [result, setResult] = useState(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualToken, setManualToken] = useState('');
  const [counts, setCounts] = useState({ allowed: 0, other: 0 });

  const scannerRef = useRef(null);
  const busyRef = useRef(false);
  const lastCodeRef = useRef({ token: '', at: 0 });
  const checkpointRef = useRef(checkpointId);
  const resultTimer = useRef(null);
  const checkpointsRef = useRef([]);

  useEffect(() => {
    checkpointRef.current = checkpointId;
    if (checkpointId) localStorage.setItem(LAST_CHECKPOINT_KEY, checkpointId);
  }, [checkpointId]);

  const loadCheckpoints = useCallback(async () => {
    setLoadingCheckpoints(true);
    try {
      const list = asList(await scannerApi.myCheckpoints(), 'checkpoints').filter((item) => item.is_active !== false);
      setCheckpoints(list);
      checkpointsRef.current = list;
      setCheckpointId((current) => (list.some((item) => String(item.id) === String(current)) ? current : list[0] ? String(list[0].id) : ''));
    } catch {
      setCheckpoints([]);
    } finally {
      setLoadingCheckpoints(false);
    }
  }, []);

  useEffect(() => {
    loadCheckpoints();
  }, [loadCheckpoints]);

  const closeResult = useCallback(() => {
    clearTimeout(resultTimer.current);
    setResult(null);
    busyRef.current = false;
  }, []);

  const showResult = useCallback(
    (code, data) => {
      const info = RESULTS[code] || RESULTS.error;
      const attendee = attendeeFrom(data);
      const checkpointName = checkpointsRef.current.find((item) => String(item.id) === String(checkpointRef.current))?.name || '';

      // The checkpoint name already says where, so these two results need no extra line
      let message = isHumanMessage(data.message) ? data.message : info.fallback;
      if (code === 'allowed') message = '';
      if (code === 'already_scanned') message = 'This pass was already scanned at this checkpoint.';

      setResult({ ...info, code, message, attendee, checkpointName });
      setCounts((current) => (code === 'allowed' ? { ...current, allowed: current.allowed + 1 } : { ...current, other: current.other + 1 }));

      if (navigator.vibrate) navigator.vibrate(code === 'allowed' ? 120 : [80, 60, 80]);

      clearTimeout(resultTimer.current);
      resultTimer.current = setTimeout(closeResult, RESULT_SECONDS * 1000);
    },
    [closeResult]
  );

  const submitToken = useCallback(
    async (rawToken) => {
      const token = String(rawToken || '').trim();
      if (!token || busyRef.current) return;

      // The camera reads the same code many times per second, ignore repeats
      const now = Date.now();
      if (lastCodeRef.current.token === token && now - lastCodeRef.current.at < SAME_CODE_COOLDOWN_MS) return;
      lastCodeRef.current = { token, at: now };

      if (!checkpointRef.current) {
        toast.error('Please choose your checkpoint first.');
        return;
      }

      busyRef.current = true;

      try {
        const response = await scannerApi.scan(token, Number(checkpointRef.current));
        const { code, data } = readResult(response, null);
        showResult(code, data);
      } catch (error) {
        const { code, data } = readResult(null, error);
        showResult(code, data);
      }
    },
    [showResult]
  );

  const stopCamera = useCallback(async () => {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    setCameraOn(false);

    if (scanner) {
      try {
        if (scanner.isScanning) await scanner.stop();
        scanner.clear();
      } catch {
        // The camera is already stopped
      }
    }
  }, []);

  const startCamera = useCallback(async () => {
    if (!checkpointRef.current) {
      toast.error('Please choose your checkpoint first.');
      return;
    }

    if (!window.isSecureContext) {
      toast.error('The camera needs a secure (https) connection. Use the manual entry or open the site over https.');
      return;
    }

    setStarting(true);

    try {
      await stopCamera();
      const scanner = new Html5Qrcode(READER_ID, { verbose: false });
      scannerRef.current = scanner;

      await scanner.start(
        { facingMode: 'environment' },
        {
          fps: 12,
          qrbox: (width, height) => {
            const size = Math.floor(Math.min(width, height) * 0.72);
            return { width: size, height: size };
          },
          aspectRatio: 1,
        },
        (decodedText) => submitToken(decodedText),
        () => { }
      );

      setCameraOn(true);
    } catch (error) {
      scannerRef.current = null;
      const text = String(error?.message || error || '');
      if (/Permission|NotAllowed/i.test(text)) {
        toast.error('Camera permission was denied. Please allow camera access in your browser settings.');
      } else if (/NotFound|no camera|Requested device not found/i.test(text)) {
        toast.error('No camera was found on this device.');
      } else {
        toast.error('The camera could not be started. Please close other apps using the camera and try again.');
      }
    } finally {
      setStarting(false);
    }
  }, [stopCamera, submitToken]);

  useEffect(
    () => () => {
      clearTimeout(resultTimer.current);
      stopCamera();
    },
    [stopCamera]
  );

  const signOut = async () => {
    await stopCamera();
    await logout();
    navigate('/admin/login', { replace: true });
  };

  const current = checkpoints.find((item) => String(item.id) === String(checkpointId));

  return (
    <div className="pastel-hero flex min-h-screen flex-col text-ink-900">
      <header className="flex items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <div className="flex items-center gap-2">
          {hasAdminAccess ? (
            <Link to="/admin" className="rounded-xl p-2.5 text-ink-500 hover:bg-white" aria-label="Back to admin">
              <ArrowLeft className="h-6 w-6" />
            </Link>
          ) : null}
                    <img src={LOGO_SRC} alt="The Adi Tech" className="h-9 w-auto object-contain" />
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">Scanner</p>
            <p className="text-sm text-ink-500">{user?.name}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex gap-2 text-sm font-bold">
            <span className="rounded-xl bg-emerald-100 px-3 py-1.5 text-emerald-700">{counts.allowed} in</span>
            {counts.other > 0 && <span className="rounded-xl bg-white px-3 py-1.5 text-ink-500">{counts.other} other</span>}
          </div>
          <button type="button" onClick={signOut} className="rounded-xl p-2.5 text-ink-400 hover:bg-white" aria-label="Sign out">
            <LogOut className="h-5 w-5" />
          </button>
        </div>
      </header>

      <div className="px-4 sm:px-6">
        <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-ink-400">Your checkpoint</label>
        {loadingCheckpoints ? (
          <div className="h-14 animate-pulse rounded-2xl bg-white" />
        ) : checkpoints.length === 0 ? (
          <div className="rounded-2xl bg-white p-5 text-center shadow-sm ring-1 ring-ink-100">
            <MapPin className="mx-auto h-7 w-7 text-brand-500" />
            <p className="mt-2 font-bold">No checkpoint assigned</p>
            <p className="mt-1 text-sm text-ink-500">Please ask your admin to assign you to a checkpoint.</p>
            <Button variant="secondary" size="sm" icon={RefreshCw} className="mt-4" onClick={loadCheckpoints}>
              Check again
            </Button>
          </div>
        ) : (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {checkpoints.map((checkpoint) => {
              const selected = String(checkpoint.id) === String(checkpointId);
              return (
                <button
                  key={checkpoint.id}
                  type="button"
                  onClick={() => setCheckpointId(String(checkpoint.id))}
                  className={cx(
                    'flex h-14 shrink-0 flex-col items-start justify-center rounded-2xl px-5 text-left transition',
                    selected ? 'bg-brand-600 text-white shadow-lg shadow-brand-500/30' : 'bg-white text-ink-800 ring-1 ring-ink-100 hover:ring-brand-200'
                  )}
                >
                  <span className="text-[15px] font-bold leading-tight">{checkpoint.name}</span>
                  {checkpoint.event?.name && (
                    <span className={cx('text-xs', selected ? 'text-white/80' : 'text-ink-400')}>{checkpoint.event.name}</span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col items-center justify-center px-4 py-6 sm:px-6">
        <div className="relative aspect-square w-full max-w-md overflow-hidden rounded-[2rem] bg-white shadow-[0_30px_60px_-30px_rgba(114,88,221,0.45)] ring-4 ring-white">
          <div id={READER_ID} className="absolute inset-0" />

          {!cameraOn && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center">
              <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-brand-100 text-brand-600">
                <ScanLine className="h-10 w-10" />
              </span>
              <p className="mt-5 text-lg font-bold">Ready to scan</p>
              <p className="mt-1 text-sm text-ink-500">{current ? `Scanning at ${current.name}` : 'Choose a checkpoint above'}</p>
            </div>
          )}

          {cameraOn && (
            <div className="pointer-events-none absolute inset-[14%] rounded-3xl border-2 border-white shadow-[0_0_0_9999px_rgba(27,30,48,0.35)]">
              <span className="absolute inset-x-6 top-1/2 h-0.5 -translate-y-1/2 animate-pulse bg-white" />
            </div>
          )}
        </div>

        <div className="mt-6 grid w-full max-w-md grid-cols-[1fr_auto] gap-3">
          {cameraOn ? (
            <Button size="lg" variant="secondary" icon={CameraOff} onClick={stopCamera}>
              Stop camera
            </Button>
          ) : (
            <Button size="lg" variant="accent" icon={Camera} loading={starting} disabled={!checkpointId} onClick={startCamera}>
              Start scanning
            </Button>
          )}
          <Button
            size="lg"
            variant="secondary"
            onClick={() => setManualOpen(true)}
            disabled={!checkpointId}
            className="px-5"
            aria-label="Enter code manually"
          >
            <Keyboard className="h-5 w-5" />
          </Button>
        </div>
      </div>

      {result && (
        <button
          type="button"
          onClick={closeResult}
          className={cx('fixed inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-b p-8 text-center animate-fade-in', TONE_STYLES[result.tone])}
        >
          <span className="flex h-28 w-28 items-center justify-center rounded-full bg-white/20 ring-8 ring-white/10 animate-pop">
            <result.icon className="h-16 w-16 text-white" strokeWidth={2.2} />
          </span>
          <p className="mt-8 text-4xl font-extrabold tracking-tight text-white">{result.title}</p>
          {result.attendee?.name && <p className="mt-4 text-3xl font-bold text-white">{result.attendee.name}</p>}
          {result.attendee?.registration_no && (
            <p className="mt-2 rounded-full bg-white/20 px-4 py-1 text-lg font-bold tracking-wide text-white">{result.attendee.registration_no}</p>
          )}
          {result.attendee?.city && <p className="mt-1 text-lg text-white/80">{result.attendee.city}</p>}
          {result.checkpointName && ['allowed', 'already_scanned'].includes(result.code) && (
            <p className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-white/20 px-5 py-2.5 text-xl font-bold text-white">
              <MapPin className="h-5 w-5" />
              {result.checkpointName}
            </p>
          )}
          {result.message && <p className="mt-4 max-w-sm text-lg text-white/90">{result.message}</p>}
          <p className="absolute bottom-10 text-sm font-semibold text-white/70">Tap anywhere to continue</p>
        </button>
      )}

      <Modal
        open={manualOpen}
        onClose={() => setManualOpen(false)}
        title="Enter code manually"
        subtitle="Use this if the QR code cannot be scanned."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setManualOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                const token = manualToken.trim();
                if (!token) {
                  toast.error('Please enter the code.');
                  return;
                }
                setManualOpen(false);
                setManualToken('');
                lastCodeRef.current = { token: '', at: 0 };
                submitToken(token);
              }}
            >
              Check code
            </Button>
          </>
        }
      >
        <div className="text-ink-900">
          <Input label="QR code text" autoFocus value={manualToken} onChange={(event) => setManualToken(event.target.value)} placeholder="32 character code" />
        </div>
      </Modal>
    </div>
  );
}
