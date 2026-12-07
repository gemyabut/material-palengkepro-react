// BUG-132 (D132): Market Users gets a Market filter when the rows hold more than one market, and
// Export Roster follows it (disabled on "All markets"; ids only when the Role filter or search is set).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import MarketUsersPage from "./index";

global.IS_REACT_ACT_ENVIRONMENT = true;

// CRA sets resetMocks: the mocks are plain functions that read these variables.
let mockRows;
let mockExport;
jest.mock("jwt-decode", () => ({ jwtDecode: () => ({ role: "executive" }) }));
// eslint-disable-next-line react/prop-types
jest.mock("examples/LayoutContainers/DashboardLayout", () => ({ children }) => (
  <div>{children}</div>
));
jest.mock("examples/Navbars/DashboardNavbar", () => () => null);
jest.mock("context/AuthContext", () => ({
  useAuthProfile: () => ({ userProfile: { primary_market: 1 } }),
}));
jest.mock("api/markets", () => ({
  getMarket: (id) => Promise.resolve({ id, code: String(id) === "1" ? "ECM" : "GEN" }),
}));
jest.mock("api/csvImport", () => ({ downloadStaffRosterExport: (...a) => mockExport(...a) }));
jest.mock("api/marketUsers", () => ({
  listMarketUsers: () => Promise.resolve(mockRows),
  getMarketUser: jest.fn(),
  updateMarketUser: jest.fn(),
  resetMarketUserPassword: jest.fn(),
  deactivateMarketUser: jest.fn(),
  reactivateMarketUser: jest.fn(),
  checkMarketUserDeactivation: jest.fn(),
  lockMarketUser: jest.fn(),
  unlockMarketUser: jest.fn(),
  getMarketUserHistory: jest.fn(),
}));

const user = (id, role, market, name) => ({
  id,
  username: `u${id}`,
  first_name: name,
  last_name: "Test",
  role,
  primary_market: market,
  market_display: market === 1 ? "El Camino" : market === 2 ? "GENTRI" : "",
  is_active: true,
});
const TWO_MARKETS = [
  user(1, "cashier", 1, "Ana"),
  user(2, "admin_staff", 1, "Ben"),
  user(3, "cashier", 2, "Cara"),
  user(4, "admin_staff", 2, "Dino"),
];
const ONE_MARKET = [user(1, "cashier", 1, "Ana"), user(2, "admin_staff", 1, "Ben")];

let roots = [];
async function render(rows) {
  mockRows = rows;
  mockExport = jest.fn(() => Promise.resolve());
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  await act(async () => {
    root.render(
      <MaterialUIControllerProvider>
        <ThemeProvider theme={theme}>
          <MarketUsersPage />
        </ThemeProvider>
      </MaterialUIControllerProvider>
    );
  });
  return host;
}

beforeEach(() => localStorage.setItem("access_token", "x"));
afterEach(async () => {
  await act(async () => roots.splice(0).forEach((r) => r.unmount()));
  document.body.innerHTML = "";
  localStorage.clear();
});

const exportButton = (host) =>
  [...host.querySelectorAll("button")].find((b) => /Export Roster|Exporting/.test(b.textContent));
const selectBox = (host, label) =>
  [...host.querySelectorAll("label")]
    .find((l) => l.textContent === label)
    ?.closest(".MuiFormControl-root")
    .querySelector('[role="button"], [role="combobox"]');

async function pick(host, label, optionText) {
  await act(async () => {
    selectBox(host, label).dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  });
  const option = [...document.body.querySelectorAll('[role="option"]')].find(
    (o) => o.textContent === optionText
  );
  await act(async () => option.click());
}

async function typeSearch(host, text) {
  const input = host.querySelector('input[placeholder^="Search"]');
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
  await act(async () => {
    setter.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
const click = async (el) => act(async () => el.click());
const shownNames = (host) => [...host.querySelectorAll("tbody tr")].map((r) => r.textContent);

describe("two markets", () => {
  it("shows the Market filter and disables Export on All markets, with the helper text", async () => {
    const host = await render(TWO_MARKETS);
    expect(selectBox(host, "Market")).toBeTruthy();
    expect(exportButton(host).disabled).toBe(true);
    expect(host.textContent).toContain("Choose a market to export its roster.");
  });

  it("a market chosen, no Role or search: exports that market with no ids", async () => {
    const host = await render(TWO_MARKETS);
    await pick(host, "Market", "GENTRI");
    expect(host.textContent).not.toContain("Choose a market to export its roster.");
    expect(exportButton(host).disabled).toBe(false);
    await click(exportButton(host));
    expect(mockExport).toHaveBeenCalledTimes(1);
    expect(mockExport).toHaveBeenCalledWith("GEN", { ids: undefined });
  });

  it("a market chosen + the Role filter: that market's code and exactly the visible rows' ids", async () => {
    const host = await render(TWO_MARKETS);
    await pick(host, "Market", "GENTRI");
    await pick(host, "Role", "Cashier");
    expect(shownNames(host)).toHaveLength(1);
    await click(exportButton(host));
    expect(mockExport).toHaveBeenCalledWith("GEN", { ids: "3" });
  });

  it("a market chosen + search: that market's code and exactly the visible rows' ids", async () => {
    const host = await render(TWO_MARKETS);
    await pick(host, "Market", "El Camino");
    await typeSearch(host, "test");
    expect(shownNames(host)).toHaveLength(2);
    await click(exportButton(host));
    expect(mockExport).toHaveBeenCalledWith("ECM", { ids: "1,2" });
  });

  it("a market chosen + a search that matches nothing: ids is the empty string", async () => {
    const host = await render(TWO_MARKETS);
    await pick(host, "Market", "El Camino");
    await typeSearch(host, "zzzz");
    await click(exportButton(host));
    expect(mockExport).toHaveBeenCalledWith("ECM", { ids: "" });
  });
});

describe("one market", () => {
  it("shows no Market filter and Export works as today", async () => {
    const host = await render(ONE_MARKET);
    expect(selectBox(host, "Market")).toBeFalsy();
    expect(host.textContent).not.toContain("Choose a market to export its roster.");
    expect(exportButton(host).disabled).toBe(false);
    await click(exportButton(host));
    expect(mockExport).toHaveBeenCalledWith("ECM", { ids: undefined });
  });
});
