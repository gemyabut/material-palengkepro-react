// BUG-152 step 1: the Statement of Account screen shows one stall's month (N: new behaviour).
import { act, Simulate } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import SoaPage from "./index";

global.IS_REACT_ACT_ENVIRONMENT = true;

const mockCalls = [];
let mockStalls;
let mockDownloadError;
jest.mock("api/soa", () => ({
  searchTenants: () => Promise.resolve([]),
  getTenantStalls: (tenant) => {
    mockCalls.push(["stalls", tenant]);
    return Promise.resolve(mockStalls);
  },
  getStallStatement: (tenant, stall, month) => {
    mockCalls.push(["statement", tenant, stall, month]);
    return Promise.resolve(mockStatement(month));
  },
  downloadStatementFile: (tenant, stall, month, type) => {
    mockCalls.push(["file", tenant, stall, month, type]);
    return mockDownloadError ? Promise.reject(mockDownloadError) : Promise.resolve();
  },
}));
jest.mock("jwt-decode", () => ({
  jwtDecode: () => ({ role: "accounts_receivable", username: "ar" }),
}));
jest.mock("react-router-dom", () => ({
  useLocation: () => ({ search: "?tenant_id=5" }),
  useNavigate: () => () => {},
}));
jest.mock("examples/LayoutContainers/DashboardLayout", () => {
  // eslint-disable-next-line react/prop-types
  return function Layout({ children }) {
    return <div>{children}</div>;
  };
});
jest.mock("examples/Navbars/DashboardNavbar", () => () => null);
jest.mock("components/MDBox", () => {
  // eslint-disable-next-line react/prop-types
  return function Box({ children }) {
    return <div>{children}</div>;
  };
});
jest.mock("components/MDTypography", () => {
  // eslint-disable-next-line react/prop-types
  return function Text({ children }) {
    return <div>{children}</div>;
  };
});

const money = (previous, current, paid, now, total) => ({
  previous_balance: previous,
  current_due: current,
  paid,
  to_be_paid_immediately: now,
  total_balance: total,
});

function mockStatement(month) {
  return {
    tenant_id: 5,
    tenant_code: "TEN-0005",
    tenant_name: "Ana Reyes",
    stall_id: 9,
    stall_number: "WD-A-012",
    month,
    period_start: "2026-04-01",
    period_end: "2026-04-30",
    cutoff: "2026-03-31",
    statement_date: "2026-04-30",
    rows: [
      { code: "RENT", label: "RENT", ...money("1000.00", "1000.00", "2000.00", "0.00", "0.00") },
      {
        code: "OTHER",
        label: "OTHER CHARGES",
        ...money("0.00", "150.00", "0.00", "0.00", "150.00"),
      },
    ],
    totals: money("1000.00", "1150.00", "2000.00", "0.00", "150.00"),
    other_details: [
      { month: "2026-04", description: "Garbage fee", amount: "150.00", unpaid: "150.00" },
    ],
    invoices: [],
  };
}

const roots = [];
async function show() {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  await act(async () => {
    root.render(
      <ThemeProvider theme={theme}>
        <SoaPage />
      </ThemeProvider>
    );
  });
  return host;
}

const button = (host, text) =>
  [...host.querySelectorAll("button")].find((b) => b.textContent.includes(text));

async function click(el) {
  await act(async () => {
    Simulate.click(el);
  });
}

async function showStatement() {
  const host = await show();
  await act(async () => {
    Simulate.change(host.querySelector('input[type="month"]'), { target: { value: "2026-04" } });
  });
  await click(button(host, "Generate"));
  return host;
}

beforeEach(() => {
  mockCalls.length = 0;
  mockStalls = [{ stall_id: 9, stall_number: "WD-A-012" }];
  mockDownloadError = null;
});

afterEach(() => {
  roots.splice(0).forEach((root) => act(() => root.unmount()));
  document.body.innerHTML = "";
});

test("a tenant's only stall is chosen, and its month shows the five columns, details and totals", async () => {
  const host = await showStatement();
  expect(mockCalls).toContainEqual(["statement", 5, 9, "2026-04"]);
  const table = host.querySelector('[data-testid="stall-statement"]');
  ["Previous Balance", "Current Due", "Paid", "To Be Paid Immediately", "Total Balance"].forEach(
    (label) => expect(table.textContent).toContain(label)
  );
  const cells = (code) =>
    [...table.querySelector(`[data-row="${code}"]`).querySelectorAll("td")].map(
      (td) => td.textContent
    );
  expect(cells("RENT")).toEqual(["RENT", "₱1,000.00", "₱1,000.00", "₱2,000.00", "₱0.00", "₱0.00"]);
  expect(cells("TOTAL")[5]).toBe("₱150.00");
  expect(host.querySelector('[data-testid="other-details"]').textContent).toContain("Garbage fee");
  expect(host.textContent).toContain("No invoices in this period.");
});

test("opened for a tenant with one stall, it shows this month's statement without a click", async () => {
  const host = await show();
  expect(mockCalls.filter((c) => c[0] === "statement")).toHaveLength(1);
  expect(host.querySelector('[data-testid="stall-statement"]')).toBeTruthy();
});

test("with several stalls none is chosen for the operator", async () => {
  mockStalls = [
    { stall_id: 9, stall_number: "WD-A-012" },
    { stall_id: 10, stall_number: "WD-A-013" },
  ];
  const host = await show();
  expect(button(host, "Generate").disabled).toBe(true);
  expect(mockCalls.filter((c) => c[0] === "statement")).toHaveLength(0);
});

test("PDF and Excel download the statement on the screen", async () => {
  const host = await showStatement();
  expect(host.textContent).not.toContain("CSV");
  mockCalls.length = 0;
  await click(button(host, "PDF"));
  await click(button(host, "Excel"));
  expect(mockCalls).toEqual([
    ["file", 5, 9, "2026-04", "pdf"],
    ["file", 5, 9, "2026-04", "xlsx"],
  ]);
});

test("a download error shows the server's own message", async () => {
  mockDownloadError = new Error("The Billing Statement isn't set up for this market yet.");
  const host = await showStatement();
  await click(button(host, "PDF"));
  expect(host.textContent).toContain("The Billing Statement isn't set up for this market yet.");
});
