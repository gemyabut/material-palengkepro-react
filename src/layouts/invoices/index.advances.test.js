// W-86 (MDU-066): the card "Advance payments" and its button "Use advances" on the Invoices page, by role.
// Accounts Receivable doesn't see the card "Invoice Generation", so the button stands on its own card.
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import InvoicesPage from "./index";

global.IS_REACT_ACT_ENVIRONMENT = true;

let mockRole;
// eslint-disable-next-line react/prop-types
jest.mock("examples/LayoutContainers/DashboardLayout", () => ({ children }) => (
  <div>{children}</div>
));
jest.mock("examples/Navbars/DashboardNavbar", () => () => null);
jest.mock("layouts/profile/hooks/useProfile", () => () => ({
  userProfile: { role: mockRole, primary_market: 1, market: { id: 1, name: "Test Market" } },
  loading: false,
}));
jest.mock("layouts/invoices/hooks/useInvoices", () => ({
  useInvoices: () => ({ invoices: [], total: 0, loading: false, error: null, refresh: () => {} }),
}));
jest.mock("layouts/invoices/components/InvoiceTable", () => () => null);
jest.mock("layouts/invoices/components/InvoiceFilters", () => () => null);
jest.mock("api/markets", () => ({
  getMarket: () => Promise.resolve({ code: "TC", name: "Test Market" }),
}));
jest.mock("api/payments", () => ({
  advancesList: () => Promise.resolve({ rows: [] }),
  advancesConfirm: () => Promise.resolve({}),
  retryUnappliedPayments: () => Promise.resolve({}),
}));
jest.mock("api/invoices", () => ({ getInvoices: () => Promise.resolve([]) }));

const roots = [];
async function show(role) {
  mockRole = role;
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <MaterialUIControllerProvider>
          <ThemeProvider theme={theme}>
            <InvoicesPage />
          </ThemeProvider>
        </MaterialUIControllerProvider>
      </MemoryRouter>
    );
  });
  return host;
}
afterEach(() => {
  act(() => roots.splice(0).forEach((r) => r.unmount()));
  document.body.innerHTML = "";
});
const buttons = (host) => [...host.querySelectorAll("button")].map((b) => b.textContent);

describe("the Invoices page: Use advances", () => {
  it("i1 Accounts Receivable sees Use advances and not Generate Rent + Rights Invoices", async () => {
    const host = await show("accounts_receivable");
    expect(buttons(host)).toContain("Use advances");
    expect(buttons(host)).not.toContain("Generate Rent + Rights Invoices");
    expect(host.textContent).toContain("Advance payments");
    expect(host.textContent).toContain(
      "Money a tenant paid ahead can pay bills that came later. Check the bills of the month first."
    );
    expect(host.textContent).not.toContain("Invoice Generation");
  });

  it("i2 the Finance Manager sees both", async () => {
    const host = await show("finance_head");
    expect(buttons(host)).toContain("Use advances");
    expect(buttons(host)).toContain("Generate Rent + Rights Invoices");
    expect(buttons(host)).toContain("Retry Unapplied Payments");
  });

  it("i3 the Market Administrator sees only the old card", async () => {
    const host = await show("market_administrator");
    expect(buttons(host)).not.toContain("Use advances");
    expect(buttons(host)).toContain("Generate Rent + Rights Invoices");
    expect(host.textContent).not.toContain("Advance payments");
  });
});
