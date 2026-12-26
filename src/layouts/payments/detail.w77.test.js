// W-77: the receipt box on the payment page. Only the new source is tested here (no label).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import PaymentDetailPage from "layouts/payments/detail";
import { getPayment } from "api/payments";

global.IS_REACT_ACT_ENVIRONMENT = true;

let mockRole = "accounts_receivable";
jest.mock("jwt-decode", () => ({ jwtDecode: () => ({ role: mockRole }) }));
jest.mock("api/payments", () => ({ getPayment: jest.fn() }));
jest.mock("api/cashierIntakeReview", () => ({
  unflagPayment: jest.fn(),
  correctPayment: jest.fn(),
}));
jest.mock("examples/LayoutContainers/DashboardLayout", () => ({
  __esModule: true,
  default: ({ children }) => require("react").createElement("div", null, children),
}));
jest.mock("examples/Navbars/DashboardNavbar", () => ({ __esModule: true, default: () => null }));
jest.mock("examples/Footer", () => ({ __esModule: true, default: () => null }));

const entry = {
  entered_by: "ar_ana",
  entered_at: "2026-02-11T03:04:05Z",
  entered_how: "with the whole receipt",
  earlier_payment_codes: "",
  upload_id: 41,
  upload_filename: "receipts.xlsx",
};
const row = (id, extra = {}) => ({
  id,
  code: `PAY-000${id}`,
  lease_code: `LSE-000${id}`,
  stall_number: `S-${id}`,
  month: "2026-02",
  method: "CASH",
  amount: "3500.00",
  status: "POSTED",
  counted: true,
  ...extra,
});
const check = (extra = {}) => ({
  receipt_type: "OR",
  receipt_number: "9102",
  entered_total: "4700.00",
  sum_of_payments: "4700.00",
  difference: "0.00",
  by_method: [
    { method: "BANK", label: "Bank Deposit", sum: "1200.00" },
    { method: "CASH", label: "Cash", sum: "3500.00" },
  ],
  payments: [row(1), row(2, { method: "BANK", amount: "1200.00" })],
  entry,
  ...extra,
});
const payment = (extra = {}) => ({
  id: 1,
  payment_code: "PAY-0001",
  status: "POSTED",
  amount: "3500.00",
  payment_type: "COLLECTION",
  receipt_type: "OR",
  receipt_number: "9102",
  tenant_name: "Ana",
  stall_number: "S-1",
  receipt_check: check(),
  ...extra,
});

const roots = [];
async function renderPage() {
  localStorage.setItem("access_token", "x");
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  await act(async () => {
    root.render(
      <MaterialUIControllerProvider>
        <ThemeProvider theme={theme}>
          <MemoryRouter initialEntries={["/payments/1"]}>
            <Routes>
              <Route path="/payments/:id" element={<PaymentDetailPage />} />
              <Route path="/dashboard" element={<div>dashboard</div>} />
            </Routes>
          </MemoryRouter>
        </ThemeProvider>
      </MaterialUIControllerProvider>
    );
  });
  return host;
}
afterEach(() => {
  act(() => roots.splice(0).forEach((r) => r.unmount()));
  document.body.innerHTML = "";
  localStorage.clear();
  jest.clearAllMocks();
  mockRole = "accounts_receivable";
});
const box = (host) => host.querySelector('[data-testid="receipt-box"]');
const FORBIDDEN = /verified|complete|correct/i;

describe("the receipt box with a stored total", () => {
  it("shows the figures when they are equal", async () => {
    getPayment.mockResolvedValue(payment());
    const host = await renderPage();
    const text = box(host).textContent;
    expect(text).toContain("Receipt OR 9102");
    expect(text).toContain("Total entered by a person");
    expect(text).toContain("₱4,700.00");
    expect(text).toContain("Sum of the payments");
    expect(text).toContain("Difference");
    expect(host.querySelector('[data-testid="receipt-difference"]').textContent).toBe("₱0.00");
    expect(text).toContain("Bank Deposit");
    expect(text).toContain("₱1,200.00");
    expect(text).toContain("Cash");
    expect(text).toContain("₱3,500.00");
    expect(text).toContain(
      "Typed by a person from the paper receipt. PalengkePro didn't check it against the paper."
    );
    expect(text).toContain("Entered by ar_ana");
    expect(text).toContain("upload 41 (receipts.xlsx), with the whole receipt");
    expect(text).not.toContain("voided payment");
    expect(text).not.toMatch(FORBIDDEN);
    const links = [...box(host).querySelectorAll("a")].map((a) => [
      a.textContent,
      a.getAttribute("href"),
    ]);
    expect(links).toEqual([
      ["PAY-0001", "/payments/1"],
      ["PAY-0002", "/payments/2"],
    ]);
  });

  it("shows a difference that isn't 0.00 in red, and 0.00 not in red", async () => {
    getPayment.mockResolvedValue(payment());
    const equalHost = await renderPage();
    const equalColor = getComputedStyle(
      equalHost.querySelector('[data-testid="receipt-difference"]')
    ).color;
    getPayment.mockResolvedValue(
      payment({ receipt_check: check({ entered_total: "5000.00", difference: "300.00" }) })
    );
    const host = await renderPage();
    const diff = host.querySelector('[data-testid="receipt-difference"]');
    expect(diff.textContent).toBe("₱300.00");
    expect(getComputedStyle(diff).color).not.toBe(equalColor);
  });

  it("marks a VOID payment and says Treasury must check it", async () => {
    getPayment.mockResolvedValue(
      payment({
        receipt_check: check({
          sum_of_payments: "3500.00",
          difference: "1200.00",
          by_method: [{ method: "CASH", label: "Cash", sum: "3500.00" }],
          payments: [
            row(1),
            row(2, { status: "VOID", counted: false, method: "BANK", amount: "1200.00" }),
          ],
        }),
      })
    );
    const host = await renderPage();
    const text = box(host).textContent;
    expect(text).toContain("Voided, not counted");
    expect(text).toContain("This receipt has a voided payment. Treasury must check it.");
    expect(text).not.toMatch(FORBIDDEN);
  });

  it("names the earlier parts when a part was completed later", async () => {
    getPayment.mockResolvedValue(
      payment({
        receipt_check: check({
          entry: {
            ...entry,
            entered_how: "when an earlier part was completed",
            earlier_payment_codes: "PAY-0001",
          },
        }),
      })
    );
    const host = await renderPage();
    expect(box(host).textContent).toContain("when an earlier part was completed");
    expect(box(host).textContent).toContain("PAY-0001");
  });
});

describe("the receipt box without a stored total", () => {
  it("says so, and shows no total and no difference", async () => {
    getPayment.mockResolvedValue(
      payment({
        receipt_check: check({ entered_total: null, difference: null, entry: null }),
      })
    );
    const host = await renderPage();
    const text = box(host).textContent;
    expect(text).toContain("No receipt total is stored.");
    expect(text).not.toContain("Total entered by a person");
    expect(text).not.toContain("Difference");
    expect(text).not.toContain("Typed by a person");
    expect(text).not.toContain("Entered by");
    expect(text).not.toMatch(FORBIDDEN);
  });

  it("has no box when receipt_check is null", async () => {
    getPayment.mockResolvedValue(payment({ receipt_check: null }));
    const host = await renderPage();
    expect(box(host)).toBeNull();
    expect(host.textContent).not.toContain("weren't sent");
    expect(host.textContent).toContain("PAY-0001");
  });
});

describe("missing is not zero", () => {
  it("says the figures weren't sent when the key is missing", async () => {
    const p = payment();
    delete p.receipt_check;
    getPayment.mockResolvedValue(p);
    const host = await renderPage();
    expect(host.textContent).toContain("The receipt figures weren't sent by the server.");
    expect(box(host)).toBeNull();
    expect(host.textContent).not.toContain("₱0.00");
  });

  it("shows a dash for an amount that is missing, not ₱0.00", async () => {
    const c = check();
    delete c.sum_of_payments;
    c.difference = null;
    c.payments = [row(1, { amount: null }), row(2, { amount: undefined })];
    getPayment.mockResolvedValue(payment({ receipt_check: c }));
    const host = await renderPage();
    const text = box(host).textContent;
    expect(text).toContain("—");
    expect(text).not.toContain("₱0.00");
    expect(host.querySelector('[data-testid="receipt-difference"]').textContent).toBe("—");
  });

  it("shows the error text and no figures when loading fails, also not old ones", async () => {
    getPayment.mockRejectedValue(new Error("boom"));
    const host = await renderPage();
    expect(host.textContent).toContain("Could not load this payment.");
    expect(box(host)).toBeNull();
    expect(host.textContent).not.toContain("₱");
    expect(host.textContent).not.toContain("4,700.00");
  });
});

describe("the Finance Manager", () => {
  it("opens the page and sees no button that changes anything", async () => {
    mockRole = "finance_head";
    getPayment.mockResolvedValue(payment({ status: "FLAGGED", ar_flag_reason: "WRONG_AMOUNT" }));
    const host = await renderPage();
    expect(host.textContent).toContain("PAY-0001");
    expect(box(host)).not.toBeNull();
    expect(host.textContent).not.toContain("dashboard");
    expect([...host.querySelectorAll("button")]).toEqual([]);
    expect(host.textContent).not.toContain("Is this payment right?");
    expect(host.textContent).not.toContain("Correct Payment");
  });
});
