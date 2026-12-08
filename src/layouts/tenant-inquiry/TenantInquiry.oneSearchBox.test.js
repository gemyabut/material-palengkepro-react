// BUG-159 (D159-2 to D159-5): Tenant Inquiry's one search box. Each result shows the Tenant ID, name, business, up to 3 active
// leases (stall + Lease ID, then "+ n more") and, only when the server sent one, the balance; the detail shows the Tenant ID in
// its header and a Lease ID column.
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import { MemoryRouter } from "react-router-dom";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import TenantInquiry from "./index";

global.IS_REACT_ACT_ENVIRONMENT = true;

// CRA sets resetMocks, which would blank jest.fn() implementations: the mocks are plain functions.
// eslint-disable-next-line react/prop-types
jest.mock("examples/LayoutContainers/DashboardLayout", () => ({ children }) => (
  <div>{children}</div>
));
jest.mock("examples/Navbars/DashboardNavbar", () => () => null);
jest.mock("layouts/reports/api/reports", () => ({
  searchTenants: (q) => {
    global.__inquiryQueries.push(q);
    return Promise.resolve({ results: global.__inquiryResults });
  },
  getTenantInquiry: () => Promise.resolve(global.__inquiryDetail),
}));

const RESULT = {
  tenant_id: 7,
  tenant_code: "TEN-0007",
  full_name: "Maria Santos",
  business_name: "Santos Fruits",
  mobile_phone: "09171110001",
  leases: [
    { lease_code: "LSE-0001", stall: "A-101" },
    { lease_code: "LSE-0002", stall: "A-102" },
    { lease_code: "LSE-0003", stall: "A-103" },
  ],
  more_leases: 2,
};

const DETAIL = {
  tenant: {
    id: 7,
    tenant_code: "TEN-0007",
    full_name: "Maria Santos",
    business_name: "Santos Fruits",
    mobile_phone: "09171110001",
    email_address: "",
    status: "ACTIVE",
  },
  leases: [
    {
      lease_id: 1,
      lease_code: "LSE-0001",
      stall: "A-101",
      market: "ECM",
      start_date: "2026-01-01",
      end_date: "2026-12-31",
      status: "ACTIVE",
      lease_amount: "500.00",
      annual_rights_fee: "0.00",
    },
  ],
  can_see_balance: false,
};

const tokenFor = (role) => `h.${btoa(JSON.stringify({ role }))}.s`;
const roots = [];

async function renderPage(role) {
  localStorage.setItem("access_token", tokenFor(role));
  global.__inquiryQueries = [];
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <MaterialUIControllerProvider>
          <ThemeProvider theme={theme}>
            <TenantInquiry />
          </ThemeProvider>
        </MaterialUIControllerProvider>
      </MemoryRouter>
    );
  });
  return host;
}

async function search(host, text) {
  const input = host.querySelector("input");
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
  await act(async () => {
    setter.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  const button = [...host.querySelectorAll("button")].find((b) => b.textContent === "Search");
  await act(async () => {
    button.click();
  });
}

afterEach(() => {
  act(() => roots.splice(0).forEach((r) => r.unmount()));
  localStorage.clear();
  document.body.innerHTML = "";
});

describe("Tenant Inquiry one search box (BUG-159)", () => {
  it("the box is labelled for IDs and stall, and sends what was typed (R: the label is new)", async () => {
    global.__inquiryResults = [];
    const host = await renderPage("finance_head");
    expect(host.textContent).toContain("Tenant ID, Lease ID");
    await search(host, "LSE-0001");
    expect(global.__inquiryQueries).toEqual(["LSE-0001"]);
  });

  it("each result shows the Tenant ID, name, business, up to 3 stalls with Lease IDs and '+ 2 more' (R)", async () => {
    global.__inquiryResults = [RESULT];
    const host = await renderPage("finance_head");
    await search(host, "Maria");
    const item = host.querySelector("li, .MuiListItemButton-root");
    expect(item.textContent).toContain("TEN-0007");
    expect(item.textContent).toContain("Maria Santos");
    expect(item.textContent).toContain("Santos Fruits");
    expect(item.textContent).toContain(
      "A-101 (LSE-0001), A-102 (LSE-0002), A-103 (LSE-0003) + 2 more"
    );
  });

  it("a balance appears only when the server sent one (R); a leasing officer's results have none (=)", async () => {
    global.__inquiryResults = [{ ...RESULT, balance: "650.00" }];
    const finance = await renderPage("finance_head");
    await search(finance, "Maria");
    expect(finance.textContent).toContain("Balance ₱650.00");
    global.__inquiryResults = [RESULT];
    const leasing = await renderPage("leasing_officer");
    await search(leasing, "Maria");
    expect(leasing.textContent).toContain("Maria Santos");
    expect(leasing.textContent).not.toContain("Balance ₱");
  });

  it("the detail shows the Tenant ID in its header and a Lease ID column (R)", async () => {
    global.__inquiryResults = [RESULT];
    global.__inquiryDetail = DETAIL;
    const host = await renderPage("finance_head");
    await search(host, "Maria");
    await act(async () => {
      host.querySelector(".MuiListItemButton-root").click();
    });
    expect(host.querySelector("h5").textContent).toContain("TEN-0007 · Maria Santos");
    const headers = [...host.querySelectorAll("th")].map((h) => h.textContent);
    expect(headers[0]).toBe("Lease ID");
    expect(host.querySelector("tbody td").textContent).toBe("LSE-0001");
  });

  it("a result without the new fields still shows (=)", async () => {
    global.__inquiryResults = [
      { tenant_id: 9, full_name: "Old Shape", business_name: "", mobile_phone: "0917" },
    ];
    const host = await renderPage("finance_head");
    await search(host, "Old");
    expect(host.textContent).toContain("Old Shape");
  });
});
