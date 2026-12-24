import { useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, MessageCircle, ShieldCheck, Smartphone, Ticket } from 'lucide-react';
import { toast } from 'sonner';
import { useAttendee } from '../../context/AttendeeContext';
import { Button, Card, Input, cx } from '../../components/ui';
import { publicApi } from '../../api/endpoints';
import { useEventBranding } from '../../layouts/PublicLayout';
import EventLogoHero from '../../components/EventLogoHero';

const CODE_LENGTH = 6;

function CodeInput({ value, onChange, error, disabled }) {
  const refs = useRef([]);
  const digits = Array.from({ length: CODE_LENGTH }, (_, index) => value[index] || '');

  const setDigit = (index, digit) => {
    const next = digits.slice();
    next[index] = digit;
    onChange(next.join(''));
  };

  return (
    <div className="flex justify-between gap-2 sm:gap-3">
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(element) => (refs.current[index] = element)}
          value={digit}
          disabled={disabled}
          inputMode="numeric"
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          maxLength={1}
          aria-label={`Digit ${index + 1}`}
          onChange={(event) => {
            const digitValue = event.target.value.replace(/\D/g, '').slice(-1);
            setDigit(index, digitValue);
            if (digitValue && index < CODE_LENGTH - 1) refs.current[index + 1]?.focus();
          }}
          onKeyDown={(event) => {
            if (event.key === 'Backspace' && !digits[index] && index > 0) refs.current[index - 1]?.focus();
          }}
          onPaste={(event) => {
            const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, CODE_LENGTH);
            if (pasted) {
              event.preventDefault();
              onChange(pasted);
              refs.current[Math.min(pasted.length, CODE_LENGTH - 1)]?.focus();
            }
          }}
          className={cx(
            'h-14 w-full min-w-0 rounded-2xl border-2 bg-white text-center text-2xl font-bold text-ink-900 shadow-sm transition sm:h-16',
            'focus:border-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-200/50',
            error ? 'border-red-300' : digit ? 'border-ink-200' : 'border-ink-100'
          )}
        />
      ))}
    </div>
  );
}

/** "98765 43210", "+91 9876543210" or "09876543210" -> "9876543210" */
function cleanMobile(value) {
  const digits = value.replace(/\D/g, '');
  return digits.replace(/^(91|0)(?=\d{10}$)/, '');
}

function readLogin(value) {
  const text = value.trim();
  if (text.includes('@')) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)
      ? { ok: true, channel: 'email', value: text.toLowerCase() }
      : { ok: false, error: 'Please enter a valid email address.' };
  }
  const mobile = cleanMobile(text);
  return /^[6-9]\d{9}$/.test(mobile)
    ? { ok: true, channel: 'whatsapp', value: mobile }
    : { ok: false, error: 'Please enter your 10 digit mobile number.' };
}

export default function AttendeeLogin() {
  const { isAuthenticated, requestCode, verifyCode } = useAttendee();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const eventSlug = searchParams.get('event');

  const [event, setEvent] = useState(null);
  const [step, setStep] = useState('login');
  const [login, setLogin] = useState('');
  const [sentTo, setSentTo] = useState({ channel: 'whatsapp', value: '' });
  const [code, setCode] = useState('');
  const [loginError, setLoginError] = useState('');
  const [codeError, setCodeError] = useState('');
  const [busy, setBusy] = useState(false);
  const [resendIn, setResendIn] = useState(0);

  // Opened from an event page: show that event's logos and colours
  useEffect(() => {
    if (!eventSlug) return undefined;
    let active = true;
    publicApi
      .eventWithBranding(eventSlug)
      .then((result) => active && result?.event?.slug && setEvent(result.event))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [eventSlug]);

  useEventBranding(event);

  useEffect(() => {
    if (resendIn <= 0) return undefined;
    const timer = setTimeout(() => setResendIn((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  const afterLogin = location.state?.from || (eventSlug ? `/my?event=${encodeURIComponent(eventSlug)}` : '/my');

  if (isAuthenticated) {
    return <Navigate to={afterLogin} replace />;
  }

  const sendCode = async (submitEvent) => {
    submitEvent?.preventDefault();
    const parsed = step === 'code' ? { ok: true, ...sentTo } : readLogin(login);

    if (!parsed.ok) {
      setLoginError(parsed.error);
      return;
    }

    setBusy(true);
    setLoginError('');

    try {
      const payload = await requestCode(parsed.value);
      setSentTo({ channel: payload?.channel || parsed.channel, value: parsed.value });
      setStep('code');
      setCode('');
      setCodeError('');
      setResendIn(Number(payload?.resend_after_seconds) || 60);
      toast.success(payload?.message || 'We have sent you a 6 digit code.');

      // Only on a developer machine while nothing is really sent
      if (payload?.dev_code) {
        toast.info(`Testing code: ${payload.dev_code}`, { duration: 15000 });
      }
    } catch (error) {
      const waitMatch = error.friendly?.match(/(\d+)\s+seconds/);
      if (error.status === 429 && waitMatch) {
        setSentTo({ channel: parsed.channel, value: parsed.value });
        setStep('code');
        setResendIn(Number(waitMatch[1]));
      }
      if (error.fieldErrors?.login) setLoginError(error.friendly || error.fieldErrors.login);
    } finally {
      setBusy(false);
    }
  };

  const confirm = async (submitEvent) => {
    submitEvent?.preventDefault();

    if (code.length !== CODE_LENGTH) {
      setCodeError('Please enter all 6 digits.');
      return;
    }

    setBusy(true);
    setCodeError('');

    try {
      await verifyCode(sentTo.value, code);
      toast.success('You are logged in.');
      navigate(afterLogin, { replace: true });
    } catch (error) {
      setCodeError(error.fieldErrors?.code || error.friendly || 'The code is not correct.');
      setCode('');
    } finally {
      setBusy(false);
    }
  };

  const viaWhatsApp = sentTo.channel === 'whatsapp';
  const shownTo = viaWhatsApp ? `+91 ${sentTo.value.slice(0, 5)} ${sentTo.value.slice(5)}` : sentTo.value;

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-lg flex-col justify-center px-5 py-8 sm:py-16">
      <EventLogoHero event={event} className="mb-6 animate-slide-up" />

      <Card className="w-full overflow-hidden animate-scale-in">
        <div className="pastel-band relative px-8 py-8 text-center">
          <span className="relative mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-brand-600 shadow-sm">
            {step === 'login' ? <Ticket className="h-6 w-6" /> : <ShieldCheck className="h-6 w-6" />}
          </span>
          <h1 className="relative mt-4 font-display text-3xl text-ink-900">
            {step === 'login' ? 'Unlock your entry pass' : 'Check your WhatsApp'}
          </h1>
          <p className="relative mt-2 text-ink-500">
            {step === 'login'
              ? 'Enter the mobile number you registered with. Your QR pass opens in seconds.'
              : `We sent a 6 digit code to ${shownTo}`}
          </p>
        </div>

        <div className="p-8">
          {step === 'login' ? (
            <form onSubmit={sendCode} noValidate className="space-y-6">
              <Input
                label="Registered mobile number"
                icon={Smartphone}
                inputMode="tel"
                autoComplete="tel"
                autoFocus
                placeholder="10 digit mobile number"
                value={login}
                onChange={(changeEvent) => {
                  setLogin(changeEvent.target.value);
                  setLoginError('');
                }}
                error={loginError}
                hint="Registered with an email? You can type your email here instead."
              />
              <Button type="submit" size="lg" className="w-full" loading={busy} iconRight={ArrowRight}>
                Send code
              </Button>
              <p className="flex items-center justify-center gap-2 text-center text-sm text-ink-400">
                <MessageCircle className="h-4 w-4" />
                No password needed. The code comes on WhatsApp.
              </p>
            </form>
          ) : (
            <form onSubmit={confirm} noValidate className="space-y-6">
              <CodeInput
                value={code}
                disabled={busy}
                error={codeError}
                onChange={(next) => {
                  setCode(next);
                  setCodeError('');
                }}
              />
              {codeError && <p className="text-center text-sm font-medium text-red-600">{codeError}</p>}

              <Button type="submit" size="lg" variant="accent" className="w-full" loading={busy}>
                Verify and continue
              </Button>

              <div className="flex items-center justify-between text-sm">
                <button
                  type="button"
                  onClick={() => setStep('login')}
                  className="inline-flex items-center gap-1.5 font-semibold text-ink-500 hover:text-ink-900"
                >
                  <ArrowLeft className="h-4 w-4" /> {viaWhatsApp ? 'Change number' : 'Change email'}
                </button>
                <button
                  type="button"
                  disabled={resendIn > 0 || busy}
                  onClick={sendCode}
                  className="font-semibold text-brand-600 hover:text-brand-700 disabled:text-ink-300"
                >
                  {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend code'}
                </button>
              </div>
              <p className="text-center text-xs text-ink-400">
                {viaWhatsApp
                  ? 'The message comes on the WhatsApp of this number. It can take up to a minute.'
                  : 'Check your spam folder if the email does not arrive in a minute.'}
              </p>
            </form>
          )}
        </div>
      </Card>
    </div>
  );
} 