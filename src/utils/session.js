// BUG-177 (Heart MDU-053): one place for "is there a session" and "end the session".
// A session is an access token OR a refresh token, in localStorage ("Remember me" on) or
// sessionStorage (off). Nothing here talks to the backend except the refresh call.
export const SIGN_IN_PATH = "/authentication/sign-in";
const TOKEN_KEYS = ["access_token", "refresh_token"];

const API_URL =
  process.env.REACT_APP_API_URL ||
  `${window.location.protocol}//${window.location.hostname}:8000/api`;

const read = (key) => localStorage.getItem(key) || sessionStorage.getItem(key);

export const getAccessToken = () => read("access_token");
export const getRefreshToken = () => read("refresh_token");
export const hasSession = () => Boolean(getAccessToken() || getRefreshToken());

// Clear both token kinds from both storages and the shared axios Authorization header.
export function clearSession() {
  TOKEN_KEYS.forEach((key) => {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
  });
  // AuthContext keeps a default Authorization header on the shared axios client; drop it too.
  // Required lazily so importing this helper does not load the axios client.
  try {
    // eslint-disable-next-line global-require
    delete require("api/axios").default.defaults.headers.common.Authorization;
  } catch (err) {
    /* the client is not loaded: nothing to clear */
  }
}

// Wrapper so tests can observe the redirect (a full page load, like the old Logout did).
export const navigation = {
  go: (path) => {
    window.location.href = path;
  },
};

// End the session and go to the sign-in page.
export function signOut(path = SIGN_IN_PATH) {
  clearSession();
  navigation.go(path);
}

// A refreshed access token goes to the storage the session started in: "Remember me" off keeps
// the refresh token in sessionStorage only, so the new access token must not leak into localStorage.
export function storeAccessToken(token) {
  const sessionOnly =
    Boolean(sessionStorage.getItem("refresh_token")) && !localStorage.getItem("refresh_token");
  (sessionOnly ? sessionStorage : localStorage).setItem("access_token", token);
}

// Ask for a new access token with the refresh token. Returns it, or null if there is none or it failed.
export async function refreshAccessToken() {
  const refresh = getRefreshToken();
  if (!refresh) return null;
  try {
    const response = await fetch(`${API_URL}/auth/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh }),
    });
    if (!response.ok) return null;
    const { access } = await response.json();
    if (!access) return null;
    storeAccessToken(access);
    return access;
  } catch (err) {
    return null;
  }
}

// fetch() with the stored access token. On a 401 it refreshes once and retries; it signs the user out
// only when there is no refresh token or the refresh fails (or the retry is still refused).
export async function authFetch(url, options = {}) {
  const run = (token) =>
    fetch(url, {
      ...options,
      headers: { ...(options.headers || {}), Authorization: `Bearer ${token}` },
    });
  let response = await run(getAccessToken());
  if (response.status !== 401) return response;
  const fresh = await refreshAccessToken();
  if (!fresh) {
    signOut();
    return response;
  }
  response = await run(fresh);
  if (response.status === 401) signOut();
  return response;
}
