// BUG-177: sign-in with a session goes to the landing page; the page asked for is remembered; Remember me.
import { act } from "react-dom/test-utils";
import { Routes, Route, useLocation } from "react-router-dom";
import axios from "axios";
import { AuthProvider } from "context/AuthContext";
import ProtectedRoute from "components/ProtectedRoute";
import { installBrowser, mount, unmountAll, validToken } from "test-utils/sessionHarness";
import SignIn from "./index";

global.IS_REACT_ACT_ENVIRONMENT = true;
jest.mock("axios", () => require("axios/dist/node/axios.cjs")); // CRA's jest can't load axios' ESM build

beforeEach(() => {
  installBrowser();
});
afterEach(unmountAll);

function Where() {
  const loc = useLocation();
  return <div data-testid="where" data-path={loc.pathname} />;
}
const tree = (
  <AuthProvider>
    <Routes>
      <Route path="/authentication/sign-in" element={<SignIn />} />
      {["/dashboard", "/cash-position", "/deposit-batches", "/octal-console", "/tenant/login"].map(
        (p) => (
          <Route key={p} path={p} element={<div>PAGE {p}</div>} />
        )
      )}
      <Route
        path="/guarded"
        element={
          <ProtectedRoute>
            <div>GUARDED</div>
          </ProtectedRoute>
        }
      />
      <Route
        path="/cash-position-guarded"
        element={
          <ProtectedRoute>
            <div>CASH</div>
          </ProtectedRoute>
        }
      />
    </Routes>
    <Where />
  </AuthProvider>
);
const path = (host) => host.querySelector('[data-testid="where"]').dataset.path;

describe("opening the sign-in page with a working session", () => {
  it.each([
    ["market_administrator", "/dashboard"],
    ["collector", "/cash-position"],
    ["accounting_staff", "/deposit-batches"],
    ["system_administrator", "/octal-console"],
    ["tenant", "/tenant/login"],
  ])("%s goes to %s", async (role, landing) => {
    localStorage.setItem("access_token", validToken(role));
    localStorage.setItem("refresh_token", validToken(role));
    const host = await mount(tree, "/authentication/sign-in");
    expect(path(host)).toBe(landing);
  });

  it("a session that has only a refresh token goes to the landing page too", async () => {
    localStorage.setItem("refresh_token", validToken("collector"));
    const host = await mount(tree, "/authentication/sign-in");
    expect(path(host)).toBe("/cash-position");
  });

  it("a role with no web access stays on the sign-in page", async () => {
    localStorage.setItem("access_token", validToken("security_officer"));
    const host = await mount(tree, "/authentication/sign-in");
    expect(path(host)).toBe("/authentication/sign-in");
    expect(host.textContent).toContain("PalengkeProPH Login");
  });

  it("with no session it shows the sign-in form", async () => {
    const host = await mount(tree, "/authentication/sign-in");
    expect(path(host)).toBe("/authentication/sign-in");
  });
});

function setValue(input, value) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
  act(() => {
    set.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
async function signInAs(host, role, { remember = true } = {}) {
  const access = validToken(role);
  jest.spyOn(axios, "post").mockResolvedValue({ data: { access, refresh: validToken(role) } });
  jest.spyOn(axios, "get").mockResolvedValue({ data: { role, is_staff: false } });
  setValue(host.querySelector('input[name="username"]'), "someone");
  setValue(host.querySelector('input[name="password"]'), "Kite-Orchard-72");
  const box = host.querySelector('input[type="checkbox"]');
  if (box.checked !== remember) await act(async () => box.click());
  await act(async () => {
    host
      .querySelector("form")
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
  return access;
}

describe("returning to the page asked for", () => {
  it("a guarded page without a session goes to sign-in, then back to that page after signing in", async () => {
    const host = await mount(
      <AuthProvider>
        <Routes>
          <Route path="/authentication/sign-in" element={<SignIn />} />
          <Route
            path="/cash-position"
            element={
              <ProtectedRoute>
                <div>CASH-PAGE</div>
              </ProtectedRoute>
            }
          />
          <Route path="/dashboard" element={<div>DASH</div>} />
        </Routes>
        <Where />
      </AuthProvider>,
      "/cash-position"
    );
    expect(path(host)).toBe("/authentication/sign-in");
    await signInAs(host, "market_administrator");
    expect(path(host)).toBe("/cash-position");
    expect(host.textContent).toContain("CASH-PAGE");
  });

  it("without a remembered page it goes to the role's landing page", async () => {
    const host = await mount(tree, "/authentication/sign-in");
    await signInAs(host, "collector");
    expect(path(host)).toBe("/cash-position");
  });
});

describe("Remember me", () => {
  it("on (the default): the tokens are in localStorage", async () => {
    const host = await mount(tree, "/authentication/sign-in");
    expect(host.querySelector('input[type="checkbox"]').checked).toBe(true);
    await signInAs(host, "market_administrator", { remember: true });
    expect(localStorage.getItem("access_token")).toBeTruthy();
    expect(localStorage.getItem("refresh_token")).toBeTruthy();
    expect(sessionStorage.getItem("access_token")).toBeNull();
  });

  it("off: the tokens are in sessionStorage only", async () => {
    const host = await mount(tree, "/authentication/sign-in");
    await signInAs(host, "market_administrator", { remember: false });
    expect(sessionStorage.getItem("access_token")).toBeTruthy();
    expect(sessionStorage.getItem("refresh_token")).toBeTruthy();
    expect(localStorage.getItem("access_token")).toBeNull();
    expect(localStorage.getItem("refresh_token")).toBeNull();
  });
});
