// BUG-157 (Heart MDU-038): the admin Tenants screen (MasterTenantList, shown to market administrators,
// admin staff, finance head, executive...) shows Reactivate for an inactive tenant and refetches the list
// after a reactivate, so the row shows Active.
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import { MemoryRouter } from "react-router-dom";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import MasterTenantList from "./MasterTenantList";

global.IS_REACT_ACT_ENVIRONMENT = true;

// CRA sets resetMocks: the API mock delegates to an object the tests fill in.
let mockApi;
jest.mock("../api/tenants", () => ({
  getTenants: (...a) => mockApi.getTenants(...a),
  deactivateTenant: (...a) => mockApi.deactivateTenant(...a),
  reactivateTenant: (...a) => mockApi.reactivateTenant(...a),
  addTenant: () => Promise.resolve({}),
  updateTenant: () => Promise.resolve({}),
  sendBulkSMS: () => Promise.resolve({}),
  sendBulkEmail: () => Promise.resolve({}),
  exportTenantsXLSX: () => Promise.resolve({}),
}));
jest.mock("context/AuthContext", () => ({
  useAuth: () => ({ userProfile: { id: 7, role: "market_administrator" } }),
}));

const tenant = (id, full_name, status) => ({
  id,
  tenant_id: `TEN-000${id}`,
  full_name,
  status,
  verification_status: "VERIFIED",
  outstanding_balance: 0,
  active_lease_count: 0,
});

const roots = [];

async function render(reactivated = () => false) {
  mockApi = {
    // After a reactivate the server returns the tenant as ACTIVE.
    getTenants: jest.fn(() =>
      Promise.resolve({
        count: 3,
        results: [
          tenant(1, "Ana Active", "ACTIVE"),
          tenant(2, "Ben Off", reactivated() ? "ACTIVE" : "INACTIVE"),
          tenant(3, "Cara Legacy", "inactive"),
        ],
      })
    ),
    deactivateTenant: jest.fn(() => Promise.resolve({})),
    reactivateTenant: jest.fn(() => Promise.resolve({ detail: "Tenant reactivated." })),
  };
  window.confirm = () => true;
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <MaterialUIControllerProvider>
          <ThemeProvider theme={theme}>
            <MasterTenantList showSnackbar={() => {}} />
          </ThemeProvider>
        </MaterialUIControllerProvider>
      </MemoryRouter>
    );
  });
  return host;
}

const rowOf = (host, name) =>
  [...host.querySelectorAll("tbody tr")].find((r) => r.textContent.includes(name));
const buttonsOf = (row) => [...row.querySelectorAll("button")].map((b) => b.textContent);
const button = (row, text) =>
  [...row.querySelectorAll("button")].find((b) => b.textContent === text);
const dialogButton = (text) =>
  [...document.querySelectorAll('[role="dialog"] button')].find((b) => b.textContent === text);
const click = async (el) => {
  await act(async () => {
    el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
};

afterEach(async () => {
  await act(async () => {
    roots.splice(0).forEach((r) => r.unmount());
  });
  document.body.innerHTML = "";
});

describe("Admin Tenants screen Reactivate (BUG-157)", () => {
  it("shows Reactivate and no Off for INACTIVE and legacy 'inactive'; Off and no Reactivate for ACTIVE", async () => {
    const host = await render();
    for (const name of ["Ben Off", "Cara Legacy"]) {
      expect(buttonsOf(rowOf(host, name))).toContain("Reactivate");
      expect(buttonsOf(rowOf(host, name))).not.toContain("Off");
    }
    expect(buttonsOf(rowOf(host, "Ana Active"))).toContain("Off");
    expect(buttonsOf(rowOf(host, "Ana Active"))).not.toContain("Reactivate");
  });

  it("cancel sends no request", async () => {
    const host = await render();
    await click(button(rowOf(host, "Ben Off"), "Reactivate"));
    await click(dialogButton("Cancel"));
    expect(mockApi.reactivateTenant).not.toHaveBeenCalled();
  });

  it("confirm sends the reactivate request, refetches, and the row shows Active", async () => {
    let done = false;
    const host = await render(() => done);
    mockApi.reactivateTenant = jest.fn(() => {
      done = true;
      return Promise.resolve({ detail: "Tenant reactivated." });
    });
    const fetchesBefore = mockApi.getTenants.mock.calls.length;
    await click(button(rowOf(host, "Ben Off"), "Reactivate"));
    await click(dialogButton("Reactivate"));
    expect(mockApi.reactivateTenant).toHaveBeenCalledWith(2);
    expect(mockApi.getTenants.mock.calls.length).toBeGreaterThan(fetchesBefore);
    const row = rowOf(host, "Ben Off");
    expect(row.textContent).toContain("Active");
    expect(row.textContent).not.toContain("Inactive");
    expect(buttonsOf(row)).toContain("Off");
  });
});
