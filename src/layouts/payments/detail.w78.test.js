// W-78: A/R's step "Checked, this payment is right" on the payment page, and the receipt as a link in both row files.
// Only the new source is tested here (N).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ThemeProvider } from "@mui/material/styles";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import PaymentDetailPage from "layouts/payments/detail";
import PaymentRow from "layouts/cashier-intake/components/PaymentRow";
import PostPaymentsRow from "layouts/eod-collection/components/PostPaymentsRow";
import { getPayment } from "api/payments";
import { unflagPayment, correctPayment } from "api/cashierIntakeReview";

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

const TEXT = "Is this payment right?";
const WARNING =
  "Use this only when it is right as it is. A wrong amount, lease or split must be corrected.";
const BUTTON = "Checked, this payment is right";

const payment = (status, extra = {}) => ({
  id: 5,
  payment_code: "PAY-0005",
  status,
  amount: "100.00",
  payment_type: "COLLECTION",
  receipt_type: "OR",
  receipt_number: "7",
  tenant_name: "Ana",
  stall_number: "A-1",
  ar_flag_reason: status === "FLAGGED" ? "WRONG_AMOUNT" : "",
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
          <MemoryRouter initialEntries={["/payments/5"]}>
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
function renderNode(node) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => {
    root.render(
      <MaterialUIControllerProvider>
        <ThemeProvider theme={theme}>
          <MemoryRouter>{node}</MemoryRouter>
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

const button = (host, label) =>
  [...host.querySelectorAll("button")].find((b) => b.textContent === label);
function inputOf(host, labelStart) {
  const label = [...host.querySelectorAll("label")].find((l) =>
    l.textContent.startsWith(labelStart)
  );
  return label ? host.querySelector(`[id="${label.htmlFor}"]`) : null;
}
function type(input, value) {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
const click = async (el) => {
  await act(async () => {
    el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
};

describe("the step on the payment page", () => {
  it.each(["FLAGGED", "UNDER_REVIEW"])("shows for A/R on %s", async (status) => {
    getPayment.mockResolvedValue(payment(status));
    const host = await renderPage();
    expect(host.textContent).toContain(TEXT);
    expect(host.textContent).toContain(WARNING);
    expect(inputOf(host, "Reason")).not.toBeNull();
    expect(button(host, BUTTON)).toBeTruthy();
  });

  it.each(["DRAFT", "APPROVED", "POSTED", "VOID"])("doesn't show on %s", async (status) => {
    getPayment.mockResolvedValue(payment(status));
    const host = await renderPage();
    expect(host.textContent).not.toContain(TEXT);
    expect(button(host, BUTTON)).toBeUndefined();
  });

  it.each(["cashier", "collector", "executive", "market_administrator", "accounting_staff"])(
    "doesn't show for %s",
    async (role) => {
      mockRole = role;
      getPayment.mockResolvedValue(payment("FLAGGED"));
      const host = await renderPage();
      expect(host.textContent).toContain("PAY-0005");
      expect(host.textContent).not.toContain(TEXT);
      expect(button(host, BUTTON)).toBeUndefined();
    }
  );

  it("needs a reason when FLAGGED, and sends it", async () => {
    getPayment.mockResolvedValue(payment("FLAGGED"));
    unflagPayment.mockResolvedValue({});
    const host = await renderPage();
    expect(button(host, BUTTON).disabled).toBe(true);
    type(inputOf(host, "Reason"), "   ");
    expect(button(host, BUTTON).disabled).toBe(true);
    type(inputOf(host, "Reason"), "Checked against the paper.");
    expect(button(host, BUTTON).disabled).toBe(false);
    await click(button(host, BUTTON));
    expect(unflagPayment).toHaveBeenCalledWith("5", "Checked against the paper.");
  });

  it("takes no reason when UNDER_REVIEW", async () => {
    getPayment.mockResolvedValue(payment("UNDER_REVIEW"));
    unflagPayment.mockResolvedValue({});
    const host = await renderPage();
    expect(button(host, BUTTON).disabled).toBe(false);
    await click(button(host, BUTTON));
    expect(unflagPayment).toHaveBeenCalledWith("5", "");
  });

  it("shows the server's text when the step is refused", async () => {
    getPayment.mockResolvedValue(payment("UNDER_REVIEW"));
    unflagPayment.mockRejectedValue({
      response: { data: { detail: "Cannot unflag a payment in POSTED status." } },
    });
    const host = await renderPage();
    await click(button(host, BUTTON));
    expect(host.textContent).toContain("Cannot unflag a payment in POSTED status.");
    expect(host.textContent).not.toContain("Saved. The payment is APPROVED.");
  });

  it("loads the payment again after the step", async () => {
    getPayment
      .mockResolvedValueOnce(payment("UNDER_REVIEW"))
      .mockResolvedValueOnce(payment("APPROVED"));
    unflagPayment.mockResolvedValue({});
    const host = await renderPage();
    expect(getPayment).toHaveBeenCalledTimes(1);
    await click(button(host, BUTTON));
    expect(getPayment).toHaveBeenCalledTimes(2);
    expect(host.textContent).not.toContain(TEXT);
  });

  it("loads the payment again after Correct", async () => {
    getPayment.mockResolvedValueOnce(payment("FLAGGED")).mockResolvedValueOnce(payment("APPROVED"));
    correctPayment.mockResolvedValue({});
    const host = await renderPage();
    type(inputOf(host, "New Amount"), "150.00");
    await click(button(host, "Correct"));
    expect(correctPayment).toHaveBeenCalledWith("5", { amount: "150.00" });
    expect(getPayment).toHaveBeenCalledTimes(2);
  });
});

describe("the receipt is a link", () => {
  const base = {
    id: 5,
    payment_code: "PAY-0005",
    status: "APPROVED",
    receipt_type: "OR",
    payment_type: "COLLECTION",
    amount: "100.00",
  };
  const files = {
    "Cashier Intake row": (p, role) => (
      <Table>
        <TableBody>
          <PaymentRow payment={p} role={role} onFlag={() => {}} />
        </TableBody>
      </Table>
    ),
    "Post Payments row": (p, role) => (
      <Table>
        <TableBody>
          <PostPaymentsRow payment={p} role={role} onFlag={() => {}} />
        </TableBody>
      </Table>
    ),
  };

  describe.each(Object.keys(files))("%s", (name) => {
    it("links the receipt for a role that can see payments", () => {
      const host = renderNode(files[name]({ ...base, receipt_number: "7" }, "accounts_receivable"));
      const a = host.querySelector('a[href="/payments/5"]');
      expect(a).not.toBeNull();
      expect(a.textContent).toBe("OR-7");
    });

    it("links the code when there is no number", () => {
      const host = renderNode(files[name]({ ...base, receipt_number: "" }, "accounts_receivable"));
      const a = host.querySelector('a[href="/payments/5"]');
      expect(a.textContent).toBe("PAY-0005");
    });

    it("has no link for a role without the page", () => {
      const host = renderNode(files[name]({ ...base, receipt_number: "7" }, "tenant"));
      expect(host.querySelector('a[href="/payments/5"]')).toBeNull();
      expect(host.textContent).toContain("OR-7");
    });
  });
});
