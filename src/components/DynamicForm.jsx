import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Check, Mail, Phone, User, MapPin } from 'lucide-react';
import { checkFieldValue, fieldKind } from '../lib/fieldRules';
import { Button, CopyButton, FieldShell, FileInput, Input, Select, Textarea, cx } from './ui';
import { money } from '../lib/format';
import SearchSelect from './SearchSelect';

// Dropdowns longer than this get a search box (cities, member names)
const SEARCH_FROM = 15;

function normaliseOptions(options) {
  return (options || []).map((option) =>
    typeof option === 'string' ? { value: option, label: option } : { value: option.value ?? option.label, label: option.label ?? option.value }
  );
}

/** "Other" in a dropdown opens a box where the person types their own answer. */
const isOther = (value) => typeof value === 'string' && value.trim().toLowerCase() === 'other';

const ICONS = { name: User, email: Mail, mobile: Phone, city: MapPin };

/**
 * Stops wrong characters while typing:
 * mobile takes only 10 digits, name, city, designation and reference take no digits.
 */
function cleanWhileTyping(field, value) {
  if (field.type === 'mobile') return value.replace(/\D/g, '').slice(0, 10);
  if (['person', 'city', 'designation'].includes(fieldKind(field))) return value.replace(/[0-9]/g, '');
  return value;
}

function acceptFor(field) {
  const accept = field.settings?.accept;
  if (accept === 'image' || field.field_key === 'photo') return 'image/*';
  if (accept === 'document') return '.pdf,.doc,.docx';
  return 'image/*,.pdf';
}

function emptyValue(field) {
  if (field.type === 'checkbox') return [];
  if (field.type === 'file') return null;
  return '';
}

/**
 * Draws any registration form from the fields the admin built.
 * Built-in fields (name, mobile, email, city, photo) and custom fields work the same way.
 */
/**
 * payment: { fee, upiId, instructions, qrUrl, mode } for paid events. mode 'razorpay' means the attendee
 * pays with a Razorpay QR on the next page, so no screenshot is asked here. The payment screenshot is then
 * asked for in the same form and sent as "payment_screenshot".
 */
export default function DynamicForm({
  fields,
  onSubmit,
  submitting = false,
  serverErrors = {},
  submitLabel = 'Register now',
  payment = null,
  // Member step: values filled in, questions hidden, answers sent for hidden questions, fields that cannot be changed
  initialValues = {},
  hiddenKeys = [],
  fixedValues = {},
  readOnlyKeys = [],
}) {
  const visibleFields = useMemo(
    () =>
      [...(fields || [])]
        .filter((field) => field.is_active !== false && !hiddenKeys.includes(field.field_key))
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
    [fields, hiddenKeys]
  );

  // A filled-in city that is not in the dropdown is shown as "Other" with the city typed in
  const startValue = (field) => {
    const given = initialValues[field.field_key];
    if (given === undefined || given === null || given === '') return [emptyValue(field), null];

    if (field.type === 'select') {
      const options = normaliseOptions(field.options);
      if (options.some((option) => option.value === given)) return [given, null];
      const other = options.find((option) => isOther(option.value));
      return other ? [other.value, String(given)] : [emptyValue(field), null];
    }

    return [field.type === 'checkbox' ? [].concat(given) : String(given), null];
  };

  const [values, setValues] = useState(() => Object.fromEntries(visibleFields.map((field) => [field.field_key, startValue(field)[0]])));
  const [errors, setErrors] = useState({});
  const [paymentFile, setPaymentFile] = useState(null);
  // What the person typed after choosing "Other", per field
  const [otherText, setOtherText] = useState(() =>
    Object.fromEntries(
      visibleFields
        .map((field) => [field.field_key, startValue(field)[1]])
        .filter(([, typed]) => typed)
    )
  );

  // A server error disappears as soon as the person changes that field
  const [fixedKeys, setFixedKeys] = useState({});
  // Compared as text: the parent may pass a new but equal object on every render
  const serverErrorsKey = JSON.stringify(serverErrors || {});
  useEffect(() => setFixedKeys({}), [serverErrorsKey]);

  const visibleServerErrors = Object.fromEntries(Object.entries(serverErrors || {}).filter(([key]) => !fixedKeys[key]));
  const allErrors = { ...visibleServerErrors, ...errors };

  const markFixed = (key) => setFixedKeys((current) => (current[key] ? current : { ...current, [key]: true }));

  const setValue = (key, value) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
    markFixed(key);
  };

  /** The error for one field, or undefined when it is fine. Used while typing, on leaving a field and on submit. */
  const fieldError = (field, value) => {
    const isEmpty = value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0);

    if (isEmpty) return field.is_required ? `Please fill in ${field.label.toLowerCase()}.` : undefined;

    if (field.type === 'mobile' && !/^[6-9]\d{9}$/.test(String(value).replace(/\D/g, ''))) {
      return 'Please enter a valid 10 digit mobile number.';
    }

    // "Other" chosen: the typed answer is checked like a normal text box
    if (field.type === 'select' && isOther(value)) {
      const typed = (otherText[field.field_key] || '').trim();
      if (!typed) return `Please type your ${field.label.toLowerCase()}.`;
      if (/^others?$/i.test(typed)) return `Please type the name of your ${field.label.toLowerCase()}, not "Other".`;

      return checkFieldValue({ ...field, type: 'text' }, typed) || undefined;
    }

    // Email format, letters only for name, city and designation, a real company name
    const textError = checkFieldValue(field, value);
    if (textError) return textError;

    if (field.type === 'file' && value) {
      const maxKb = Number(field.settings?.max_kb) || 5120;
      if (value.size > maxKb * 1024) return `The file must be smaller than ${Math.round(maxKb / 1024) || 1} MB.`;
    }

    return undefined;
  };

  /** Checks a field when the person leaves it, so mistakes show at once. */
  const checkOnLeave = (field) => {
    const message = fieldError(field, values[field.field_key]);
    setErrors((current) => ({ ...current, [field.field_key]: message }));
  };

  const validate = () => {
    const found = {};

    for (const field of visibleFields) {
      const message = fieldError(field, values[field.field_key]);
      if (message) found[field.field_key] = message;
    }

    if (payment && payment.mode !== 'razorpay') {
      if (!paymentFile) {
        found.payment_screenshot = 'Please upload the payment screenshot.';
      } else if (!paymentFile.type?.startsWith('image/')) {
        found.payment_screenshot = 'The payment screenshot must be an image.';
      } else if (paymentFile.size > 5 * 1024 * 1024) {
        found.payment_screenshot = 'The payment screenshot must be smaller than 5 MB.';
      }
    }

    setErrors(found);
    return found;
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const found = validate();

    if (Object.keys(found).length > 0) {
      toast.error('Please check the highlighted fields.');
      const firstKey = Object.keys(found)[0];
      document.getElementById(`field-${firstKey}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const formData = new FormData();

    for (const field of visibleFields) {
      const key = field.field_key;
      const value = values[key];

      if (field.type === 'checkbox') {
        value.forEach((item) => formData.append(`${key}[]`, item));
      } else if (field.type === 'file') {
        if (value) formData.append(key, value);
      } else if (field.type === 'mobile') {
        formData.append(key, String(value).replace(/\D/g, ''));
      } else if (field.type === 'select' && isOther(value)) {
        // The typed answer is saved, for example the city name, not the word "Other"
        formData.append(key, (otherText[key] || '').trim());
      } else if (value !== '') {
        formData.append(key, String(value).trim());
      }
    }

    // Fixed answers for questions hidden from members, for example "BNI member"
    Object.entries(fixedValues || {}).forEach(([key, value]) => {
      if (hiddenKeys.includes(key) && value !== '' && value !== null && value !== undefined) formData.append(key, String(value));
    });

    if (payment && payment.mode !== 'razorpay' && paymentFile) {
      formData.append('payment_screenshot', paymentFile);
    }

    onSubmit(formData);
  };

  const renderField = (field) => {
    const key = field.field_key;
    const common = {
      label: field.label,
      required: field.is_required,
      error: allErrors[key],
      hint: field.help_text || undefined,
      ...(readOnlyKeys.includes(key) ? { readOnly: true, inputClassName: '!bg-ink-50 text-ink-600 cursor-not-allowed' } : {}),
    };
    const options = normaliseOptions(field.options);

    switch (field.type) {
      case 'textarea':
        return (
          <Textarea
            {...common}
            placeholder={field.placeholder || ''}
            value={values[key]}
            onChange={(event) => setValue(key, event.target.value)}
          />
        );

      case 'select': {
        const otherChosen = isOther(values[key]);
        const pickerProps = otherChosen ? { ...common, error: undefined } : common;

        const picker =
          options.length > SEARCH_FROM ? (
            <SearchSelect
              {...pickerProps}
              placeholder={field.placeholder || 'Select an option'}
              options={options}
              value={values[key]}
              onChange={(value) => setValue(key, value)}
              onBlur={() => checkOnLeave(field)}
            />
          ) : (
            <Select
              {...pickerProps}
              placeholder={field.placeholder || 'Select an option'}
              options={options}
              value={values[key]}
              onChange={(event) => setValue(key, event.target.value)}
            />
          );

        if (!otherChosen) return picker;

        return (
          <div className="space-y-3">
            {picker}
            <Input
              label={`Please type your ${field.label.toLowerCase()}`}
              required
              icon={ICONS[key]}
              autoFocus
              error={allErrors[key]}
              value={otherText[key] || ''}
              onChange={(event) => {
                setOtherText((current) => ({ ...current, [key]: cleanWhileTyping(field, event.target.value) }));
                setErrors((current) => ({ ...current, [key]: undefined }));
                markFixed(key);
              }}
              onBlur={() => checkOnLeave(field)}
            />
          </div>
        );
      }

      case 'radio':
      case 'checkbox': {
        const multiple = field.type === 'checkbox';
        const current = values[key];

        return (
          <FieldShell {...common}>
            <div className="flex flex-wrap gap-2.5">
              {options.map((option) => {
                const selected = multiple ? current.includes(option.value) : current === option.value;

                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => {
                      if (multiple) {
                        setValue(key, selected ? current.filter((item) => item !== option.value) : [...current, option.value]);
                      } else {
                        setValue(key, option.value);
                      }
                    }}
                    className={cx(
                      'inline-flex h-12 items-center gap-2 rounded-xl border px-4 text-[15px] font-semibold transition',
                      selected
                        ? 'border-brand-400 bg-brand-50 text-ink-900 ring-4 ring-brand-200/40'
                        : 'border-ink-100 bg-white text-ink-600 hover:border-ink-200'
                    )}
                  >
                    {selected && <Check className="h-4 w-4 text-brand-600" strokeWidth={3} />}
                    {option.label}
                  </button>
                );
              })}
            </div>
          </FieldShell>
        );
      }

      case 'file':
        return (
          <FileInput
            {...common}
            accept={acceptFor(field)}
            file={values[key]}
            onChange={(file) => setValue(key, file)}
          />
        );

      default: {
        const typeMap = { email: 'email', mobile: 'tel', number: 'number', date: 'date' };

        return (
          <Input
            {...common}
            type={typeMap[field.type] || 'text'}
            inputMode={field.type === 'mobile' ? 'numeric' : undefined}
            maxLength={field.type === 'mobile' ? 10 : undefined}
            autoComplete={key === 'name' ? 'name' : key === 'email' ? 'email' : key === 'mobile' ? 'tel' : undefined}
            icon={ICONS[key]}
            placeholder={field.placeholder || ''}
            value={values[key]}
            onChange={(event) => setValue(key, cleanWhileTyping(field, event.target.value))}
            onBlur={() => checkOnLeave(field)}
          />
        );
      }
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {visibleFields.map((field) => (
        <div key={field.id ?? field.field_key} id={`field-${field.field_key}`}>
          {renderField(field)}
        </div>
      ))}

      {payment && payment.mode === 'razorpay' && (
        <div className="flex items-start gap-4 rounded-2xl border border-brand-100 bg-gradient-to-br from-brand-50 to-pink-50/40 p-5">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-ink-900">Online payment</p>
            <p className="mt-1 text-sm text-ink-500">
              After you register, a payment QR for the exact amount opens. Pay with any UPI app and your payment is confirmed
              automatically. No screenshot needed.
            </p>
          </div>
          <span className="font-display text-xl font-semibold text-ink-900">{money(payment.fee)}</span>
        </div>
      )}

      {payment && payment.mode !== 'razorpay' && (
        <div id="field-payment_screenshot" className="space-y-4 rounded-2xl border border-brand-100 bg-gradient-to-br from-brand-50 to-pink-50/40 p-5">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-bold text-ink-900">Payment</p>
            <span className="font-display text-xl font-semibold text-ink-900">{money(payment.fee)}</span>
          </div>
          {payment.upiId && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white/80 px-4 py-3">
              <span className="text-sm text-ink-500">
                UPI ID: <span className="font-bold text-ink-900">{payment.upiId}</span>
              </span>
              <CopyButton text={payment.upiId} label="Copy" />
            </div>
          )}
          {payment.qrUrl && (
            <div className="flex flex-col items-center rounded-xl bg-white p-4">
              <img src={payment.qrUrl} alt="Payment QR code" className="h-52 w-52 object-contain" />
              <p className="mt-2 text-sm font-semibold text-ink-600">Scan with any UPI app to pay</p>
            </div>
          )}
          {payment.instructions && <p className="whitespace-pre-line text-sm text-ink-500">{payment.instructions}</p>}
          <FileInput
            label="Payment screenshot"
            required
            accept="image/*"
            file={paymentFile}
            onChange={(file) => {
              setPaymentFile(file);
              setErrors((current) => ({ ...current, payment_screenshot: undefined }));
            }}
            error={allErrors.payment_screenshot}
            hint="Take a screenshot after paying and upload it here."
            compact
          />
        </div>
      )}

      <Button type="submit" variant="accent" size="lg" className="w-full" loading={submitting}>
        {submitting ? 'Submitting…' : submitLabel}
      </Button>
      <p className="text-center text-xs text-ink-400">
        Your QR entry pass is created instantly after you register.
      </p>
    </form>
  );
}