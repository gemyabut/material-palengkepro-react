// W-38 (BUG-217, D217): the cashier's dashboard shows today's collections and what End of Day still has to do (N).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import { MemoryRouter, useLocation } from "react-router-dom";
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
jest.mock("layouts/profile/hooks/useProfile", () => () => ({ userProfile: null }));
jest.mock("api/cashPosition", () => ({ getCashPosition: () => Promise.resolve(null) }));
jest.mock("api/markets", () => ({ getMarket: () => Promise.resolve({ code: "ECM" }) }));

const STATS = {
  kpis: {
    occupancy: { total_tenants: 4, total_stalls: 30, active_leases: 25, occupancy_pct: "83.33" },
    arrears: { total_outstanding: 0 },
    collections: { total_payments: "9000.00", by_tender: {} },
    collections_by_collector: [],
    today: {
      date: "2026-12-12",
      collections: {
        total_payments: "875.00",
        by_tender: { cash: "500", e_wallet: "50", bank: "25", check: "300" },
      },
      end_of_day: { still_open: 5, to_verify: 3, with_ar: 2, no_count: 1 },
      year: { total_payments: "123456.50", period: { start: "2026-01-01", end: "2026-12-12" } },
    },
  },
  occupancy_by_section: [],
};

const tokenFor = (role) => `h.${btoa(JSON.stringify({ role }))}.s`;

function Where() {
  return <div data-testid="where">{useLocation().pathname}</div>;
}

async function show(role, stats = STATS) {
  localStorage.setItem("access_token", tokenFor(role));
  global.fetch = jest.fn(() =>
    Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(stats) })
  );
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <MaterialUIControllerProvider>
          <ThemeProvider theme={theme}>
            <Dashboard />
            <Where />
          </ThemeProvider>
        </MaterialUIControllerProvider>
      </MemoryRouter>
    );
  });
  return host;
}
afterEach(() => {
  localStorage.clear();
  document.body.innerHTML = "";
});

describe("cashier dashboard", () => {
  it("shows Today's Collections with the tenders, the check and the date", async () => {
    const text = (await show("cashier")).textContent;
    expect(text).toContain("Today's Collections");
    expect(text).toContain("₱875.00");
    expect(text).toContain("Cash ₱500.00 · E-wallet ₱50.00 · Bank ₱25.00 · Check ₱300.00");
    expect(text).toContain("2026-12-12");
  });

  it("shows End of Day still to do with its three counts, and a click opens /eod-collection", async () => {
    const host = await show("cashier");
    expect(host.textContent).toContain("End of Day still to do");
    expect(host.textContent).toContain("3 to verify · 2 with A/R · 1 without a count");
    const card = [...host.querySelectorAll("div")].find(
      (d) => d.style.cursor === "pointer" || getComputedStyle(d).cursor === "pointer"
    );
    await act(async () => card.click());
    expect(document.querySelector('[data-testid="where"]').textContent).toBe("/eod-collection");
  });

  it("keeps the two old cards", async () => {
    const text = (await show("cashier")).textContent;
    expect(text).toContain("Collections (MTD)");
    expect(text).toContain("Occupied Stalls");
  });

  it("W-57 (D217-3): shows Collections this year with its dates", async () => {
    // R
    const text = (await show("cashier")).textContent;
    expect(text).toContain("Collections this year");
    expect(text).toContain("₱123,456.50");
    expect(text).toContain("2026-01-01 to 2026-12-12");
  });

  it("an administrator sees neither new card", async () => {
    const text = (await show("market_administrator")).textContent;
    expect(text).not.toContain("Today's Collections");
    expect(text).not.toContain("End of Day still to do");
  });
});
