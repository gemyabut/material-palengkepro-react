// W-39 (BUG-218): the Post Payments page shows the intake number and the new columns (N).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import PostPaymentsPage from "./post-payments";

global.IS_REACT_ACT_ENVIRONMENT = true;

jest.mock("jwt-decode", () => ({ jwtDecode: () => ({ role: "accounts_receivable" }) }));
// eslint-disable-next-line react/prop-types
jest.mock("examples/LayoutContainers/DashboardLayout", () => ({ children }) => (
  <div>{children}</div>
));
jest.mock("examples/Navbars/DashboardNavbar", () => () => null);
jest.mock("examples/Footer", () => () => null);
jest.mock("api/cashierIntakes", () => ({ getEodCount: () => Promise.resolve(global.__intake) }));
jest.mock("api/cashierIntakeReview", () => ({ approveAndAdvance: () => Promise.resolve() }));

const payment = {
  id: 1,
  tenant_name: "Ana",
  tenant_code: "TEN-0001",
  lease_code: "LSE-0001",
  stall_number: "A-1",
  payment_type: "COLLECTION",
  amount: "500.00",
  receipt_type: "OR",
  receipt_number: "1",
  status: "UNDER_REVIEW",
  applied_to: [],
  invoice_preview: [
    {
      invoice_number: "INV-9",
      charge_type: "RENT",
      amount_applied: "500.00",
      invoice_balance_before: "900",
      invoice_balance_after: "400",
    },
  ],
};

async function show(intakeCode) {
  global.__intake = {
    id: 12,
    intake_code: intakeCode,
    collector_name: "Col",
    date: "2026-07-15",
    payments: [payment],
  };
  localStorage.setItem("access_token", "x");
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      <MaterialUIControllerProvider>
        <ThemeProvider theme={theme}>
          <MemoryRouter initialEntries={["/eod-collection/12/post-payments"]}>
            <Routes>
              <Route path="/eod-collection/:id/post-payments" element={<PostPaymentsPage />} />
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

it("names the intake in the heading, with '#id' when it has no code", async () => {
  expect((await show("CIN-W39-00012")).textContent).toContain("Post Payments CIN-W39-00012");
  document.body.innerHTML = "";
  expect((await show(null)).textContent).toContain("Post Payments #12");
});

it("has the Tenant ID, Lease ID and Applied to columns, and a Preview for a payment under review", async () => {
  const host = await show("CIN-W39-00012");
  const head = [...host.querySelectorAll("thead th")].map((c) => c.textContent);
  expect(head).toEqual(expect.arrayContaining(["Tenant ID", "Lease ID", "Applied to"]));
  expect(host.textContent).toContain("TEN-0001");
  expect(host.textContent).toContain("Preview");
});
