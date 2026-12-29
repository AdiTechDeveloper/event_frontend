// Strict checks for the common registration fields.
// The field is recognised from its key and its label, so it also works for
// custom fields made in the form builder (for example "Company name").

const REPEATED = /(.)\1{3,}/u; // the same character 4 times in a row: "gggg", "1111"

export function fieldKind(field) {
  const text = `${field.field_key} ${field.label}`.toLowerCase();

  if (field.field_key === 'name') return 'person';
  if (/company|comapny|organisation|organization|firm|business/.test(text)) return 'company';
  if (/designation|position|job title|role/.test(text)) return 'designation';
  if (/refer|refrence|reference/.test(text)) return 'person';
  if (field.field_key === 'city' || /\bcity\b/.test(text)) return 'city';
  return null;
}

const RULES = {
  person: {
    pattern: /^[\p{L}\p{M}][\p{L}\p{M} .'-]*$/u,
    min: 2,
    max: 80,
    message: 'Please use letters only, for example Rahul Shah.',
  },
  city: {
    pattern: /^[\p{L}\p{M}][\p{L}\p{M} .-]*$/u,
    min: 2,
    max: 50,
    message: 'Please enter a city name using letters only.',
  },
  designation: {
    pattern: /^[\p{L}\p{M}][\p{L}\p{M} .,&/()-]*$/u,
    min: 2,
    max: 60,
    message: 'Please use letters only, for example Managing Director.',
  },
  company: {
    // Numbers are allowed (for example 3M India), but there must be at least 2 letters
    pattern: /^(?=(?:.*\p{L}){2})[\p{L}\p{M}\p{N} .,&'()/-]+$/u,
    min: 2,
    max: 100,
    message: 'Please enter a real company name.',
  },
};

export const EMAIL_PATTERN = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

/** Returns an error message, or null when the value is fine. */
export function checkFieldValue(field, rawValue) {
  if (typeof rawValue !== 'string') return null;
  const value = rawValue.trim();
  if (!value) return null;

  // A picked option comes from the admin's own list, so it is not checked like typed text
  if (['select', 'radio', 'checkbox'].includes(field.type)) return null;

  if (field.type === 'email') {
    return EMAIL_PATTERN.test(value) ? null : 'Please enter a valid email address, for example name@gmail.com.';
  }

  const kind = fieldKind(field);
  const rule = kind && RULES[kind];

  if (rule) {
    if (value.length < rule.min) return `Please enter at least ${rule.min} letters.`;
    if (value.length > rule.max) return `Please keep it under ${rule.max} characters.`;
    if (!rule.pattern.test(value)) return rule.message;
  }

  if (['text', 'textarea'].includes(field.type) || rule) {
    if (REPEATED.test(value.replace(/\s/g, ''))) return 'This does not look right. Please check what you typed.';
  }

  return null;
}