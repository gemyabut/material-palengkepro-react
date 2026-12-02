// BUG-157 (Heart MDU-038): the Tenants screen shows Reactivate (instead of Off) for an inactive tenant,
// including the legacy lowercase "inactive" the old Off button saved, and Off leaves the row INACTIVE.
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import { MemoryRouter } from "react-router-dom";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import OfficerTenantList from "./OfficerTenantList";

global.IS_REACT_ACT_ENVIRONMENT = true;

// CRA sets resetMocks, which would blank jest.fn() implementations made in a factory: the API mock
// delegates to an object the tests fill in.
let mockApi;
jest.mock("../api/tenants", () => ({
  getTenants: (...a) => mockApi.getTenants(...a),
  deactivateTenant: (...a) => mockApi.deactivateTenant(...a),
  reactivateTenant: (...a) => mockApi.reactivateTenant(...a),
  addTenant: () => Promise.resolve({}),
  updateTenant: () => Promise.resolve({}),
  sendBulkSMS: () => Promise.resolve({}),
  sendBulkEmail: () => Promise.resolve({}),
}));
jest.mock("context/AuthContext", () => ({
  useAuth: () => ({ userProfile: { id: 7, role: "leasing_officer" } }),
}));
jest.mock("react-toastify", () => ({ toast: { success: () => {}, error: () => {} } }));

const tenant = (id, full_name, status) => ({
  id,
  tenant_id: `TEN-000${id}`,
  full_name,
  status,
  verification_status: "VERIFIED",
  outstanding_balance: 0,
  active_lease_count: 0,
});

const ROWS = [
  tenant(1, "Ana Active", "ACTIVE"),
  tenant(2, "Ben Off", "INACTIVE"),
  tenant(3, "Cara Legacy", "inactive"),
];

const roots = [];

async function render() {
  mockApi = {
    getTenants: () => Promise.resolve({ results: ROWS.map((t) => ({ ...t })) }),
    deactivateTenant: jest.fn(() => Promise.resolve({ detail: "Tenant deactivated." })),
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
            <OfficerTenantList />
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
const click = async (el) => {
  await act(async () => {
    el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
};
const button = (row, text) =>
  [...row.querySelectorAll("button")].find((b) => b.textContent === text);
const dialogButton = (text) =>
  [...document.querySelectorAll('[role="dialog"] button')].find((b) => b.textContent === text);

afterEach(async () => {
  await act(async () => {
    roots.splice(0).forEach((r) => r.unmount());
  });
  document.body.innerHTML = "";
});

describe("Tenants screen Reactivate (BUG-157)", () => {
  it("shows Reactivate and no Off for INACTIVE and legacy 'inactive'; Off and no Reactivate for ACTIVE", async () => {
    const host = await render();
    for (const name of ["Ben Off", "Cara Legacy"]) {
      const labels = buttonsOf(rowOf(host, name));
      expect(labels).toContain("Reactivate");
      expect(labels).not.toContain("Off");
    }
    const active = buttonsOf(rowOf(host, "Ana Active"));
    expect(active).toContain("Off");
    expect(active).not.toContain("Reactivate");
  });

  it("cancel in the confirm dialog sends no request", async () => {
    const host = await render();
    await click(button(rowOf(host, "Ben Off"), "Reactivate"));
    expect(document.querySelector('[role="dialog"]').textContent).toContain("Reactivate tenant?");
    await click(dialogButton("Cancel"));
    expect(mockApi.reactivateTenant).not.toHaveBeenCalled();
    expect(buttonsOf(rowOf(host, "Ben Off"))).toContain("Reactivate");
  });

  it.each(["Ben Off", "Cara Legacy"])(
    "confirm reactivates %s and the row shows Active",
    async (name) => {
      const host = await render();
      await click(button(rowOf(host, name), "Reactivate"));
      await click(dialogButton("Reactivate"));
      expect(mockApi.reactivateTenant).toHaveBeenCalledTimes(1);
      expect(mockApi.reactivateTenant).toHaveBeenCalledWith(name === "Ben Off" ? 2 : 3);
      const row = rowOf(host, name);
      expect(row.textContent).toContain("Active");
      expect(row.textContent).not.toContain("Inactive");
      expect(buttonsOf(row)).toContain("Off");
      expect(buttonsOf(row)).not.toContain("Reactivate");
    }
  );

  it("after Off the row's local status is INACTIVE (shows Inactive and Reactivate)", async () => {
    const host = await render();
    await click(button(rowOf(host, "Ana Active"), "Off"));
    expect(mockApi.deactivateTenant).toHaveBeenCalledWith(1);
    const row = rowOf(host, "Ana Active");
    expect(row.textContent).toContain("Inactive"); // the INACTIVE label, not the raw lowercase value
    expect(buttonsOf(row)).toContain("Reactivate");
    expect(buttonsOf(row)).not.toContain("Off");
  });
});
