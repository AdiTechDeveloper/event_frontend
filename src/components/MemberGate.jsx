import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BadgeCheck, CircleCheck, Smartphone, Ticket, UserPlus } from 'lucide-react';
import { publicApi } from '../api/endpoints';
import { Button, Input } from './ui';

/**
 * First step of the registration form: "Are you a member?"
 * A member types their mobile number and, if it is in the member list, gets a form
 * with their details filled in. Everyone else goes straight to the normal form.
 */
export default function MemberGate({ slug, question, onMember, onGuest }) {
  const [step, setStep] = useState('ask');
  const [mobile, setMobile] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);
  // Set when this number is already registered for the event
  const [registered, setRegistered] = useState('');

  const check = async (event) => {
    event.preventDefault();
    const digits = mobile.replace(/\D/g, '');

    if (!/^[6-9]\d{9}$/.test(digits)) {
      setError('Please enter a valid 10 digit mobile number.');
      return;
    }

    setChecking(true);
    setError('');

    try {
      const result = await publicApi.memberLookup(slug, digits);

      if (result?.already_registered) {
        setRegistered(result.message || 'You have already registered with this mobile number.');
        return;
      }

      if (result?.found) {
        onMember({ mobile: digits, name: result.name, prefill: result.prefill || {} });
      } else {
        onGuest({ mobile: digits, notice: result?.message || 'We could not find this number in the member list. Please fill in the form.' });
      }
    } catch (failure) {
      setError(failure?.fieldErrors?.mobile || failure?.message || 'Something went wrong. Please try again.');
    } finally {
      setChecking(false);
    }
  };

  if (step === 'ask') {
    return (
      <div className="text-center">
        <p className="font-display text-xl text-ink-900 sm:text-2xl">{question}</p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <Button size="lg" icon={BadgeCheck} className="w-full" onClick={() => setStep('mobile')}>
            Yes, I am a member
          </Button>
          <Button size="lg" variant="secondary" icon={UserPlus} className="w-full" onClick={() => onGuest({})}>
            No
          </Button>
        </div>
      </div>
    );
  }

  if (registered) {
    return (
      <div className="text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
          <CircleCheck className="h-7 w-7" />
        </span>
        <p className="mt-4 font-display text-xl text-ink-900 sm:text-2xl">Already registered</p>
        <p className="mx-auto mt-2 max-w-sm text-sm text-ink-500">{registered}</p>

        <Link
          to={`/my/login?event=${encodeURIComponent(slug)}`}
          className="mt-6 inline-flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 px-6 text-base font-bold text-white shadow-sm transition hover:bg-brand-700"
        >
          <Ticket className="h-5 w-5" /> See my pass
        </Link>

        <button
          type="button"
          onClick={() => {
            setRegistered('');
            setMobile('');
          }}
          className="mx-auto mt-3 flex h-11 items-center gap-2 px-4 text-sm font-semibold text-ink-500 hover:text-ink-800"
        >
          <ArrowLeft className="h-4 w-4" /> Use another number
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={check} noValidate className="space-y-5">
      <div>
        <p className="font-display text-xl text-ink-900 sm:text-2xl">Welcome, member</p>
        <p className="mt-1 text-sm text-ink-500">Enter your mobile number and we will fill in your details.</p>
      </div>

      <Input
        label="Your mobile number"
        required
        icon={Smartphone}
        type="tel"
        inputMode="numeric"
        autoComplete="tel"
        autoFocus
        maxLength={10}
        placeholder="10 digit mobile number"
        value={mobile}
        onChange={(event) => {
          setMobile(event.target.value.replace(/\D/g, '').slice(0, 10));
          setError('');
        }}
        error={error}
      />

      <Button type="submit" size="lg" className="w-full" loading={checking} iconRight={ArrowRight}>
        Continue
      </Button>

      <button
        type="button"
        onClick={() => {
          setStep('ask');
          setError('');
        }}
        className="mx-auto flex h-11 items-center gap-2 px-4 text-sm font-semibold text-ink-500 hover:text-ink-800"
      >
        <ArrowLeft className="h-4 w-4" /> Back
      </button>
    </form>
  );
}