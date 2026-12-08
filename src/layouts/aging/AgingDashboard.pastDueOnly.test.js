// BUG-168 (D168-1, D168-3, D168-4): the Aging Dashboard's "Past due only" switch asks the server for a report that
// leaves out invoices not yet past due, and every part of the page (cards, chart, summary, table) shows that response.
// ON: the first card is titled "1–30 Days Past Due" and the table lists every row the server returns.
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import { MemoryRouter } from "react-router-dom";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import AgingDashboard from "./index";

global.IS_REACT_ACT_ENVIRONMENT = true;

// CRA sets resetMocks, which would blank jest.fn() implementations: the mocks below are plain functions.
// eslint-disable-next-line react/prop-types
jest.mock("examples/LayoutContainers/DashboardLayout", () => ({ children }) => (
  <div>{children}</div>
));
jest.mock("examples/Navbars/DashboardNavbar", () => () => null);
/* eslint-disable react/prop-types */
jest.mock("layouts/aging/components/AgingBarChart", () => ({ byBucket }) => (
  <div data-testid="chart">{`chart-current=${byBucket.current}`}</div>
));
/* eslint-enable react/prop-types */
jest.mock("api/aging", () => ({
  getAgingReport: (...args) => {
    global.__agingCalls.push(args);
    return Promise.resolve(args[1] ? global.__agingOn : global.__agingOff);
  },
}));

const bucket = (current, d31, total, tenants, invoices) => ({
  current,
  d31_60: d31,
  d61_90: "0.00",
  d90_plus: "0.00",
  past_due_over_30: d31,
  total,
  tenant_count: tenants,
  invoice_count: invoices,
});

const OFF = {
  as_of: "2026-06-24",
  by_bucket: bucket("1650.00", "800.00", "2450.00", 2, 6),
  by_tenant: [
    {
      tenant_id: 1,
      full_name: "Overdue Tenant",
      stall: "A-1",
      current: "1600.00",
      d31_60: "800.00",
      d61_90: "0.00",
      d90_plus: "0.00",
      past_due_over_30: "800.00",
      total: "2400.00",
    },
    {
      tenant_id: 2,
      full_name: "Not Yet Due Tenant",
      stall: "B-2",
      current: "50.00",
      d31_60: "0.00",
      d61_90: "0.00",
      d90_plus: "0.00",
      past_due_over_30: "0.00",
      total: "50.00",
    },
  ],
};
// What the server returns with past_due_only: tenant 2 is gone; tenant 3 owes only 1–30 days past due (past_due_over_30 = 0).
const ON = {
  as_of: "2026-06-24",
  by_bucket: bucket("777.00", "800.00", "1577.00", 2, 3),
  by_tenant: [
    {
      tenant_id: 1,
      full_name: "Overdue Tenant",
      stall: "A-1",
      current: "200.00",
      d31_60: "800.00",
      d61_90: "0.00",
      d90_plus: "0.00",
      past_due_over_30: "800.00",
      total: "1000.00",
    },
    {
      tenant_id: 3,
      full_name: "Just Late Tenant",
      stall: "C-3",
      current: "577.00",
      d31_60: "0.00",
      d61_90: "0.00",
      d90_plus: "0.00",
      past_due_over_30: "0.00",
      total: "577.00",
    },
  ],
};

const tokenFor = (role) => `h.${btoa(JSON.stringify({ role }))}.s`;
const roots = [];

async function renderPage() {
  localStorage.setItem("access_token", tokenFor("executive"));
  global.__agingCalls = [];
  global.__agingOff = OFF;
  global.__agingOn = ON;
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <MaterialUIControllerProvider>
          <ThemeProvider theme={theme}>
            <AgingDashboard />
          </ThemeProvider>
        </MaterialUIControllerProvider>
      </MemoryRouter>
    );
  });
  return host;
}

async function toggle(host) {
  const box = host.querySelector('input[type="checkbox"]');
  await act(async () => {
    box.click();
  });
}

const cardTitles = (host) => [...host.querySelectorAll(".MuiCard-root")].map((c) => c.textContent);

afterEach(() => {
  act(() => roots.splice(0).forEach((r) => r.unmount()));
  localStorage.clear();
  document.body.innerHTML = "";
});

describe("Aging Dashboard: Past due only (BUG-168)", () => {
  it("OFF: asks for the normal report and shows 'Current' (=)", async () => {
    const host = await renderPage();
    expect(global.__agingCalls).toHaveLength(1);
    expect(global.__agingCalls[0][1]).toBeFalsy();
    expect(cardTitles(host).some((t) => t.includes("Current") && t.includes("1,650.00"))).toBe(
      true
    );
    expect(host.textContent).not.toContain("1–30 Days Past Due");
    expect(host.textContent).toContain("Not Yet Due Tenant");
  });

  it("ON: asks the server for past_due_only, and the cards, chart, summary and table all use that response (R)", async () => {
    const host = await renderPage();
    await toggle(host);
    expect(global.__agingCalls).toHaveLength(2);
    expect(global.__agingCalls[1][1]).toBe(true);

    const text = host.textContent;
    expect(host.querySelector('[data-testid="chart"]').textContent).toBe("chart-current=777.00");
    expect(text).toContain("₱777.00"); // the first card
    expect(text).toContain("₱1,577.00"); // the summary's total outstanding
    expect(text).toMatch(/Open invoices:\s*3/);
    expect(text).toMatch(/Tenants with balances:\s*2/);
    expect(text).not.toContain("₱1,650.00");
    expect(text).not.toContain("Not Yet Due Tenant");
  });

  it("ON: the first card is titled '1–30 Days Past Due'; OFF shows 'Current' again (R / =)", async () => {
    const host = await renderPage();
    await toggle(host);
    expect(
      cardTitles(host).some((t) => t.includes("1–30 Days Past Due") && t.includes("777.00"))
    ).toBe(true);
    expect(cardTitles(host).some((t) => t.startsWith("Current"))).toBe(false);
    await toggle(host);
    expect(global.__agingCalls).toHaveLength(3);
    expect(global.__agingCalls[2][1]).toBeFalsy();
    expect(cardTitles(host).some((t) => t.includes("Current") && t.includes("1,650.00"))).toBe(
      true
    );
    expect(host.textContent).not.toContain("1–30 Days Past Due");
  });

  it("ON: the table shows every row the server returns, including a tenant with nothing past 30 days (R)", async () => {
    const host = await renderPage();
    await toggle(host);
    const rows = [...host.querySelectorAll("tbody tr")].map((r) => r.textContent);
    expect(rows).toHaveLength(2);
    expect(rows.some((r) => r.includes("Overdue Tenant"))).toBe(true);
    expect(rows.some((r) => r.includes("Just Late Tenant"))).toBe(true);
  });

  it("ON with no rows says 'No past-due balances.'; OFF with no rows keeps 'No outstanding balances.' (R / =)", async () => {
    const host = await renderPage();
    global.__agingOn = { ...ON, by_tenant: [], by_bucket: bucket("0.00", "0.00", "0.00", 0, 0) };
    global.__agingOff = { ...OFF, by_tenant: [], by_bucket: bucket("0.00", "0.00", "0.00", 0, 0) };
    await toggle(host);
    expect(host.textContent).toContain("No past-due balances.");
    await toggle(host);
    expect(host.textContent).toContain("No outstanding balances.");
    expect(host.textContent).not.toContain("No past-due balances.");
  });
});
