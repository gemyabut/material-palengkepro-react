// W-39 (BUG-218): the End of Day list opens a posted or locked count read only (N: tests the new View button).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Routes, Route, useLocation } from "react-router-dom";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import EodCashCountPage from "./index";

global.IS_REACT_ACT_ENVIRONMENT = true;

jest.mock("jwt-decode", () => ({ jwtDecode: () => ({ role: global.__role }) }));
// eslint-disable-next-line react/prop-types
jest.mock("examples/LayoutContainers/DashboardLayout", () => ({ children }) => (
  <div>{children}</div>
));
jest.mock("examples/Navbars/DashboardNavbar", () => () => null);
jest.mock("context/AuthContext", () => ({ useAuth: () => ({ userProfile: { is_staff: false } }) }));
jest.mock("api/cashierIntakes", () => ({ listEodCounts: () => Promise.resolve(global.__counts) }));

const row = (id, status, verified) => ({
  id,
  intake_code: `CIN-${id}`,
  collector_name: "Col",
  date: "2026-07-15",
  status,
  cashier_verified: verified,
  expected_amount: "100",
  actual_amount: "100",
  total_cash: "100",
  total_check: "0",
  total_e_wallet: "0",
  total_bank: "0",
  variance: "0",
  variance_reason: "",
});

function Where() {
  return <div data-testid="where">{useLocation().pathname}</div>;
}
async function show(role) {
  global.__role = role;
  global.__counts = [
    row(1, "POSTED", true),
    row(2, "LOCKED", true),
    row(3, "OPEN", false),
    row(4, "OPEN", true),
  ];
  localStorage.setItem("access_token", "x");
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      <MaterialUIControllerProvider>
        <ThemeProvider theme={theme}>
          <MemoryRouter initialEntries={["/eod-collection"]}>
            <Routes>
              <Route path="/eod-collection" element={<EodCashCountPage />} />
              <Route path="*" element={<Where />} />
            </Routes>
          </MemoryRouter>
        </ThemeProvider>
      </MaterialUIControllerProvider>
    );
  });
  return { host, root };
}
const buttons = (host, i) =>
  [...host.querySelectorAll("tbody tr")[i].querySelectorAll("button")].map((b) => b.textContent);

afterEach(() => {
  document.body.innerHTML = "";
  localStorage.clear();
});

it("POSTED and LOCKED rows get a View button that opens /cashier-intake/:id, for each role that sees the list", async () => {
  for (const role of ["cashier", "accounts_receivable", "executive"]) {
    const { host, root } = await show(role);
    expect(buttons(host, 0)).toEqual(["View"]);
    expect(buttons(host, 1)).toEqual(["View"]);
    await act(async () => host.querySelectorAll("tbody tr")[1].querySelector("button").click());
    expect(document.querySelector('[data-testid="where"]').textContent).toBe("/cashier-intake/2");
    await act(async () => root.unmount());
    document.body.innerHTML = "";
  }
});

it("open counts keep the buttons they had", async () => {
  let r = await show("cashier");
  expect(buttons(r.host, 2)).toEqual(["Accept Payments"]);
  expect(buttons(r.host, 3)).toEqual([]);
  await act(async () => r.root.unmount());
  document.body.innerHTML = "";
  r = await show("accounts_receivable");
  expect(buttons(r.host, 2)).toEqual([]);
  expect(buttons(r.host, 3)).toEqual(["Post Payments"]);
});
