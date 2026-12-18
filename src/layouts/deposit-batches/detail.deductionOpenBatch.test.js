// W-58 (BUG-252, D252): on the batch page, Add Deduction shows only while the batch is OPEN. Approve on a
// batch that isn't OPEN shows the server's refusal.
// R = fails on the old source by assertion, = passes on both.
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import DepositBatchDetailPage from "./detail";

global.IS_REACT_ACT_ENVIRONMENT = true;

jest.mock("jwt-decode", () => ({ jwtDecode: () => ({ role: "market_administrator" }) }));
// eslint-disable-next-line react/prop-types
jest.mock("examples/LayoutContainers/DashboardLayout", () => ({ children }) => (
  <div>{children}</div>
));
jest.mock("examples/Navbars/DashboardNavbar", () => () => null);
jest.mock("api/axios", () => ({}));
jest.mock("api/remittanceBatches", () => ({
  getBatch: () => {
    global.__loads += 1;
    return Promise.resolve(global.__batch);
  },
  markDeposited: jest.fn(),
  confirmBatch: jest.fn(),
  downloadTurnoverPdf: jest.fn(),
}));
jest.mock("api/deductions", () => ({
  approveDeduction: () =>
    Promise.reject({
      response: {
        status: 409,
        data: {
          detail:
            "Deposit batch #5 is POSTED. A deduction can be added or approved only while its batch is OPEN.",
        },
      },
    }),
  rejectDeduction: () => Promise.resolve({}),
  voidDeduction: () => Promise.resolve({}),
  deleteDeduction: () => Promise.resolve({}),
}));

const pending = {
  id: 9,
  source: "EXPENSE",
  status: "PENDING_APPROVAL",
  description: "Ice",
  recipient_name: "Ice Plant",
  amount: "150.00",
  created_by_username: "cashier1",
};
const batch = (status) => ({
  id: 5,
  batch_code: "DEP-W58-202607-00001",
  status,
  destination_type: "BANK",
  date: "2026-07-15",
  reference: "R1",
  net_to_deposit: "500.00",
  items: [],
  deductions: { items: [pending], approved_total: "0.00", pending_total: "150.00" },
  cash_movements: [],
  bank_docs: [],
  total_deductions_approved: "0.00",
});

async function show(status) {
  global.__batch = batch(status);
  global.__loads = 0;
  localStorage.setItem("access_token", "x");
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      <MaterialUIControllerProvider>
        <ThemeProvider theme={theme}>
          <MemoryRouter initialEntries={["/deposit-batches/5"]}>
            <Routes>
              <Route path="/deposit-batches/:id" element={<DepositBatchDetailPage />} />
            </Routes>
          </MemoryRouter>
        </ThemeProvider>
      </MaterialUIControllerProvider>
    );
  });
  return host;
}
const buttonTexts = (host) => [...host.querySelectorAll("button")].map((b) => b.textContent);
const labelled = (host, label) => host.querySelector(`[aria-label="${label}"]`);

afterEach(() => {
  document.body.innerHTML = "";
  localStorage.clear();
});

it("an OPEN batch shows Add Deduction", async () => {
  // =
  const host = await show("OPEN");
  expect(host.textContent).toContain("Ice Plant");
  expect(buttonTexts(host)).toContain("Add Deduction");
});

it.each(["POSTED", "CONFIRMED"])("a %s batch has no Add Deduction", async (status) => {
  // R
  const host = await show(status);
  expect(host.textContent).toContain("Ice Plant");
  expect(buttonTexts(host)).not.toContain("Add Deduction");
});

it("Approve refused with a 409: the server's message shows, the row stays Pending, no reload", async () => {
  // =
  const host = await show("POSTED");
  const approve = labelled(host, "Approve");
  expect(approve).not.toBeNull();
  expect(global.__loads).toBe(1);
  await act(async () => approve.click());
  expect(host.textContent).toContain("only while its batch is OPEN");
  const chips = [...host.querySelectorAll(".MuiChip-label")].map((c) => c.textContent);
  expect(chips).toContain("Pending");
  expect(chips).not.toContain("Approved");
  expect(global.__loads).toBe(1); // the list is not reloaded or changed on screen
});
