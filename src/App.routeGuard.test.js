// BUG-177 / BUG-178: every operator route needs a session; the sign-in family has no sidebar and the
// public Sign Up page is gone. Real routes, no session.
import { act } from "react-dom/test-utils";
import { Routes, Route, useLocation } from "react-router-dom";
import { AuthProvider } from "context/AuthContext";
import routes from "routes";
import App from "App";
import Sidenav from "examples/Sidenav";
import ProtectedRoute, { isPublicRoute } from "components/ProtectedRoute";
import { navigation } from "utils/session";
import { installBrowser, mount, unmountAll, validToken } from "test-utils/sessionHarness";

global.IS_REACT_ACT_ENVIRONMENT = true;
jest.mock("axios", () => require("axios/dist/node/axios.cjs")); // CRA's jest can't load axios' ESM build
jest.mock("react-github-btn", () => () => null); // ESM-only, not needed here

let apiCalls;
beforeEach(() => {
  apiCalls = installBrowser();
  jest.spyOn(navigation, "go").mockImplementation(() => {});
});
afterEach(unmountAll);

function Where() {
  const loc = useLocation();
  return <div data-testid="where" data-path={loc.pathname} data-from={loc.state?.from || ""} />;
}
const where = (host) => host.querySelector('[data-testid="where"]');

const flatten = (rs) =>
  rs.flatMap((r) => (r.collapse ? flatten(r.collapse) : r.route ? [r.route] : []));
const concrete = (p) => p.replace(/:[A-Za-z0-9_]+/g, "1");
const ALL = flatten(routes);
const GUARDED = ALL.filter((p) => !isPublicRoute(p));
const mountApp = (path) =>
  mount(
    <>
      <App />
      <Where />
    </>,
    path
  );

describe("route guard (no session)", () => {
  it("covers a sensible number of guarded and public routes", () => {
    expect(GUARDED.length).toBeGreaterThan(40);
    expect(GUARDED).toContain("/cash-position");
    expect(GUARDED).toContain("/dashboard");
    expect(ALL.filter(isPublicRoute)).toEqual(
      expect.arrayContaining(["/authentication/sign-in", "/tenant/login"])
    );
  });

  it.each(GUARDED.map((p) => [p]))(
    "%s redirects to sign-in and remembers the page asked for",
    async (route) => {
      const asked = concrete(route);
      const host = await mountApp(asked);
      expect(where(host).dataset.path).toBe("/authentication/sign-in");
      expect(where(host).dataset.from).toBe(asked);
      expect(host.textContent).toContain("PalengkeProPH Login");
      expect(apiCalls).toEqual([]); // no API call was made for the guarded page
    }
  );

  it("a session with only a refresh token passes the guard; with none it does not", async () => {
    const Page = () => <div>SECRET-PAGE</div>;
    const tree = (
      <Routes>
        <Route
          path="/secret"
          element={
            <ProtectedRoute>
              <Page />
            </ProtectedRoute>
          }
        />
        <Route path="/authentication/sign-in" element={<div>SIGN-IN</div>} />
      </Routes>
    );
    let host = await mount(tree, "/secret");
    expect(host.textContent).toBe("SIGN-IN");
    await unmountAll();
    localStorage.setItem("refresh_token", validToken());
    host = await mount(tree, "/secret");
    expect(host.textContent).toBe("SECRET-PAGE");
  });
});

describe("public routes stay public", () => {
  it("forgot password and the tenant portal sign-in render without a session", async () => {
    let host = await mountApp("/authentication/forgot-password");
    expect(where(host).dataset.path).toBe("/authentication/forgot-password");
    await unmountAll();
    host = await mountApp("/tenant/login");
    expect(where(host).dataset.path).toBe("/tenant/login");
    expect(host.textContent).toContain("Tenant Portal");
  });

  it("/tenant-inquiry (an operator page whose path starts with /tenant) is still guarded", () => {
    expect(isPublicRoute("/tenant-inquiry")).toBe(false);
    expect(isPublicRoute("/tenant-portal")).toBe(true);
    expect(isPublicRoute("/tenant/dashboard")).toBe(true);
  });
});

describe("no sidebar on the sign-in family", () => {
  it.each([["/authentication/sign-in"], ["/authentication/forgot-password"]])(
    "%s has no Sidenav",
    async (path) => {
      const host = await mountApp(path);
      expect(host.querySelector(".MuiDrawer-root")).toBeNull();
    }
  );
});

describe("BUG-178: Sign Up is removed", () => {
  it("/authentication/sign-up goes to sign-in", async () => {
    const host = await mountApp("/authentication/sign-up");
    expect(where(host).dataset.path).toBe("/authentication/sign-in");
    expect(host.textContent).toContain("PalengkeProPH Login");
  });

  it("the sign-in page has no Sign Up link or button, and keeps Forgot password", async () => {
    const host = await mountApp("/authentication/sign-in");
    const labels = [...host.querySelectorAll("button, a")].map((e) => e.textContent.toLowerCase());
    expect(labels.some((t) => t.includes("sign up"))).toBe(false);
    expect(labels).toContain("forgot password?");
  });
});

describe("Logout (Sidenav)", () => {
  it("leaves no token of either kind, then Cash Position redirects to sign-in without an API call", async () => {
    localStorage.setItem("access_token", validToken());
    localStorage.setItem("refresh_token", validToken());
    sessionStorage.setItem("access_token", validToken());
    sessionStorage.setItem("refresh_token", validToken());
    let host = await mount(
      <AuthProvider>
        <Sidenav brand="" brandName="x" routes={routes} />
      </AuthProvider>,
      "/dashboard"
    );
    const logout = [...host.querySelectorAll("button")].find((b) =>
      b.textContent.includes("Logout")
    );
    await act(async () => logout.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    for (const key of ["access_token", "refresh_token"]) {
      expect([localStorage.getItem(key), sessionStorage.getItem(key)]).toEqual([null, null]);
    }
    expect(navigation.go).toHaveBeenCalledWith("/authentication/sign-in");
    await unmountAll();
    apiCalls.length = 0;
    host = await mountApp("/cash-position");
    expect(where(host).dataset.path).toBe("/authentication/sign-in");
    expect(apiCalls).toEqual([]);
  });
});

describe("source: nothing imports the removed page", () => {
  const fs = require("fs");
  const path = require("path");
  const walk = (dir) =>
    fs
      .readdirSync(dir, { withFileTypes: true })
      .flatMap((e) =>
        e.isDirectory()
          ? walk(path.join(dir, e.name))
          : e.name.endsWith(".js")
          ? [path.join(dir, e.name)]
          : []
      );

  it("layouts/authentication/sign-up is gone and no file imports it", () => {
    const src = path.join(__dirname);
    expect(fs.existsSync(path.join(src, "layouts/authentication/sign-up"))).toBe(false);
    const importers = walk(src).filter((f) => {
      const text = fs.readFileSync(f, "utf8");
      return /from\s+["'][^"']*authentication\/sign-up["']|require\(["'][^"']*authentication\/sign-up["']\)/.test(
        text
      );
    });
    expect(importers).toEqual([]);
  });

  it("the only remaining mention of the sign-up path is the redirect in routes.js", () => {
    const src = path.join(__dirname);
    const mentions = walk(src)
      .filter((f) => !f.endsWith(".test.js"))
      .filter((f) => fs.readFileSync(f, "utf8").includes("/authentication/sign-up"))
      .map((f) => path.relative(src, f));
    expect(mentions).toEqual(["routes.js"]);
  });
});
