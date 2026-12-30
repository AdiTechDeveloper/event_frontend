// Every backend call lives in this one file.
// If a controller expects a different field name, change it here only.

import { api, apiUrl } from '../lib/api';
import { asItem, asList } from '../lib/normalize';

const data = (request) => request.then((response) => response.data);

/* ------------------------------------------------------------------ */
/* Public pages                                                        */
/* ------------------------------------------------------------------ */

export const publicApi = {
  events: () => data(api.get('/events')),
  event: (slug, config) => data(api.get(`/events/${slug}`, config)),
  form: (slug, config) => data(api.get(`/events/${slug}/form`, config)),
  register: (slug, formData) => data(api.post(`/events/${slug}/register`, formData)),
  registration: (token, config) => data(api.get(`/registration/${token}`, config)),
  uploadPaymentScreenshot: (token, file) => {
    const formData = new FormData();
    formData.append('payment_screenshot', file);
    return data(api.post(`/registration/${token}/payment-screenshot`, formData));
  },
  qrImageUrl: (token) => apiUrl(`/registration/${token}/qr`),
  // Razorpay: get (or create) the fixed amount payment QR, and ask if the payment arrived
  razorpayQr: (token) => data(api.post(`/registration/${token}/razorpay-qr`)),
  razorpayStatus: (token) => data(api.post(`/registration/${token}/razorpay-status`, {}, { silent: true })),
  qrImagePath: (token) => `/registration/${token}/qr`,

  /**
   * Event details with branding. The form endpoint always sends the full public event
   * (theme and logos included), so both answers are merged.
   */
  eventWithBranding: async (slug) => {
    const [eventPayload, formPayload] = await Promise.all([
      api.get(`/events/${slug}`, { silent: true }).then((response) => response.data),
      api.get(`/events/${slug}/form`, { silent: true }).then((response) => response.data).catch(() => null),
    ]);
    const base = asItem(eventPayload, 'event') || {};
    const fromForm = formPayload?.event || {};
    return {
      event: { ...base, ...fromForm },
      fields: formPayload ? asList(formPayload, 'fields', 'form_fields') : [],
      // "Are you a member?" step, or null
      memberCheck: formPayload?.member_check || null,
    };
  },
  memberLookup: (slug, mobile) => data(api.post(`/events/${slug}/member-lookup`, { mobile }, { silent: true })),
};

/* ------------------------------------------------------------------ */
/* Attendee portal                                                     */
/* ------------------------------------------------------------------ */

export const attendeeApi = {
  // login = 10 digit mobile number (code on WhatsApp) or email (code by email)
  requestCode: (login) => data(api.post('/attendee/login-code', { login })),
  verifyCode: (login, code) => data(api.post('/attendee/verify-code', { login, code })),
  me: (config) => data(api.get('/attendee/me', config)),
  logout: () => data(api.post('/attendee/logout', {}, { silent: true })),
  registrations: () => data(api.get('/attendee/registrations')),
  registration: (id) => data(api.get(`/attendee/registrations/${id}`)),
  certificatePath: (id) => `/attendee/registrations/${id}/certificate`,
};

/* ------------------------------------------------------------------ */
/* Staff, admin and super admin login                                  */
/* ------------------------------------------------------------------ */

export const staffAuthApi = {
  login: (username, password) => data(api.post('/login', { username, password })),
  me: (config) => data(api.get('/me', config)),
  logout: () => data(api.post('/logout', {}, { silent: true })),
};

/* ------------------------------------------------------------------ */
/* Scanner                                                             */
/* ------------------------------------------------------------------ */

export const scannerApi = {
  myCheckpoints: (config) => data(api.get('/my-checkpoints', config)),
  myScans: (config) => data(api.get('/my-scans', config)),
  // The scanner shows its own full screen result, so errors are not toasted
  scan: (token, checkpointId) =>
    api.post('/scan', { qr_token: token, token, checkpoint_id: checkpointId }, { silent: true }),
};

/* ------------------------------------------------------------------ */
/* Admin panel                                                         */
/* ------------------------------------------------------------------ */

const ev = (eventId) => `/admin/events/${eventId}`;

// Some controllers compare the event in the body with the event in the URL,
// so event_id is always sent with event-scoped create and update requests.
const withEvent = (eventId, body) => ({ event_id: Number(eventId), ...body });

export const adminApi = {
  // Events
  events: (config) => data(api.get('/admin/events', config)),
  createEvent: (formData) => data(api.post('/admin/events', formData)),
  event: (eventId, config) => data(api.get(ev(eventId), config)),
  // POST, not PUT, because the form can contain files
  updateEvent: (eventId, formData) => data(api.post(ev(eventId), formData)),
  deleteEvent: (eventId) => data(api.delete(ev(eventId))),

  // Logo and payment settings have their own endpoints
  uploadLogo: (eventId, file) => {
    const formData = new FormData();
    formData.append('logo', file);
    return data(api.post(`${ev(eventId)}/logo`, formData));
  },
  removeLogo: (eventId) => data(api.delete(`${ev(eventId)}/logo`)),
  // Look of the public pages, second logo and the WhatsApp thank-you message
  branding: (eventId, config) => data(api.get(`${ev(eventId)}/branding`, config)),
  saveBranding: (eventId, body) => data(api.put(`${ev(eventId)}/branding`, body)),
  memberSettings: (eventId) => data(api.get(`${ev(eventId)}/member-check`)),
  saveMemberSettings: (eventId, body) => data(api.put(`${ev(eventId)}/member-check`, body)),
  members: (eventId, params) => data(api.get(`${ev(eventId)}/members`, { params })),
  addMember: (eventId, body) => data(api.post(`${ev(eventId)}/members`, body)),
  updateMember: (eventId, memberId, body) => data(api.put(`${ev(eventId)}/members/${memberId}`, body)),
  deleteMember: (eventId, memberId) => data(api.delete(`${ev(eventId)}/members/${memberId}`)),
  deleteAllMembers: (eventId) => data(api.delete(`${ev(eventId)}/members`)),
  importMembers: (eventId, rows) => data(api.post(`${ev(eventId)}/members/import`, { rows })),
  uploadPartnerLogo: (eventId, file) => {
    const formData = new FormData();
    formData.append('partner_logo', file);
    return data(api.post(`${ev(eventId)}/partner-logo`, formData));
  },
  removePartnerLogo: (eventId) => data(api.delete(`${ev(eventId)}/partner-logo`)),

  paymentSettings: (eventId, config) => data(api.get(`${ev(eventId)}/payment-settings`, config)),
  savePaymentSettings: (eventId, formData) => data(api.post(`${ev(eventId)}/payment-settings`, formData)),

  // Dashboard
  stats: (eventId, config) => data(api.get(`${ev(eventId)}/stats`, config)),
  checkpointStats: (eventId, config) => data(api.get(`${ev(eventId)}/checkpoint-stats`, config)),

  // Registrations
  registrations: (eventId, params) => data(api.get(`${ev(eventId)}/registrations`, { params })),
  registration: (eventId, registrationId) => data(api.get(`${ev(eventId)}/registrations/${registrationId}`)),
  deleteRegistration: (eventId, registrationId) =>
    data(api.delete(`${ev(eventId)}/registrations/${registrationId}`)),
  registrationsExportPath: (eventId) => `${ev(eventId)}/registrations/export`,
  registrationCategories: (eventId) => data(api.get(`${ev(eventId)}/registration-categories`)),
  updateRegistrationCategory: (eventId, registrationId, category) =>
    data(api.put(`${ev(eventId)}/registrations/${registrationId}/category`, { category })),

  // Payments (both common field names are sent, the controller reads the one it expects)
  payments: (eventId, params) => data(api.get(`${ev(eventId)}/payments`, { params })),
  updatePayment: (eventId, registrationId, status, remark = '') =>
    data(
      api.put(`${ev(eventId)}/registrations/${registrationId}/payment`, {
        payment_status: status,
        status,
        payment_remark: remark,
        remark,
      })
    ),
  bulkPayments: (eventId, ids, status, remark = '') =>
    data(
      api.post(`${ev(eventId)}/payments/bulk`, {
        registration_ids: ids,
        ids,
        payment_status: status,
        status,
        payment_remark: remark,
        remark,
      })
    ),

  // Checkpoints
  checkpoints: (eventId, config) => data(api.get(`${ev(eventId)}/checkpoints`, config)),
  createCheckpoint: (eventId, body) => data(api.post(`${ev(eventId)}/checkpoints`, withEvent(eventId, body))),
  updateCheckpoint: (eventId, checkpointId, body) =>
    data(api.put(`${ev(eventId)}/checkpoints/${checkpointId}`, withEvent(eventId, body))),
  deleteCheckpoint: (eventId, checkpointId) => data(api.delete(`${ev(eventId)}/checkpoints/${checkpointId}`)),
  assignCheckpointStaff: (eventId, checkpointId, userIds) =>
    data(
      api.put(`${ev(eventId)}/checkpoints/${checkpointId}/staff`, {
        user_ids: userIds,
        staff_ids: userIds,
      })
    ),

  // Scan log
  scans: (eventId, params) => data(api.get(`${ev(eventId)}/scans`, { params })),
  deleteScan: (eventId, scanId) => data(api.delete(`${ev(eventId)}/scans/${scanId}`)),

  // Registration form builder
  formFields: (eventId) => data(api.get(`${ev(eventId)}/form-fields`)),
  createField: (eventId, body) => data(api.post(`${ev(eventId)}/form-fields`, withEvent(eventId, body))),
  updateField: (eventId, fieldId, body) =>
    data(api.put(`${ev(eventId)}/form-fields/${fieldId}`, withEvent(eventId, body))),
  deleteField: (eventId, fieldId) => data(api.delete(`${ev(eventId)}/form-fields/${fieldId}`)),
  reorderFields: (eventId, ids) =>
    data(
      api.put(`${ev(eventId)}/form-fields/order`, {
        event_id: Number(eventId),
        ids,
        order: ids,
        fields: ids.map((id, index) => ({ id, sort_order: (index + 1) * 10 })),
      })
    ),

  // Certificates
  certificate: (eventId) => data(api.get(`${ev(eventId)}/certificate`)),
  saveCertificate: (eventId, formData) => data(api.post(`${ev(eventId)}/certificate`, formData)),
  certificatePreviewPath: (eventId) => `${ev(eventId)}/certificate/preview`,
  releaseCertificate: (eventId, released) =>
    data(api.put(`${ev(eventId)}/certificate/release`, { released: released ? 1 : 0 })),

  // Staff
  permissions: (config) => data(api.get('/admin/permissions', config)),
  staff: (params, config) => data(api.get('/admin/staff', { params, ...config })),
  createStaff: (body) => data(api.post('/admin/staff', body)),
  updateStaff: (id, body) => data(api.put(`/admin/staff/${id}`, body)),
  deleteStaff: (id) => data(api.delete(`/admin/staff/${id}`)),

  // Admins (super admin only)
  admins: () => data(api.get('/admin/admins')),
  createAdmin: (body) => data(api.post('/admin/admins', body)),
  updateAdmin: (id, body) => data(api.put(`/admin/admins/${id}`, body)),
  deleteAdmin: (id) => data(api.delete(`/admin/admins/${id}`)),
};