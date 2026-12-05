// BUG-177: the Dashboard no longer signs the user out on a 401 while the refresh token works.
import { Routes, Route } from "react-router-dom";
import { navigation } from "utils/session";
import {
  installBrowser,
  mount,
  unmountAll,
  validToken,
  expiredToken,
} from "test-utils/sessionHarness";
import Dashboard from "./index";

global.IS_REACT_ACT_ENVIRONMENT = true;
jest.mock("axios", () => require("axios/dist/node/axios.cjs")); // CRA's jest can't load axios' ESM build
jest.mock("react-github-btn", () => () => null);
// eslint-disable-next-line react/prop-types
jest.mock("examples/LayoutContainers/DashboardLayout", () => ({ children }) => (
  <div>{children}</div>
));
jest.mock("examples/Navbars/DashboardNavbar", () => () => null);
jest.mock("layouts/profile/hooks/useProfile", () => () => ({ userProfile: null }));
jest.mock("api/cashPosition", () => ({ getCashPosition: () => Promise.resolve(null) }));
jest.mock("api/markets", () => ({ getMarket: () => Promise.resolve({ code: "ECM" }) }));
jest.mock("layouts/tenants/api/tenantSummary", () => ({
  getTenantSummary: () => Promise.resolve({ total: 24, by_status: [], by_verification: [] }),
}));

const STATS = {
  kpis: {
    occupancy: { total_tenants: 4321, total_stalls: 30, active_leases: 25, occupancy_pct: "83.33" },
    arrears: { total_outstanding: 0 },
    collections: {},
  },
  collections_by_collector: [],
  occupancy_by_section: [],
};
const res = (status, body = {}) =>
  Promise.resolve({ status, ok: status < 400, json: () => Promise.resolve(body) });
const isRefresh = (url) => String(url).endsWith("/auth/refresh/");
// scripted dashboard responses; the refresh endpoint answers `refresh` (an access token), or 401 when null
function script(dashboard, refresh) {
  const queue = [...dashboard];
  global.fetch = jest.fn((url) =>
    isRefresh(url)
      ? refresh
        ? res(200, { access: refresh })
        : res(401)
      : queue.length > 1
      ? queue.shift()()
      : queue[0]()
  );
}
const refreshes = () => global.fetch.mock.calls.filter(([u]) => isRefresh(u));
const dashCalls = () => global.fetch.mock.calls.filter(([u]) => !isRefresh(u));
const tree = (
  <Routes>
    <Route path="/dashboard" element={<Dashboard />} />
    <Route path="*" element={<div>SIGN-IN-PAGE</div>} />
  </Routes>
);

beforeEach(() => {
  installBrowser();
  jest.spyOn(navigation, "go").mockImplementation(() => {});
});
afterEach(unmountAll);

it("an expired access token and a valid refresh token: refreshes, loads, and does not sign out", async () => {
  localStorage.setItem("access_token", expiredToken());
  localStorage.setItem("refresh_token", validToken());
  const fresh = validToken();
  script([() => res(401), () => res(200, STATS)], fresh);
  const host = await mount(tree, "/dashboard");
  expect(refreshes()).toHaveLength(1);
  expect(dashCalls()).toHaveLength(2);
  expect(dashCalls()[1][1].headers.Authorization).toBe(`Bearer ${fresh}`);
  expect(localStorage.getItem("access_token")).toBe(fresh);
  expect(localStorage.getItem("refresh_token")).toBeTruthy();
  expect(navigation.go).not.toHaveBeenCalled();
  expect(host.textContent).toContain("4321");
  expect(host.textContent).not.toContain("SIGN-IN-PAGE");
});

it("an invalid refresh token: signs out and clears both tokens", async () => {
  localStorage.setItem("access_token", validToken());
  localStorage.setItem("refresh_token", "bad");
  script([() => res(401)], null);
  await mount(tree, "/dashboard");
  for (const key of ["access_token", "refresh_token"]) {
    expect([localStorage.getItem(key), sessionStorage.getItem(key)]).toEqual([null, null]);
  }
  expect(navigation.go).toHaveBeenCalledWith("/authentication/sign-in");
});

it("a session with only a refresh token is not sent to sign-in; the dashboard loads after a refresh", async () => {
  localStorage.setItem("refresh_token", validToken());
  script([() => res(401), () => res(200, STATS)], validToken());
  const host = await mount(tree, "/dashboard");
  expect(host.textContent).toContain("4321");
  expect(host.textContent).not.toContain("SIGN-IN-PAGE");
});

it("with no session at all it redirects to sign-in without calling the API", async () => {
  global.fetch = jest.fn();
  const host = await mount(tree, "/dashboard");
  expect(host.textContent).toContain("SIGN-IN-PAGE");
  expect(global.fetch).not.toHaveBeenCalled();
});

it("a 403 is still not a sign-out (a valid session without permission)", async () => {
  localStorage.setItem("access_token", validToken());
  localStorage.setItem("refresh_token", validToken());
  global.fetch = jest.fn(() => res(403));
  const host = await mount(tree, "/dashboard");
  expect(host.textContent).toContain("You do not have permission to view this dashboard.");
  expect(navigation.go).not.toHaveBeenCalled();
  expect(localStorage.getItem("refresh_token")).toBeTruthy();
});

it("the guest view has no Register/Sign Up button", async () => {
  localStorage.setItem("access_token", validToken("guest"));
  localStorage.setItem("refresh_token", validToken("guest"));
  global.fetch = jest.fn(() => res(200, { placeholder: false }));
  const host = await mount(tree, "/dashboard");
  const text = host.textContent.toLowerCase();
  expect(host.textContent).toContain("Welcome, Guest!");
  expect(text).not.toContain("register now");
  expect(text).not.toContain("sign up");
});
