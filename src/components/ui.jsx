import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileText,
  Inbox,
  Loader2,
  UploadCloud,
  X,
} from 'lucide-react';
import { toast } from 'sonner';

export const cx = (...classes) => classes.filter(Boolean).join(' ');

/* ------------------------------------------------------------------ */
/* Buttons                                                             */
/* ------------------------------------------------------------------ */

const BUTTON_VARIANTS = {
  primary: 'bg-ink-900 text-white hover:bg-ink-800 shadow-lg shadow-ink-900/10',
  accent: 'bg-gradient-to-r from-brand-500 to-brand-600 text-white hover:from-brand-600 hover:to-brand-700 shadow-lg shadow-brand-500/30',
  secondary: 'bg-white text-ink-900 border border-ink-100 hover:border-ink-200 hover:bg-ink-50/60 shadow-sm',
  ghost: 'text-ink-700 hover:bg-ink-50',
  danger: 'bg-red-600 text-white hover:bg-red-700 shadow-lg shadow-red-600/20',
  'danger-soft': 'bg-red-50 text-red-700 hover:bg-red-100',
  success: 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-lg shadow-emerald-600/20',
  'success-soft': 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100',
};

const BUTTON_SIZES = {
  sm: 'h-10 px-3.5 text-sm gap-1.5 rounded-xl',
  md: 'h-12 px-5 text-[15px] gap-2 rounded-xl',
  lg: 'h-14 px-7 text-base gap-2.5 rounded-2xl',
  icon: 'h-11 w-11 rounded-xl',
};

export function Button({
  as: Component = 'button',
  variant = 'primary',
  size = 'md',
  loading = false,
  icon: Icon,
  iconRight: IconRight,
  className,
  children,
  disabled,
  type,
  ...props
}) {
  const isButton = Component === 'button';

  return (
    <Component
      type={isButton ? type || 'button' : undefined}
      disabled={isButton ? disabled || loading : undefined}
      className={cx(
        'inline-flex select-none items-center justify-center whitespace-nowrap font-semibold transition-all duration-200',
        'active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-300/50',
        'disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100',
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        className
      )}
      {...props}
    >
      {loading ? (
        <Loader2 className="h-5 w-5 shrink-0 animate-spin" />
      ) : Icon ? (
        <Icon className="h-5 w-5 shrink-0" strokeWidth={2} />
      ) : null}
      {children}
      {IconRight && !loading ? <IconRight className="h-5 w-5 shrink-0" strokeWidth={2} /> : null}
    </Component>
  );
}

/* ------------------------------------------------------------------ */
/* Form fields                                                         */
/* ------------------------------------------------------------------ */

const inputBase =
  'block w-full rounded-xl border border-ink-100 bg-white px-4 text-[15px] text-ink-900 placeholder:text-ink-300 shadow-sm transition ' +
  'focus:border-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-200/50 disabled:cursor-not-allowed disabled:bg-ink-50';

const inputError = 'border-red-300 focus:border-red-400 focus:ring-red-100';

export function FieldShell({ label, required, error, hint, htmlFor, className, children }) {
  return (
    <div className={cx('space-y-2', className)}>
      {label && (
        <label htmlFor={htmlFor} className="block text-sm font-semibold text-ink-800">
          {label}
          {required && <span className="ml-0.5 text-brand-600">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="flex items-start gap-1.5 text-sm font-medium text-red-600 animate-fade-in">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </p>
      ) : hint ? (
        <p className="text-sm text-ink-400">{hint}</p>
      ) : null}
    </div>
  );
}

export function Input({ label, error, hint, required, icon: Icon, className, inputClassName, ...props }) {
  const id = useId();

  return (
    <FieldShell label={label} required={required} error={error} hint={hint} htmlFor={id} className={className}>
      <div className="relative">
        {Icon && <Icon className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-300" />}
        <input
          id={id}
          aria-invalid={Boolean(error)}
          className={cx(inputBase, 'h-12', Icon && 'pl-12', error && inputError, inputClassName)}
          {...props}
        />
      </div>
    </FieldShell>
  );
}

export function Textarea({ label, error, hint, required, className, rows = 4, ...props }) {
  const id = useId();

  return (
    <FieldShell label={label} required={required} error={error} hint={hint} htmlFor={id} className={className}>
      <textarea
        id={id}
        rows={rows}
        aria-invalid={Boolean(error)}
        className={cx(inputBase, 'py-3 leading-relaxed', error && inputError)}
        {...props}
      />
    </FieldShell>
  );
}

export function Select({ label, error, hint, required, options = [], placeholder, className, ...props }) {
  const id = useId();

  return (
    <FieldShell label={label} required={required} error={error} hint={hint} htmlFor={id} className={className}>
      <div className="relative">
        <select
          id={id}
          aria-invalid={Boolean(error)}
          className={cx(inputBase, 'h-12 appearance-none pr-11', error && inputError)}
          {...props}
        >
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-300" />
      </div>
    </FieldShell>
  );
}

export function Checkbox({ checked, onChange, label, description, disabled, className }) {
  return (
    <label
      className={cx(
        'flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition',
        checked ? 'border-brand-300 bg-brand-50/60' : 'border-ink-100 bg-white hover:border-ink-200',
        disabled && 'cursor-not-allowed opacity-60',
        className
      )}
    >
      <span
        className={cx(
          'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition',
          checked ? 'border-brand-500 bg-brand-500 text-white' : 'border-ink-200 bg-white'
        )}
      >
        {checked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
      </span>
      <input
        type="checkbox"
        className="sr-only"
        checked={Boolean(checked)}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-ink-900">{label}</span>
        {description && <span className="mt-0.5 block text-sm text-ink-400">{description}</span>}
      </span>
    </label>
  );
}

export function Toggle({ checked, onChange, label, description, disabled }) {
  return (
    <div className="flex items-center justify-between gap-6 py-2">
      <div className="min-w-0">
        <p className="font-semibold text-ink-900">{label}</p>
        {description && <p className="mt-0.5 text-sm text-ink-400">{description}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={Boolean(checked)}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cx(
          'relative inline-flex h-8 w-14 shrink-0 rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-300/50 disabled:opacity-50',
          checked ? 'bg-brand-500' : 'bg-ink-200'
        )}
      >
        <span
          className={cx(
            'absolute top-1 h-6 w-6 rounded-full bg-white shadow-md transition-all duration-200',
            checked ? 'left-7' : 'left-1'
          )}
        />
      </button>
    </div>
  );
}

export function FileInput({ label, accept, file, onChange, error, hint, required, previewUrl, compact = false }) {
  const id = useId();
  const inputRef = useRef(null);
  const [localPreview, setLocalPreview] = useState(null);

  useEffect(() => {
    if (file && file.type?.startsWith('image/')) {
      const url = URL.createObjectURL(file);
      setLocalPreview(url);
      return () => URL.revokeObjectURL(url);
    }
    setLocalPreview(null);
    return undefined;
  }, [file]);

  const shownPreview = localPreview || (!file ? previewUrl : null);

  return (
    <FieldShell label={label} required={required} error={error} hint={hint} htmlFor={id}>
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(event) => (event.key === 'Enter' || event.key === ' ') && inputRef.current?.click()}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          const dropped = event.dataTransfer.files?.[0];
          if (dropped) onChange(dropped);
        }}
        className={cx(
          'group flex cursor-pointer items-center gap-4 rounded-2xl border-2 border-dashed bg-white transition',
          compact ? 'p-3' : 'p-5',
          error ? 'border-red-300' : 'border-ink-100 hover:border-brand-400 hover:bg-brand-50/40'
        )}
      >
        {shownPreview ? (
          <img src={shownPreview} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover ring-1 ring-ink-100" />
        ) : (
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-ink-50 text-ink-400 transition group-hover:bg-brand-100 group-hover:text-brand-600">
            {file ? <FileText className="h-6 w-6" /> : <UploadCloud className="h-6 w-6" />}
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold text-ink-900">
            {file ? file.name : previewUrl ? 'Replace file' : 'Choose a file'}
          </span>
          <span className="block text-sm text-ink-400">
            {file ? `${(file.size / 1024).toFixed(0)} KB · tap to change` : 'Tap to browse or drop a file here'}
          </span>
        </span>
        {file && (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onChange(null);
              if (inputRef.current) inputRef.current.value = '';
            }}
            className="rounded-lg p-2 text-ink-300 hover:bg-ink-50 hover:text-ink-700"
            aria-label="Remove file"
          >
            <X className="h-5 w-5" />
          </button>
        )}
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept={accept}
          className="hidden"
          onChange={(event) => onChange(event.target.files?.[0] || null)}
        />
      </div>
    </FieldShell>
  );
}

/* ------------------------------------------------------------------ */
/* Display                                                             */
/* ------------------------------------------------------------------ */

const BADGE_TONES = {
  neutral: 'bg-ink-50 text-ink-600 ring-ink-100',
  gold: 'bg-brand-50 text-brand-700 ring-brand-200',
  success: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  warning: 'bg-amber-50 text-amber-700 ring-amber-200',
  danger: 'bg-red-50 text-red-700 ring-red-200',
  info: 'bg-sky-50 text-sky-700 ring-sky-200',
  dark: 'bg-white text-brand-700 ring-brand-200',
};

const DOT_TONES = {
  neutral: 'bg-ink-400',
  gold: 'bg-brand-500',
  success: 'bg-emerald-500',
  warning: 'bg-amber-500',
  danger: 'bg-red-500',
  info: 'bg-sky-500',
  dark: 'bg-brand-500',
};

export function Badge({ tone = 'neutral', dot = false, className, children }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ring-1 ring-inset',
        BADGE_TONES[tone],
        className
      )}
    >
      {dot && <span className={cx('h-1.5 w-1.5 rounded-full', DOT_TONES[tone])} />}
      {children}
    </span>
  );
}

const PAYMENT_STATUS = {
  not_required: { tone: 'neutral', label: 'Free' },
  pending: { tone: 'warning', label: 'Payment pending' },
  verified: { tone: 'success', label: 'Payment verified' },
  rejected: { tone: 'danger', label: 'Payment rejected' },
};

export function PaymentBadge({ status, short = false }) {
  const info = PAYMENT_STATUS[status] || { tone: 'neutral', label: status || 'Unknown' };
  const label = short ? info.label.replace('Payment ', '') : info.label;
  return (
    <Badge tone={info.tone} dot>
      {label.charAt(0).toUpperCase() + label.slice(1)}
    </Badge>
  );
}

export function Card({ className, children, ...props }) {
  return (
    <div className={cx('card', className)} {...props}>
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, actions, icon: Icon }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-ink-50 px-6 py-5">
      <div className="flex min-w-0 items-start gap-3">
        {Icon && (
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
            <Icon className="h-5 w-5" />
          </span>
        )}
        <div className="min-w-0">
          <h3 className="text-base font-bold text-ink-900">{title}</h3>
          {subtitle && <p className="mt-0.5 text-sm text-ink-400">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Spinner({ className }) {
  return <Loader2 className={cx('h-6 w-6 animate-spin text-brand-500', className)} />;
}

export function PageLoader({ label = 'Loading…', fullscreen = false }) {
  return (
    <div className={cx('flex flex-col items-center justify-center gap-4', fullscreen ? 'min-h-screen' : 'py-24')}>
      <div className="relative h-12 w-12">
        <span className="absolute inset-0 rounded-full border-4 border-ink-100" />
        <span className="absolute inset-0 animate-spin rounded-full border-4 border-transparent border-t-brand-500" />
      </div>
      <p className="text-sm font-medium text-ink-400">{label}</p>
    </div>
  );
}

export function Skeleton({ className }) {
  return <div className={cx('animate-pulse rounded-xl bg-ink-100/60', className)} />;
}

export function EmptyState({ icon: Icon = Inbox, title, text, action, className }) {
  return (
    <div className={cx('flex flex-col items-center px-6 py-16 text-center', className)}>
      <span className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-50 to-mist text-brand-600 ring-1 ring-brand-100">
        <Icon className="h-7 w-7" />
      </span>
      <h3 className="text-lg font-bold text-ink-900">{title}</h3>
      {text && <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink-400">{text}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function PageHeader({ eyebrow, title, subtitle, actions }) {
  return (
    <div className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between animate-slide-up">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className="heading-display text-3xl sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-[15px] text-ink-400">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
    </div>
  );
}

// Pastel card colours: background, border and icon chip
const STAT_TONES = {
  violet: { card: 'from-brand-100 to-brand-50 border-brand-200/70', icon: 'bg-white/80 text-brand-600' },
  sky: { card: 'from-sky2-100 to-sky2-50 border-sky-200/70', icon: 'bg-white/80 text-sky2-500' },
  mint: { card: 'from-mint-100 to-mint-50 border-emerald-200/70', icon: 'bg-white/80 text-mint-500' },
  peach: { card: 'from-peach-100 to-peach-50 border-orange-200/70', icon: 'bg-white/80 text-peach-500' },
  white: { card: 'from-white to-white border-ink-100/80', icon: 'bg-brand-50 text-brand-600' },
};

export function StatCard({ label, value, icon: Icon, hint, tone = 'white' }) {
  const style = STAT_TONES[tone] || STAT_TONES.white;

  return (
    <div className={cx('relative overflow-hidden rounded-3xl border bg-gradient-to-br p-6 shadow-sm', style.card)}>
      <div className="relative flex items-start justify-between gap-3">
        <p className="text-sm font-semibold text-ink-500">{label}</p>
        {Icon && (
          <span className={cx('flex h-10 w-10 items-center justify-center rounded-xl shadow-sm', style.icon)}>
            <Icon className="h-5 w-5" />
          </span>
        )}
      </div>
      <p className="relative mt-3 font-display text-4xl font-semibold tracking-tight text-ink-900">{value}</p>
      {hint && <p className="relative mt-1 text-sm text-ink-400">{hint}</p>}
    </div>
  );
}

export function ProgressBar({ value = 0, max = 100, tone = 'gold', className }) {
  const percent = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;

  return (
    <div className={cx('h-2.5 w-full overflow-hidden rounded-full bg-ink-50', className)}>
      <div
        className={cx(
          'h-full rounded-full transition-all duration-700',
          tone === 'gold' ? 'bg-gradient-to-r from-brand-400 to-pink-300' : 'bg-gradient-to-r from-emerald-300 to-emerald-500'
        )}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

export function Pagination({ page, lastPage, total, onChange }) {
  if (!lastPage || lastPage <= 1) {
    return total ? <p className="px-6 py-4 text-sm text-ink-400">{total} total</p> : null;
  }

  return (
    <div className="flex items-center justify-between gap-4 border-t border-ink-50 px-6 py-4">
      <p className="text-sm text-ink-400">
        Page <span className="font-semibold text-ink-700">{page}</span> of {lastPage}
        {total ? ` · ${total} total` : ''}
      </p>
      <div className="flex gap-2">
        <Button variant="secondary" size="icon" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Previous page">
          <ChevronLeft className="h-5 w-5" />
        </Button>
        <Button variant="secondary" size="icon" disabled={page >= lastPage} onClick={() => onChange(page + 1)} aria-label="Next page">
          <ChevronRight className="h-5 w-5" />
        </Button>
      </div>
    </div>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-2xl bg-ink-50 p-1">
      {tabs.map((tab) => (
        <button
          key={tab.value}
          type="button"
          onClick={() => onChange(tab.value)}
          className={cx(
            'h-10 rounded-xl px-4 text-sm font-semibold transition',
            value === tab.value ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-500 hover:text-ink-800'
          )}
        >
          {tab.label}
          {tab.count !== undefined && <span className="ml-1.5 text-ink-400">{tab.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function CopyButton({ text, label = 'Copy', size = 'sm', variant = 'secondary' }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success('Copied to clipboard');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('Could not copy. Please copy it manually.');
    }
  };

  return (
    <Button variant={variant} size={size} icon={copied ? Check : Copy} onClick={copy}>
      {copied ? 'Copied' : label}
    </Button>
  );
}

export function Avatar({ name, src, size = 'md' }) {
  const sizes = { sm: 'h-9 w-9 text-xs', md: 'h-11 w-11 text-sm', lg: 'h-16 w-16 text-lg' };
  const letters = String(name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  if (src) {
    return <img src={src} alt="" className={cx('shrink-0 rounded-full object-cover ring-2 ring-white', sizes[size])} />;
  }

  return (
    <span
      className={cx(
        'flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-200 to-pink-100 font-bold text-brand-700 ring-2 ring-white',
        sizes[size]
      )}
    >
      {letters}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Dialogs                                                             */
/* ------------------------------------------------------------------ */

export function Modal({ open, onClose, title, subtitle, children, footer, size = 'md' }) {
  useEffect(() => {
    if (!open) return undefined;

    const onKey = (event) => event.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  const widths = { sm: 'sm:max-w-md', md: 'sm:max-w-xl', lg: 'sm:max-w-3xl', xl: 'sm:max-w-5xl' };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div className="absolute inset-0 bg-ink-950/55 backdrop-blur-sm animate-fade-in" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        className={cx(
          'relative flex max-h-[92vh] w-full flex-col rounded-t-3xl bg-white shadow-2xl animate-scale-in sm:rounded-3xl',
          widths[size]
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-ink-50 px-6 py-5">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-ink-900">{title}</h2>
            {subtitle && <p className="mt-0.5 text-sm text-ink-400">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="-mr-2 rounded-xl p-2 text-ink-300 transition hover:bg-ink-50 hover:text-ink-700"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-6">{children}</div>
        {footer && (
          <div className="flex flex-col-reverse gap-3 border-t border-ink-50 px-6 py-4 sm:flex-row sm:justify-end">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

export function ConfirmDialog({
  open,
  title = 'Are you sure?',
  message,
  confirmLabel = 'Confirm',
  tone = 'danger',
  loading = false,
  onConfirm,
  onClose,
}) {
  return (
    <Modal
      open={open}
      onClose={loading ? undefined : onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex gap-4">
        <span
          className={cx(
            'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl',
            tone === 'danger' ? 'bg-red-50 text-red-600' : 'bg-brand-50 text-brand-600'
          )}
        >
          <AlertTriangle className="h-5 w-5" />
        </span>
        <p className="pt-2 text-[15px] leading-relaxed text-ink-600">{message}</p>
      </div>
    </Modal>
  );
}
