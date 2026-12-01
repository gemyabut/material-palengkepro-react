// BUG-160 (Heart MDU-041): the Dashboard card that counts tenants with an ACTIVE
// lease (kpis.occupancy.total_tenants) is labelled "Tenants with active lease".
// It renders in two role branches (admin / market manager / finance head, and executive).
// The Tenants page's own "Total tenants" card (every tenant record) is a different count
// and keeps its label.
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import { MemoryRouter } from "react-router-dom";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import Dashboard from "./index";
import TenantSummaryBand from "layouts/tenants/components/TenantSummaryBand";

global.IS_REACT_ACT_ENVIRONMENT = true;

// CRA sets resetMocks, which would blank jest.fn() implementations: the API mocks are plain functions.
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

const OLD_LABEL = "Total Tenants";
const NEW_LABEL = "Tenants with active lease";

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

async function renderDashboard(role) {
  localStorage.setItem("access_token", tokenFor(role));
  global.fetch = jest.fn(() =>
    Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(STATS) })
  );
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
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
  return { host, root };
}

afterEach(() => {
  localStorage.clear();
  document.body.innerHTML = "";
});

describe("Dashboard tenant card label (BUG-160)", () => {
  it.each(["market_administrator", "finance_head", "executive"])(
    "%s: every card showing total_tenants is labelled as renamed",
    async (role) => {
      const { host } = await renderDashboard(role);
      // 4321 appears nowhere else in the mock, so an element whose text is exactly
      // "4321" is this card's count. closest(".MuiCard-root") is the Card that
      // ComplexStatisticsCard renders as its own root (not a wider wrapper).
      const cards = new Set(
        [...host.querySelectorAll("*")]
          .filter((el) => el.textContent === "4321")
          .map((el) => el.closest(".MuiCard-root"))
          .filter(Boolean)
      );
      expect(cards.size).toBeGreaterThanOrEqual(1);
      cards.forEach((card) => {
        expect(card.textContent).toContain(NEW_LABEL);
        expect(card.textContent).not.toContain(OLD_LABEL);
      });
    }
  );

  it("the Tenants page keeps its own 'Total tenants' label", async () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => {
      root.render(
        <MaterialUIControllerProvider>
          <ThemeProvider theme={theme}>
            <TenantSummaryBand />
          </ThemeProvider>
        </MaterialUIControllerProvider>
      );
    });
    expect(host.textContent).toContain("Total tenants");
    expect(host.textContent).not.toContain(NEW_LABEL);
  });
});
