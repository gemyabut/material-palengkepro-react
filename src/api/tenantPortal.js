/**
 * Tenant portal API client (Unit 15, DEC-042).
 *
 * Uses raw fetch (not the operator axios instance) so tenant tokens
 * never bleed into operator request headers.
 *
 * All authenticated calls attach the tenant_access_token from localStorage.
 */
import {
  getTenantSession,
  setTenantAccessToken,
  clearTenantSession,
  setLoginNotice,
  SESSION_ENDED_MESSAGE,
} from "utils/tenantPortalAuth";

const BASE =
  process.env.REACT_APP_API_URL ||
  `${window.location.protocol}//${window.location.hostname}:8000/api`;

function authHeaders() {
  const token = localStorage.getItem("tenant_access_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// BUG-185: renew the tenant session with the tenant refresh token, only for tenant keys. The same
// POST /api/auth/refresh/ the operator client uses (it accepts tenant tokens and applies the
// is_active / sign-in-lock rule). Concurrent 401s share one refresh call.
let refreshInFlight = null;

function refreshTenantToken() {
  if (refreshInFlight) return refreshInFlight;
  const { refresh } = getTenantSession();
  if (!refresh) return Promise.resolve(null);
  const attempt = (async () => {
    try {
      const res = await fetch(`${BASE}/auth/refresh/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh }),
      });
      if (!res.ok) return null;
      const { access } = await res.json();
      if (!access) return null;
      setTenantAccessToken(access);
      return access;
    } catch (e) {
      return null;
    }
  })();
  refreshInFlight = attempt;
  attempt.finally(() => {
    refreshInFlight = null;
  });
  return attempt;
}

// The session really ended: clear the tenant keys only, leave a message for the sign-in page.
function sessionEnded() {
  clearTenantSession();
  setLoginNotice(SESSION_ENDED_MESSAGE);
  const err = new Error(SESSION_ENDED_MESSAGE);
  err.status = 401;
  err.sessionEnded = true;
  return err;
}

// Send a request; on a 401 renew once and retry once; end the session only if the renewal fails.
// `renewable` is false for the sign-in call itself (a 401 there is a wrong password).
async function send(makeRequest, { renewable = true } = {}) {
  let res = await makeRequest(authHeaders());
  if (res.status !== 401 || !renewable) return res;
  const fresh = await refreshTenantToken();
  if (!fresh) throw sessionEnded();
  res = await makeRequest({ Authorization: `Bearer ${fresh}` });
  if (res.status === 401) throw sessionEnded();
  return res;
}

// BUG-191: the server now sends one message per reason for an IsTenantPortal refusal ("This page is for tenants
// only.", "Your account is not ready. Please visit the market office.", "You must change your password before
// continuing."). A 403 while the saved must-change-password flag is true still means "go change it" (unchanged); any
// other 403 shows the server's own text as it is, or a plain fallback when there is none. Display only.
async function failure(res) {
  let body = {};
  try {
    body = await res.json();
  } catch (e) {
    body = {};
  }
  const err = new Error(body.detail || body.error || `HTTP ${res.status}`);
  err.status = res.status;
  if (res.status === 403) {
    err.mustChangePassword = getTenantSession().mustChangePassword;
    if (!err.mustChangePassword) {
      err.message =
        typeof body.detail === "string" && body.detail
          ? body.detail
          : "You don't have access to this page.";
    }
  }
  return err;
}

async function apiFetch(path, options = {}) {
  const res = await send(
    (auth) =>
      fetch(`${BASE}/tenant${path}`, {
        ...options,
        headers: { "Content-Type": "application/json", ...auth, ...(options.headers || {}) },
      }),
    { renewable: !path.startsWith("/auth/login/") }
  );
  if (!res.ok) throw await failure(res);
  return res.json();
}

async function apiFetchBlob(path) {
  const res = await send((auth) => fetch(`${BASE}/tenant${path}`, { headers: auth }));
  if (!res.ok) throw await failure(res);
  return { blob: await res.blob(), headers: res.headers };
}

// No Content-Type here — the browser sets multipart/form-data with the
// correct boundary itself when body is a FormData instance. apiFetch's
// hardcoded "application/json" header would corrupt a multipart request.
async function apiFetchMultipart(path, { method = "POST", body } = {}) {
  const res = await send((auth) => fetch(`${BASE}/tenant${path}`, { method, body, headers: auth }));
  if (!res.ok) throw await failure(res);
  return res.json();
}

function soaQs(periodStart, periodEnd) {
  if (!periodStart) return "";
  return `?period_start=${encodeURIComponent(periodStart)}&period_end=${encodeURIComponent(periodEnd)}`;
}

export const tenantPortalApi = {
  /** D3 login: POST {identifier, password} → {access, refresh, must_change_password, tenant_name, tenant_id_code} */
  login: (identifier, password) =>
    apiFetch("/auth/login/", { method: "POST", body: JSON.stringify({ identifier, password }) }),

  /** D3 change-password: clears must_change_password on success */
  changePassword: (old_password, new_password, confirm_password) =>
    apiFetch("/auth/change-password/", {
      method: "POST",
      body: JSON.stringify({ old_password, new_password, confirm_password }),
    }),

  dashboard: () => apiFetch("/dashboard/"),

  /** Task #115 item 4: first active market_administrator's contact info */
  marketAdminContact: () => apiFetch("/market-admin-contact/"),

  /** D5: default last 12 months if no params */
  soa: (periodStart, periodEnd) => apiFetch(`/soa/${soaQs(periodStart, periodEnd)}`),

  /** D6: SOA PDF download */
  soaPdf: (periodStart, periodEnd) => apiFetchBlob(`/soa/pdf/${soaQs(periodStart, periodEnd)}`),

  /** Task #115 item 7: single invoice detail — lines + payment applications */
  invoiceDetail: (invoiceId) => apiFetch(`/invoices/${invoiceId}/`),

  /** Task #115 item 5: current document-on-file status (pre-capture display) */
  documentStatus: () => apiFetch("/document-upload/"),

  /** Task #115 item 5: tenant uploads/replaces their own document (kiosk camera capture) */
  uploadDocument: (file) => {
    const form = new FormData();
    form.append("uploaded_documents", file);
    return apiFetchMultipart("/document-upload/", { method: "PATCH", body: form });
  },

  /** Task #115 item 5 extension: current photograph-on-file status (pre-capture display) */
  photographStatus: () => apiFetch("/photograph-upload/"),

  /** Task #115 item 5 extension: tenant uploads/replaces their own photograph (kiosk camera capture) */
  uploadPhotograph: (file) => {
    const form = new FormData();
    form.append("photograph", file);
    return apiFetchMultipart("/photograph-upload/", { method: "PATCH", body: form });
  },

  /** PR 4 (ID Card feature, PR #100): current contact-person photo status (pre-capture display) */
  contactPhotographStatus: () => apiFetch("/contact-photograph-upload/"),

  /** PR 4: tenant uploads/replaces their contact person's photograph (kiosk camera capture).
   *  Does NOT reset verification_status -- that reset is specific to the tenant's own
   *  identity photo (uploadPhotograph above), per PR #100 discipline. */
  uploadContactPhotograph: (file) => {
    const form = new FormData();
    form.append("contact_person_photograph", file);
    return apiFetchMultipart("/contact-photograph-upload/", { method: "PATCH", body: form });
  },

  /** Task #115 item 2: emails the SOA PDF to the tenant's email_address on file */
  emailSoaPdf: (periodStart, periodEnd) =>
    apiFetch(`/soa/pdf/email/${soaQs(periodStart, periodEnd)}`, { method: "POST" }),

  payments: (page = 1, pageSize = 20) =>
    apiFetch(`/payments/?page=${page}&page_size=${pageSize}`),

  /** D6: per-payment receipt PDF */
  paymentReceiptPdf: (paymentId) => apiFetchBlob(`/payments/${paymentId}/receipt/`),
};

/** Trigger browser download from a blob response */
export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
