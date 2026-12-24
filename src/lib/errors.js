// Turns any API or network error into a short, friendly English message.
// Raw server details (stack traces, SQL errors, class names) are never shown to users.

const STATUS_MESSAGES = {
  400: 'The request could not be completed. Please check the details and try again.',
  401: 'Your session has ended. Please log in again.',
  403: 'You do not have permission to do this.',
  404: 'We could not find what you were looking for.',
  405: 'This action is not available.',
  409: 'This action conflicts with existing data.',
  413: 'The file is too large. Please choose a smaller file.',
  419: 'Your session has expired. Please refresh the page and try again.',
  422: 'Please check the details and try again.',
  429: 'Too many attempts. Please wait a moment and try again.',
  500: 'Something went wrong on our side. Please try again in a moment.',
  default: 'Something went wrong. Please try again.',
};

// Text that looks like a technical error and must not reach the user
const TECHNICAL_PATTERN =
  /(SQLSTATE|Exception|Stack trace|Call to|Undefined|not found in|syntax error|vendor[\\/]|\.php|Server Error|No query results|App\\|Illuminate|Symfony|Too Many Attempts|Unauthenticated|does not have the right|This action is unauthorized)/i;

export function isHumanMessage(message) {
  return (
    typeof message === 'string' &&
    message.trim().length > 0 &&
    message.length <= 240 &&
    !TECHNICAL_PATTERN.test(message)
  );
}

export function statusMessage(status) {
  if (status >= 500) return STATUS_MESSAGES[500];
  return STATUS_MESSAGES[status] || STATUS_MESSAGES.default;
}

/**
 * @returns {{ status: number, message: string, fieldErrors: Record<string, string> }}
 */
export function friendlyError(error) {
  if (!error?.response) {
    if (error?.code === 'ECONNABORTED') {
      return {
        status: 0,
        message: 'The server is taking too long to respond. Please try again.',
        fieldErrors: {},
      };
    }

    return {
      status: 0,
      message: 'We cannot reach the server right now. Please check your internet connection and try again.',
      fieldErrors: {},
    };
  }

  const { status, data } = error.response;
  const body = data && typeof data === 'object' ? data : {};
  const fieldErrors = {};

  if (body.errors && typeof body.errors === 'object') {
    for (const [key, value] of Object.entries(body.errors)) {
      const first = Array.isArray(value) ? value[0] : value;
      // "answers.t_shirt_size" and "t_shirt_size" both point to the same form field
      const cleanKey = key.replace(/^answers\./, '').replace(/\.\d+$/, '');

      if (isHumanMessage(first) && !fieldErrors[cleanKey]) {
        fieldErrors[cleanKey] = first;
      }
    }
  }

  const count = Object.keys(fieldErrors).length;

  if (count > 0) {
    return {
      status,
      fieldErrors,
      message: count === 1 ? Object.values(fieldErrors)[0] : 'Please check the highlighted fields and try again.',
    };
  }

  if (status >= 500) {
    return { status, fieldErrors, message: STATUS_MESSAGES[500] };
  }

  if (isHumanMessage(body.message)) {
    return { status, fieldErrors, message: body.message };
  }

  return { status, fieldErrors, message: statusMessage(status) };
}
