// BUG-177: the shared session helper.
import { installBrowser, validToken } from "test-utils/sessionHarness";
import instance from "api/axios";
import {
  authFetch,
  clearSession,
  hasSession,
  navigation,
  refreshAccessToken,
  signOut,
  storeAccessToken,
  SIGN_IN_PATH,
} from "./session";

jest.mock("axios", () => require("axios/dist/node/axios.cjs"));

beforeEach(() => {
  installBrowser();
  jest.spyOn(navigation, "go").mockImplementation(() => {});
});

const both = (key) => [localStorage.getItem(key), sessionStorage.getItem(key)];

describe("signOut / clearSession", () => {
  it("clears access and refresh tokens from both storages and the Authorization header, then goes to sign-in", () => {
    localStorage.setItem("access_token", "a1");
    localStorage.setItem("refresh_token", "r1");
    sessionStorage.setItem("access_token", "a2");
    sessionStorage.setItem("refresh_token", "r2");
    instance.defaults.headers.common.Authorization = "Bearer a1";
    signOut();
    expect(both("access_token")).toEqual([null, null]);
    expect(both("refresh_token")).toEqual([null, null]);
    expect(instance.defaults.headers.common.Authorization).toBeUndefined();
    expect(navigation.go).toHaveBeenCalledWith(SIGN_IN_PATH);
    expect(hasSession()).toBe(false);
  });

  it("clearSession alone does not navigate and leaves unrelated keys", () => {
    localStorage.setItem("theme", "dark");
    localStorage.setItem("refresh_token", "r1");
    clearSession();
    expect(localStorage.getItem("theme")).toBe("dark");
    expect(localStorage.getItem("refresh_token")).toBeNull();
    expect(navigation.go).not.toHaveBeenCalled();
  });
});

describe("hasSession", () => {
  it("is true with either token, in either storage", () => {
    expect(hasSession()).toBe(false);
    localStorage.setItem("refresh_token", "r");
    expect(hasSession()).toBe(true);
    localStorage.clear();
    sessionStorage.setItem("access_token", "a");
    expect(hasSession()).toBe(true);
  });
});

describe("Remember me: where a refreshed access token is stored", () => {
  it("on: the refresh token is in localStorage, so the new access token goes to localStorage only", () => {
    localStorage.setItem("refresh_token", "r");
    storeAccessToken("new");
    expect(localStorage.getItem("access_token")).toBe("new");
    expect(sessionStorage.getItem("access_token")).toBeNull();
  });

  it("off: the session lives in sessionStorage, and a refresh does NOT leak it into localStorage (before and after)", () => {
    sessionStorage.setItem("access_token", "old");
    sessionStorage.setItem("refresh_token", "r");
    expect(localStorage.getItem("access_token")).toBeNull();
    storeAccessToken("new");
    expect(sessionStorage.getItem("access_token")).toBe("new");
    expect(localStorage.getItem("access_token")).toBeNull();
    expect(localStorage.getItem("refresh_token")).toBeNull();
  });

  it("refreshAccessToken uses the same rule", async () => {
    sessionStorage.setItem("refresh_token", "r");
    scriptFetch([200], validToken());
    await refreshAccessToken();
    expect(sessionStorage.getItem("access_token")).toBeTruthy();
    expect(localStorage.getItem("access_token")).toBeNull();
  });
});

// fetch mock: calls to the refresh endpoint get `refreshResult`; every other call takes the next scripted status.
function scriptFetch(statuses, refreshResult) {
  const queue = [...statuses];
  global.fetch = jest.fn((url) => {
    if (String(url).endsWith("/auth/refresh/")) {
      return refreshResult instanceof Error
        ? Promise.reject(refreshResult)
        : Promise.resolve({
            status: refreshResult ? 200 : 401,
            ok: Boolean(refreshResult),
            json: () => Promise.resolve({ access: refreshResult }),
          });
    }
    const status = queue.length > 1 ? queue.shift() : queue[0];
    return Promise.resolve({ status, ok: status < 400, json: () => Promise.resolve({}) });
  });
  return global.fetch;
}
const refreshCalls = () =>
  global.fetch.mock.calls.filter(([u]) => String(u).endsWith("/auth/refresh/"));
const apiCalls = () =>
  global.fetch.mock.calls.filter(([u]) => !String(u).endsWith("/auth/refresh/"));

describe("authFetch", () => {
  it("passes a good response straight through", async () => {
    localStorage.setItem("access_token", "a");
    localStorage.setItem("refresh_token", "r");
    scriptFetch([200]);
    expect((await authFetch("/x")).status).toBe(200);
    expect(refreshCalls()).toHaveLength(0);
    expect(apiCalls()[0][1].headers.Authorization).toBe("Bearer a");
  });

  it("on a 401 with a working refresh token: refreshes, retries with the new token, and does not sign out", async () => {
    localStorage.setItem("access_token", "old");
    localStorage.setItem("refresh_token", "r");
    const fresh = validToken();
    scriptFetch([401, 200], fresh);
    const res = await authFetch("/x");
    expect(res.status).toBe(200);
    expect(refreshCalls()).toHaveLength(1);
    expect(JSON.parse(refreshCalls()[0][1].body)).toEqual({ refresh: "r" });
    expect(apiCalls()[1][1].headers.Authorization).toBe(`Bearer ${fresh}`);
    expect(localStorage.getItem("access_token")).toBe(fresh);
    expect(localStorage.getItem("refresh_token")).toBe("r");
    expect(navigation.go).not.toHaveBeenCalled();
  });

  it("a session with only a refresh token still works", async () => {
    localStorage.setItem("refresh_token", "r");
    scriptFetch([401, 200], validToken());
    expect((await authFetch("/x")).status).toBe(200);
    expect(navigation.go).not.toHaveBeenCalled();
  });

  it("when the refresh fails (refused or network error): signs out, both tokens cleared", async () => {
    for (const refreshResult of [null, new Error("network")]) {
      localStorage.setItem("access_token", "old");
      localStorage.setItem("refresh_token", "bad");
      navigation.go.mockClear();
      scriptFetch([401], refreshResult);
      await authFetch("/x");
      expect(both("access_token")).toEqual([null, null]);
      expect(both("refresh_token")).toEqual([null, null]);
      expect(navigation.go).toHaveBeenCalledWith(SIGN_IN_PATH);
    }
  });

  it("with no refresh token: signs out without calling the refresh endpoint", async () => {
    localStorage.setItem("access_token", "old");
    scriptFetch([401]);
    await authFetch("/x");
    expect(refreshCalls()).toHaveLength(0);
    expect(navigation.go).toHaveBeenCalledWith(SIGN_IN_PATH);
    expect(hasSession()).toBe(false);
  });

  it("if the retry is still refused: signs out", async () => {
    localStorage.setItem("access_token", "old");
    localStorage.setItem("refresh_token", "r");
    scriptFetch([401], validToken());
    await authFetch("/x");
    expect(navigation.go).toHaveBeenCalledWith(SIGN_IN_PATH);
  });
});
