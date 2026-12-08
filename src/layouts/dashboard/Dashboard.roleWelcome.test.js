// BUG-181 (D181-1): a role with no Dashboard branch of its own sees "Welcome, <name>" with links to the screens its sidebar
// already shows, never "Unknown Role" (not even when the dashboard API refuses the role). Roles with their own branch are unchanged.
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import { MemoryRouter } from "react-router-dom";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import Dashboard from "./index";

global.IS_REACT_ACT_ENVIRONMENT = true;

// CRA sets resetMocks: the mocks are plain functions.
// eslint-disable-next-line react/prop-types
jest.mock("examples/LayoutContainers/DashboardLayout", () => ({ children }) => (
  <div>{children}</div>
));
jest.mock("examples/Navbars/DashboardNavbar", () => () => null);
jest.mock("layouts/profile/hooks/useProfile", () => () => ({
  userProfile: { first_name: "Ana", last_name: "Cruz" },
}));
jest.mock("api/cashPosition", () => ({ getCashPosition: () => Promise.resolve(null) }));
jest.mock("api/markets", () => ({ getMarket: () => Promise.resolve({ code: "ECM" }) }));
jest.mock("layouts/tenants/api/tenantSummary", () => ({
  getTenantSummary: () => Promise.resolve({ total: 24, by_status: [], by_verification: [] }),
}));
jest.mock("routes", () => ({
  __esModule: true,
  default: [
    {
      type: "collapse",
      name: "Dashboard",
      route: "/dashboard",
      sidenavGroup: null,
      allowedRoles: ["accounts_receivable", "leasing_officer", "executive"],
    },
    {
      type: "collapse",
      name: "Tenant Inquiry",
      route: "/tenant-inquiry",
      sidenavGroup: "CRM",
      allowedRoles: ["accounts_receivable", "leasing_officer"],
    },
    {
      type: "collapse",
      name: "Payments",
      route: "/payments",
      sidenavGroup: "Accounts Receivable",
      allowedRoles: ["accounts_receivable"],
    },
    {
      type: "collapse",
      name: "Deposit Batches",
      route: "/deposit-batches",
      sidenavGroup: "Treasury",
      allowedRoles: ["accounting_staff"],
    },
    {
      type: "collapse",
      name: "Octal Console",
      route: "/octal-console",
      sidenavGroup: "Admin",
      allowedRoles: ["system_administrator"],
    },
    {
      type: "route",
      name: "A detail page",
      route: "/detail",
      allowedRoles: ["accounts_receivable"],
    },
  ],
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

const tokenFor = (role) => `h.${btoa(JSON.stringify({ role }))}.s`;
const roots = [];

async function renderDashboard(role, status = 200) {
  localStorage.setItem("access_token", tokenFor(role));
  global.fetch = jest.fn(() =>
    Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(STATS) })
  );
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <MaterialUIControllerProvider>
          <ThemeProvider theme={theme}>
            <Dashboard />
          </ThemeProvider>
        </MaterialUIControllerProvider>
      </MemoryRouter>
    );
  });
  return host;
}

afterEach(() => {
  act(() => roots.splice(0).forEach((r) => r.unmount()));
  localStorage.clear();
  document.body.innerHTML = "";
});

const buttons = (host) => [...host.querySelectorAll("button")].map((b) => b.textContent);

describe("Dashboard: a role with no branch of its own (BUG-181)", () => {
  it("accounts_receivable gets 'Welcome, Ana Cruz' and its sidebar screens, not 'Unknown Role' (R)", async () => {
    const host = await renderDashboard("accounts_receivable");
    expect(host.textContent).toContain("Welcome, Ana Cruz");
    expect(host.textContent).not.toContain("Unknown Role");
    const labels = buttons(host);
    expect(labels).toEqual(expect.arrayContaining(["Tenant Inquiry", "Payments"]));
    expect(labels).not.toContain("Dashboard"); // the page itself
    expect(labels).not.toContain("A detail page"); // not a sidebar entry
    expect(labels).not.toContain("Deposit Batches"); // another role's screen
  });

  it.each(["leasing_officer", "system_administrator", "accounting_staff"])(
    "%s also gets the welcome, even when the dashboard API refuses the role (R)",
    async (role) => {
      const host = await renderDashboard(role, role === "accounting_staff" ? 403 : 200);
      expect(host.textContent).toContain("Welcome, Ana Cruz");
      expect(host.textContent).not.toContain("Unknown Role");
      expect(host.textContent).not.toContain("do not have permission");
    }
  );

  it("a leasing officer gets a link to its screen (R)", async () => {
    const host = await renderDashboard("leasing_officer");
    const link = [...host.querySelectorAll("button")].find(
      (b) => b.textContent === "Tenant Inquiry"
    );
    expect(link).toBeTruthy();
  });

  it("executive keeps its own dashboard: no welcome card, no 'Unknown Role' (=)", async () => {
    const host = await renderDashboard("executive");
    expect(host.textContent).not.toContain("Welcome, Ana Cruz");
    expect(host.textContent).not.toContain("Unknown Role");
    expect(host.textContent).toContain("4321");
  });
});
