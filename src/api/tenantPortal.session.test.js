// BUG-185 (Heart MDU-061): the tenant portal client renews the session with the refresh token and ends it only
// when the session has really ended. Tenant keys only; the operator's keys are never read or written.
import { tenantPortalApi } from "./tenantPortal";
import { getTenantSession, peekLoginNotice, SESSION_ENDED_MESSAGE } from "utils/tenantPortalAuth";

const res = (status, body = {}) =>
  Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
    blob: () => Promise.resolve(new Blob(["pdf"])),
    headers: { get: () => null },
  });

// Script fetch by URL fragment: each entry is consumed in order, the last one repeats.
function route(table) {
  const queues = Object.fromEntries(Object.entries(table).map(([k, v]) => [k, [...v]]));
  global.fetch = jest.fn((url) => {
    const key = Object.keys(queues).find((k) => String(url).includes(k));
    if (!key) return res(404);
    const q = queues[key];
    return q.length > 1 ? q.shift()() : q[0]();
  });
  return global.fetch;
}
const urls = () => global.fetch.mock.calls.map(([u]) => String(u).replace(/^.*\/api/, ""));
const count = (frag) => urls().filter((u) => u.includes(frag)).length;
const bearer = (n) => global.fetch.mock.calls[n][1].headers.Authorization;

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  localStorage.setItem("tenant_access_token", "OLD-ACCESS");
  localStorage.setItem("tenant_refresh_token", "TENANT-REFRESH");
  localStorage.setItem("tenant_must_change_password", "false");
  localStorage.setItem("access_token", "OPERATOR-ACCESS");
  localStorage.setItem("refresh_token", "OPERATOR-REFRESH");
});

describe("an expired access token with a valid refresh token", () => {
  it.each([
    ["SOA", () => tenantPortalApi.soa(), "/tenant/soa/", { sections: [] }],
    ["Payments", () => tenantPortalApi.payments(), "/tenant/payments/", { results: [] }],
    ["the dashboard", () => tenantPortalApi.dashboard(), "/tenant/dashboard/", { ok: true }],
    [
      "the SOA PDF download",
      () => tenantPortalApi.soaPdf("2026-01-01", "2026-12-31"),
      "/tenant/soa/pdf/",
      null,
    ],
    [
      "a document upload",
      () => tenantPortalApi.uploadDocument(new File(["x"], "d.png")),
      "/tenant/document-upload/",
      { uploaded_documents: "u" },
    ],
  ])(
    "%s loads after one refresh, and the request is retried once",
    async (_name, call, frag, body) => {
      route({
        [frag]: [() => res(401), () => res(200, body || {})],
        "/auth/refresh/": [() => res(200, { access: "NEW-ACCESS" })],
      });
      const out = await call();
      expect(out).toBeTruthy();
      expect(count(frag)).toBe(2); // the original request and one retry
      expect(count("/auth/refresh/")).toBe(1);
      expect(bearer(0)).toBe("Bearer OLD-ACCESS");
      expect(bearer(urls().findIndex((u, i) => i > 1 && u.includes(frag)))).toBe(
        "Bearer NEW-ACCESS"
      );
      expect(getTenantSession().access).toBe("NEW-ACCESS");
      expect(getTenantSession().refresh).toBe("TENANT-REFRESH");
    }
  );

  it("the refresh call sends the tenant refresh token, and only tenant keys change", async () => {
    route({
      "/tenant/soa/": [() => res(401), () => res(200, {})],
      "/auth/refresh/": [() => res(200, { access: "NEW" })],
    });
    await tenantPortalApi.soa();
    const refreshCall = global.fetch.mock.calls.find(([u]) => String(u).includes("/auth/refresh/"));
    expect(JSON.parse(refreshCall[1].body)).toEqual({ refresh: "TENANT-REFRESH" });
    expect(localStorage.getItem("access_token")).toBe("OPERATOR-ACCESS");
    expect(localStorage.getItem("refresh_token")).toBe("OPERATOR-REFRESH");
    // and the operator's tokens were never sent
    expect(JSON.stringify(global.fetch.mock.calls)).not.toContain("OPERATOR");
  });
});

describe("two requests at once share one refresh call", () => {
  it("SOA and Payments both 401, one refresh, both retried", async () => {
    route({
      "/tenant/soa/": [() => res(401), () => res(200, { sections: [] })],
      "/tenant/payments/": [() => res(401), () => res(200, { results: [] })],
      "/auth/refresh/": [() => res(200, { access: "NEW" })],
    });
    await Promise.all([tenantPortalApi.soa(), tenantPortalApi.payments()]);
    expect(count("/auth/refresh/")).toBe(1);
    expect(count("/tenant/soa/")).toBe(2);
    expect(count("/tenant/payments/")).toBe(2);
  });
});

describe("when the session has really ended", () => {
  const expectEnded = (err) => {
    expect(err.sessionEnded).toBe(true);
    expect(err.message).toBe(SESSION_ENDED_MESSAGE);
    expect(err.status).toBe(401);
    // tenant keys cleared, operator keys untouched, a message waits for the sign-in page
    expect(localStorage.getItem("tenant_access_token")).toBeNull();
    expect(localStorage.getItem("tenant_refresh_token")).toBeNull();
    expect(localStorage.getItem("access_token")).toBe("OPERATOR-ACCESS");
    expect(localStorage.getItem("refresh_token")).toBe("OPERATOR-REFRESH");
    expect(peekLoginNotice()).toBe("Your session has ended. Please sign in again.");
  };

  it("an invalid refresh token", async () => {
    route({
      "/tenant/soa/": [() => res(401)],
      "/auth/refresh/": [() => res(401, { detail: "Token is invalid" })],
    });
    expectEnded(await tenantPortalApi.soa().catch((e) => e));
  });

  it("a network error during the refresh", async () => {
    global.fetch = jest.fn((url) =>
      String(url).includes("/auth/refresh/") ? Promise.reject(new Error("offline")) : res(401)
    );
    expectEnded(await tenantPortalApi.soa().catch((e) => e));
  });

  it("no refresh token at all: no refresh call is made", async () => {
    localStorage.removeItem("tenant_refresh_token");
    route({
      "/tenant/soa/": [() => res(401)],
      "/auth/refresh/": [() => res(200, { access: "x" })],
    });
    expectEnded(await tenantPortalApi.soa().catch((e) => e));
    expect(count("/auth/refresh/")).toBe(0);
  });

  it("the retry is refused too", async () => {
    route({
      "/tenant/payments/": [() => res(401)],
      "/auth/refresh/": [() => res(200, { access: "NEW" })],
    });
    expectEnded(await tenantPortalApi.payments().catch((e) => e));
    expect(count("/tenant/payments/")).toBe(2);
  });
});

describe("the sign-in call", () => {
  it("a 401 for a wrong password is shown as is: no refresh, no session end", async () => {
    route({
      "/auth/login/": [() => res(401, { detail: "Invalid identifier or password." })],
      "/auth/refresh/": [() => res(200, { access: "x" })],
    });
    const err = await tenantPortalApi.login("TEN-0001", "bad").catch((e) => e);
    expect(err.message).toBe("Invalid identifier or password.");
    expect(err.sessionEnded).toBeUndefined();
    expect(count("/auth/refresh/")).toBe(0);
    expect(getTenantSession().refresh).toBe("TENANT-REFRESH"); // nothing cleared
  });
});

describe("a 403", () => {
  it("while the password still has to be changed: flagged for the change-password page, session kept", async () => {
    localStorage.setItem("tenant_must_change_password", "true");
    route({
      "/tenant/soa/": [
        () => res(403, { detail: "You must change your password before continuing." }),
      ],
    });
    const err = await tenantPortalApi.soa().catch((e) => e);
    expect(err.status).toBe(403);
    expect(err.mustChangePassword).toBe(true);
    expect(getTenantSession().access).toBe("OLD-ACCESS");
    expect(count("/auth/refresh/")).toBe(0);
  });

  it("otherwise it does not log out, and shows the server's own text", async () => {
    route({
      "/tenant/soa/": [
        () => res(403, { detail: "Your account is not ready. Please visit the market office." }),
      ],
    });
    const err = await tenantPortalApi.soa().catch((e) => e);
    expect(err.status).toBe(403);
    expect(err.mustChangePassword).toBe(false);
    expect(err.sessionEnded).toBeUndefined();
    expect(err.message).toBe("Your account is not ready. Please visit the market office.");
    expect(getTenantSession().access).toBe("OLD-ACCESS");
    expect(getTenantSession().refresh).toBe("TENANT-REFRESH");
  });

  it('with no detail text it says "You don\'t have access to this page."', async () => {
    route({ "/tenant/soa/": [() => res(403, {})] });
    const err = await tenantPortalApi.soa().catch((e) => e);
    expect(err.status).toBe(403);
    expect(err.mustChangePassword).toBe(false);
    expect(err.message).toBe("You don't have access to this page.");
    expect(getTenantSession().access).toBe("OLD-ACCESS");
  });

  it("saved flag false but the server says the password must change (reset while signed in): its text is shown, session kept", async () => {
    route({
      "/tenant/soa/": [
        () => res(403, { detail: "You must change your password before continuing." }),
      ],
    });
    const err = await tenantPortalApi.soa().catch((e) => e);
    expect(err.status).toBe(403);
    expect(err.mustChangePassword).toBe(false);
    expect(err.sessionEnded).toBeUndefined();
    expect(err.message).toBe("You must change your password before continuing.");
    expect(getTenantSession().access).toBe("OLD-ACCESS");
    expect(getTenantSession().refresh).toBe("TENANT-REFRESH");
    expect(count("/auth/refresh/")).toBe(0);
  });
});

it("other errors keep their message and status", async () => {
  route({ "/tenant/soa/": [() => res(500, { detail: "Server exploded" })] });
  const err = await tenantPortalApi.soa().catch((e) => e);
  expect(err.status).toBe(500);
  expect(err.message).toBe("Server exploded");
  expect(getTenantSession().access).toBe("OLD-ACCESS");
});
