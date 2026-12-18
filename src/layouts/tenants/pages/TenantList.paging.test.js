// W-54 (BUG-67, MDU-002, D67-2): the Cashier's and the Leasing Officer's tenant lists page like All Tenants:
// they ask for page 1 of 20, show the page switcher, open page 2, and a new search starts at page 1 again.
// R = fails on the old source by assertion.
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import { MemoryRouter } from "react-router-dom";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import CashierTenantList from "./CashierTenantList";
import OfficerTenantList from "./OfficerTenantList";

global.IS_REACT_ACT_ENVIRONMENT = true;

// CRA sets resetMocks: the API mock delegates to an object the tests fill in.
let mockApi;
let mockRole;
jest.mock("../api/tenants", () => ({
  getTenants: (...a) => mockApi.getTenants(...a),
  deactivateTenant: () => Promise.resolve({}),
  reactivateTenant: () => Promise.resolve({}),
  addTenant: () => Promise.resolve({}),
  updateTenant: () => Promise.resolve({}),
  sendBulkSMS: () => Promise.resolve({}),
  sendBulkEmail: () => Promise.resolve({}),
}));
jest.mock("context/AuthContext", () => ({
  useAuth: () => ({ userProfile: { id: 7, role: mockRole } }),
}));
jest.mock("react-toastify", () => ({ toast: { success: () => {}, error: () => {} } }));

const tenant = (id) => ({
  id,
  tenant_id: `TEN-${String(id).padStart(4, "0")}`,
  full_name: `Tenant ${id}`,
  status: "ACTIVE",
  verification_status: "VERIFIED",
  outstanding_balance: 0,
  active_lease_count: 0,
});

const roots = [];
async function render(Page, role) {
  mockRole = role;
  mockApi = {
    // 45 tenants on the server: 3 pages of 20.
    getTenants: jest.fn((p) => {
      const first = ((p.page || 1) - 1) * (p.page_size || 20) + 1;
      const rows = [];
      for (let i = first; i < first + (p.page_size || 20) && i <= 45; i += 1) rows.push(tenant(i));
      return Promise.resolve({ count: 45, results: rows });
    }),
  };
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <MaterialUIControllerProvider>
          <ThemeProvider theme={theme}>
            <Page />
          </ThemeProvider>
        </MaterialUIControllerProvider>
      </MemoryRouter>
    );
  });
  return host;
}

const lastParams = () => mockApi.getTenants.mock.calls.slice(-1)[0][0];
const pageButton = (n) => document.querySelector(`button[aria-label="Go to page ${n}"]`);
function type(input, value) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
  act(() => {
    set.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

beforeEach(() => jest.useFakeTimers());
afterEach(async () => {
  await act(async () => {
    roots.splice(0).forEach((r) => r.unmount());
  });
  jest.useRealTimers();
  document.body.innerHTML = "";
});

describe.each([
  ["CashierTenantList", CashierTenantList, "cashier"],
  ["OfficerTenantList", OfficerTenantList, "leasing_officer"],
])("%s paging", (_name, Page, role) => {
  it("asks for page 1 of 20 and shows a switcher with 3 pages", async () => {
    // R
    const host = await render(Page, role);
    expect(lastParams()).toEqual(expect.objectContaining({ page: 1, page_size: 20 }));
    expect(host.querySelectorAll("tbody tr")).toHaveLength(20);
    expect(pageButton(3)).not.toBeNull();
    expect(pageButton(4)).toBeNull();
  });

  it("page 2 shows tenants 21 to 40, and a new search starts at page 1 again", async () => {
    // R
    const host = await render(Page, role);
    const two = pageButton(2);
    expect(two).not.toBeNull();
    await act(async () => two.click());
    expect(lastParams()).toEqual(expect.objectContaining({ page: 2, page_size: 20 }));
    expect(host.textContent).toContain("Tenant 21");
    expect(host.textContent).not.toContain("Tenant 41");
    type(document.querySelector('input[placeholder="Search tenants…"]'), "ana");
    await act(async () => {
      jest.advanceTimersByTime(300);
    });
    expect(lastParams()).toEqual(expect.objectContaining({ page: 1, search: "ana" }));
  });
});
