// W-46 (BUG-224): the batch page says who confirmed it (N: tests the new "Confirmed by" line).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import DepositBatchDetailPage from "./detail";

global.IS_REACT_ACT_ENVIRONMENT = true;

jest.mock("jwt-decode", () => ({ jwtDecode: () => ({ role: "accounts_receivable" }) }));
// eslint-disable-next-line react/prop-types
jest.mock("examples/LayoutContainers/DashboardLayout", () => ({ children }) => (
  <div>{children}</div>
));
jest.mock("examples/Navbars/DashboardNavbar", () => () => null);
jest.mock("api/axios", () => ({}));
jest.mock("api/remittanceBatches", () => ({
  getBatch: () => Promise.resolve(global.__batch),
  markDeposited: jest.fn(),
  confirmBatch: jest.fn(),
  downloadTurnoverPdf: jest.fn(),
}));

const batch = (over) => ({
  id: 5,
  batch_code: "DEP-W46-202607-00001",
  status: "CONFIRMED",
  destination_type: "BANK",
  date: "2026-07-15",
  deposit_date: "2026-07-15",
  reference: "R1",
  confirmed_at: "2026-07-16T02:00:00Z",
  bank_confirmation_ref: "BANKREF",
  net_to_deposit: "500.00",
  items: [],
  deductions: { items: [], approved_total: "0.00", pending_total: "0.00" },
  cash_movements: [],
  bank_docs: [],
  total_deductions_approved: "0.00",
  ...over,
});

async function show(b) {
  global.__batch = b;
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
afterEach(() => {
  document.body.innerHTML = "";
  localStorage.clear();
});

it("a confirmed batch shows who confirmed it, for a bank and an LGU batch", async () => {
  let host = await show(batch({ confirmed_by_name: "AR-0001 · Ana Reyes" }));
  expect(host.textContent).toContain("Confirmed by");
  expect(host.textContent).toContain("AR-0001 · Ana Reyes");
  document.body.innerHTML = "";
  host = await show(
    batch({
      destination_type: "LGU_TREASURY",
      lgu_or_number: "OR-1",
      confirmed_by_name: "AR-0001 · Ana Reyes",
    })
  );
  expect(host.textContent).toContain("Confirmed by");
  expect(host.textContent).toContain("AR-0001 · Ana Reyes");
});

it("a confirmed batch without a name shows a dash", async () => {
  const host = await show(batch({ confirmed_by_name: null }));
  expect(host.textContent).toMatch(/Confirmed by\s*—/);
});

it("a POSTED batch has no 'Confirmed by'", async () => {
  const host = await show(batch({ status: "POSTED", confirmed_at: null, confirmed_by_name: null }));
  expect(host.textContent).not.toContain("Confirmed by");
});
