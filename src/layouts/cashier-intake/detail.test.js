// W-39 (BUG-218): a posted or locked count opens read only, with real applications and the intake number (N).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import CashierIntakeDetailPage from "./detail";

global.IS_REACT_ACT_ENVIRONMENT = true;

jest.mock("jwt-decode", () => ({ jwtDecode: () => ({ role: global.__role }) }));
// eslint-disable-next-line react/prop-types
jest.mock("examples/LayoutContainers/DashboardLayout", () => ({ children }) => (
  <div>{children}</div>
));
jest.mock("examples/Navbars/DashboardNavbar", () => () => null);
jest.mock("examples/Footer", () => () => null);
jest.mock("api/axios", () => ({}));
jest.mock("api/cashierIntakes", () => ({ getEodCount: () => Promise.resolve(global.__intake) }));

const pay = (id, status) => ({
  id,
  tenant_name: "Ana",
  tenant_code: "TEN-0001",
  lease_code: "LSE-0001",
  stall_number: "A-1",
  payment_type: "COLLECTION",
  amount: "500.00",
  receipt_type: "OR",
  receipt_number: String(id),
  status,
  applied_to: [{ invoice_number: "INV-1", charge_type: "RENT", amount_applied: "500.00" }],
  invoice_preview: [],
});
const intake = (status, verified, payments) => ({
  id: 7,
  intake_code: "CIN-W39-00007",
  status,
  cashier_verified: verified,
  ar_reviewed: false,
  collector_name: "Col",
  date: "2026-07-15",
  expected_amount: "500",
  total_cash: "500",
  total_check: "0",
  total_e_wallet: "0",
  total_bank: "0",
  variance: "0",
  variance_reason: "",
  payments,
});

async function show(role, it) {
  global.__role = role;
  global.__intake = it;
  localStorage.setItem("access_token", "x");
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      <MaterialUIControllerProvider>
        <ThemeProvider theme={theme}>
          <MemoryRouter initialEntries={["/cashier-intake/7"]}>
            <Routes>
              <Route path="/cashier-intake/:id" element={<CashierIntakeDetailPage />} />
              <Route path="/dashboard" element={<div>DASHBOARD</div>} />
            </Routes>
          </MemoryRouter>
        </ThemeProvider>
      </MaterialUIControllerProvider>
    );
  });
  return { host, root };
}
const BUTTONS = ["Verify Cash Count", "Approve All + Advance Intake", "Flag", "Correct"];
const present = (host) =>
  BUTTONS.filter((t) =>
    [...host.querySelectorAll("button")].some((b) => b.textContent.trim() === t)
  );
afterEach(() => {
  document.body.innerHTML = "";
  localStorage.clear();
});

describe.each(["POSTED", "LOCKED"])("a %s count", (status) => {
  it.each(["cashier", "accounts_receivable", "executive"])("is read only for %s", async (role) => {
    // not verified, and holding a flagged payment: still no action button
    const { host, root } = await show(
      role,
      intake(status, false, [pay(1, "POSTED"), pay(2, "FLAGGED")])
    );
    expect(host.textContent).toContain("TEN-0001");
    expect(host.textContent).toContain("LSE-0001");
    expect(host.textContent).toContain("INV-1 (RENT) ₱500.00");
    expect(present(host)).toEqual([]);
    await act(async () => root.unmount());
  });
});

it("shows the intake number in the heading", async () => {
  const { host } = await show("accounts_receivable", intake("POSTED", true, [pay(1, "POSTED")]));
  expect(host.textContent).toContain("Cashier Intake CIN-W39-00007");
});

it("an OPEN count keeps its buttons", async () => {
  let r = await show("cashier", intake("OPEN", false, [pay(1, "UNDER_REVIEW")]));
  expect(present(r.host)).toContain("Verify Cash Count");
  await act(async () => r.root.unmount());
  document.body.innerHTML = "";
  r = await show("accounts_receivable", intake("OPEN", true, [pay(1, "UNDER_REVIEW")]));
  expect(present(r.host)).toEqual(expect.arrayContaining(["Approve All + Advance Intake", "Flag"]));
});

it("a role that cannot see counts goes to the dashboard", async () => {
  const { host } = await show("tenant", intake("POSTED", true, [pay(1, "POSTED")]));
  expect(host.textContent).toContain("DASHBOARD");
});
