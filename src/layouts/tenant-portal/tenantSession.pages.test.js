// BUG-185: the tenant pages stop clearing tokens themselves and use the client's result.
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import { MemoryRouter, Routes, Route, useLocation } from "react-router-dom";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import TenantSOA from "./soa";
import TenantPayments from "./payments";
import TenantDashboard from "./dashboard";
import TenantLogin from "./login";
import TenantDocumentUpload from "./document-upload";

global.IS_REACT_ACT_ENVIRONMENT = true;

const res = (status, body = {}) =>
  Promise.resolve({
    ok: status < 300,
    status,
    json: () => Promise.resolve(body),
    headers: { get: () => null },
  });
const DATA = {
  "/tenant/soa/": { sections: [], totals: {}, balance_forward: "0.00" },
  "/tenant/payments/": { results: [], total_pages: 1 },
  "/tenant/dashboard/": {
    outstanding_balance: "100.00",
    outstanding_count: 1,
    as_of: "2026-12-04",
  },
};

// table: URL fragment -> list of response factories (consumed in order; the last repeats)
function route(table) {
  const q = Object.fromEntries(Object.entries(table).map(([k, v]) => [k, [...v]]));
  global.fetch = jest.fn((url) => {
    if (String(url).includes("/market-admin-contact/")) return res(200, { contact: null });
    const key = Object.keys(q).find((k) => String(url).includes(k));
    if (!key) return res(404);
    return q[key].length > 1 ? q[key].shift()() : q[key][0]();
  });
}
const calls = (frag) => global.fetch.mock.calls.filter(([u]) => String(u).includes(frag)).length;

function Where() {
  const loc = useLocation();
  return <div data-testid="where" data-path={loc.pathname} />;
}
const roots = [];
async function open(path) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[path]}>
        <MaterialUIControllerProvider>
          <ThemeProvider theme={theme}>
            <Routes>
              <Route path="/tenant/soa" element={<TenantSOA />} />
              <Route path="/tenant/payments" element={<TenantPayments />} />
              <Route path="/tenant/dashboard" element={<TenantDashboard />} />
              <Route path="/tenant/documents" element={<TenantDocumentUpload />} />
              <Route path="/tenant/login" element={<TenantLogin />} />
              <Route path="/tenant/change-password" element={<div>CHANGE-PASSWORD-PAGE</div>} />
            </Routes>
            <Where />
          </ThemeProvider>
        </MaterialUIControllerProvider>
      </MemoryRouter>
    );
  });
  return host;
}
const here = (host) => host.querySelector('[data-testid="where"]').dataset.path;

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  localStorage.setItem("tenant_access_token", "OLD-ACCESS");
  localStorage.setItem("tenant_refresh_token", "TENANT-REFRESH");
  localStorage.setItem("tenant_must_change_password", "false");
  localStorage.setItem("access_token", "OPERATOR-ACCESS");
  localStorage.setItem("refresh_token", "OPERATOR-REFRESH");
});
afterEach(async () => {
  await act(async () => roots.splice(0).forEach((r) => r.unmount()));
  document.body.innerHTML = "";
});

describe.each([
  ["SOA", "/tenant/soa", "/tenant/soa/"],
  ["Payments", "/tenant/payments", "/tenant/payments/"],
  ["the dashboard", "/tenant/dashboard", "/tenant/dashboard/"],
])("%s", (_name, page, api) => {
  it("an expired access token with a valid refresh token: the page stays and loads after one refresh", async () => {
    route({
      [api]: [() => res(401), () => res(200, DATA[api])],
      "/auth/refresh/": [() => res(200, { access: "NEW-ACCESS" })],
    });
    const host = await open(page);
    expect(here(host)).toBe(page);
    expect(calls("/auth/refresh/")).toBe(1);
    expect(calls(api)).toBe(2);
    expect(localStorage.getItem("tenant_access_token")).toBe("NEW-ACCESS");
    expect(localStorage.getItem("tenant_refresh_token")).toBe("TENANT-REFRESH");
    expect(host.textContent).not.toContain("Failed to load");
  });

  it("an invalid refresh token: tenant keys cleared, operator keys untouched, the sign-in page says why", async () => {
    route({ [api]: [() => res(401)], "/auth/refresh/": [() => res(401)] });
    const host = await open(page);
    expect(here(host)).toBe("/tenant/login");
    expect(host.textContent).toContain("Your session has ended. Please sign in again.");
    expect(localStorage.getItem("tenant_access_token")).toBeNull();
    expect(localStorage.getItem("tenant_refresh_token")).toBeNull();
    expect(localStorage.getItem("access_token")).toBe("OPERATOR-ACCESS");
    expect(localStorage.getItem("refresh_token")).toBe("OPERATOR-REFRESH");
  });

  it("a 403 with a pending password change goes to the change-password page, session kept", async () => {
    localStorage.setItem("tenant_must_change_password", "true");
    route({
      [api]: [() => res(403, { detail: "You must change your password before continuing." })],
    });
    const host = await open(page);
    expect(here(host)).toBe("/tenant/change-password");
    expect(localStorage.getItem("tenant_access_token")).toBe("OLD-ACCESS");
  });

  it("any other 403 does not log out: the page shows a message and the session stays", async () => {
    route({
      [api]: [() => res(403, { detail: "This page is for tenants only." })],
    });
    const host = await open(page);
    expect(here(host)).toBe(page);
    expect(host.textContent).toContain("This page is for tenants only.");
    expect(localStorage.getItem("tenant_access_token")).toBe("OLD-ACCESS");
    expect(localStorage.getItem("tenant_refresh_token")).toBe("TENANT-REFRESH");
  });

  it('a 403 with no detail text shows "You don\'t have access to this page."', async () => {
    route({ [api]: [() => res(403, {})] });
    const host = await open(page);
    expect(here(host)).toBe(page);
    expect(host.textContent).toContain("You don't have access to this page.");
    expect(localStorage.getItem("tenant_access_token")).toBe("OLD-ACCESS");
  });

  it("saved flag false and the server says the password must change (reset while signed in): the page shows that text, stays, keeps the session", async () => {
    route({
      [api]: [() => res(403, { detail: "You must change your password before continuing." })],
    });
    const host = await open(page);
    expect(here(host)).toBe(page);
    expect(host.textContent).toContain("You must change your password before continuing.");
    expect(localStorage.getItem("tenant_access_token")).toBe("OLD-ACCESS");
    expect(localStorage.getItem("tenant_refresh_token")).toBe("TENANT-REFRESH");
  });
});

describe("document upload", () => {
  it("a session that ended while opening the page goes to sign-in with the message", async () => {
    route({
      "/photograph-upload/": [() => res(401)],
      "/document-upload/": [() => res(401)],
      "/contact-photograph-upload/": [() => res(401)],
      "/auth/refresh/": [() => res(401)],
    });
    const host = await open("/tenant/documents");
    expect(here(host)).toBe("/tenant/login");
    expect(host.textContent).toContain("Your session has ended. Please sign in again.");
  });
});

describe("the sign-in page", () => {
  it("shows the notice once, then it is gone", async () => {
    sessionStorage.setItem("tenant_login_notice", "Your session has ended. Please sign in again.");
    localStorage.clear();
    let host = await open("/tenant/login");
    expect(host.textContent).toContain("Your session has ended. Please sign in again.");
    expect(sessionStorage.getItem("tenant_login_notice")).toBeNull();
    await act(async () => roots.splice(0).forEach((r) => r.unmount()));
    document.body.innerHTML = "";
    host = await open("/tenant/login");
    expect(host.textContent).not.toContain("Your session has ended");
  });
});
