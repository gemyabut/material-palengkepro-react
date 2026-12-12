// W-37 (BUG-210, D211): the portal's Last Payment lists each payment of the day, and a DRAFT has no receipt download (N).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import TenantPayments from "./payments";
import TenantDashboard from "./dashboard";

global.IS_REACT_ACT_ENVIRONMENT = true;

const res = (body = {}) =>
  Promise.resolve({
    ok: true,
    status: 200,
    json: () => Promise.resolve(body),
    headers: { get: () => null },
  });

function serve(table) {
  global.fetch = jest.fn((url) => {
    const key = Object.keys(table).find((k) => String(url).includes(k));
    return key ? res(table[key]) : res({ contact: null });
  });
}
const roots = [];
async function open(path) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[path]}>
        <MaterialUIControllerProvider>
          <ThemeProvider theme={theme}>
            <Routes>
              <Route path="/tenant/payments" element={<TenantPayments />} />
              <Route path="/tenant/dashboard" element={<TenantDashboard />} />
            </Routes>
          </ThemeProvider>
        </MaterialUIControllerProvider>
      </MemoryRouter>
    );
  });
  return host;
}
beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("tenant_access_token", "T");
  localStorage.setItem("tenant_refresh_token", "R");
  localStorage.setItem("tenant_must_change_password", "false");
});
afterEach(async () => {
  await act(async () => roots.splice(0).forEach((r) => r.unmount()));
  document.body.innerHTML = "";
});

const dashboard = (payments) => ({
  outstanding_balance: "0.00",
  outstanding_count: 0,
  as_of: "2026-11-21",
  last_payment: { date: "2026-11-20", amount: "367.00", receipt_number: "R-367", payments },
});
const line = (stall, receipt, amount) => ({ stall_number: stall, receipt_number: receipt, amount });

describe("Last Payment", () => {
  it("two payments on one day: the date once and one line each, no total", async () => {
    serve({
      "/tenant/dashboard/": dashboard([
        line("A-2", "R-367", "367.00"),
        line("A-1", "R-330", "330.00"),
      ]),
    });
    const text = (await open("/tenant/dashboard")).textContent;
    expect(text.match(/2026-11-20/g)).toHaveLength(1);
    expect(text).toContain("Stall A-2 · Receipt R-367");
    expect(text).toContain("₱367.00");
    expect(text).toContain("Stall A-1 · Receipt R-330");
    expect(text).toContain("₱330.00");
    expect(text).not.toContain("Total amount");
  });

  it("one payment: one line", async () => {
    serve({ "/tenant/dashboard/": dashboard([line("A-1", "R-1", "100.00")]) });
    const text = (await open("/tenant/dashboard")).textContent;
    expect(text.match(/Receipt R-/g)).toHaveLength(1);
  });

  it("a payment without a stall shows a dash with its receipt and amount", async () => {
    serve({ "/tenant/dashboard/": dashboard([line(null, "R-9", "80.00")]) });
    const text = (await open("/tenant/dashboard")).textContent;
    expect(text).toContain("Stall — · Receipt R-9");
    expect(text).toContain("₱80.00");
  });
});

describe("Payment History receipt download", () => {
  const rows = [
    {
      id: 1,
      date: "2026-11-20",
      amount: "10.00",
      receipt_number: "R-D",
      payment_type: "WATER",
      status: "DRAFT",
      applied_to: [],
    },
    {
      id: 2,
      date: "2026-11-19",
      amount: "20.00",
      receipt_number: "R-P",
      payment_type: "RENT",
      status: "POSTED",
      applied_to: [],
    },
  ];

  it("is off for a DRAFT row and on for a POSTED row", async () => {
    serve({ "/tenant/payments/": { results: rows, total_pages: 1 } });
    const host = await open("/tenant/payments");
    const buttons = [...host.querySelectorAll("tbody tr")].map((r) =>
      r.querySelector("td:last-child button")
    );
    expect(buttons[0].disabled).toBe(true);
    expect(buttons[1].disabled).toBe(false);
  });
});
