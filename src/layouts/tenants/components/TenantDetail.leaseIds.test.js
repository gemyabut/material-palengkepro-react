// W-56 (BUG-159, MDU-040, D159-2): the tenant profile's lease table shows the Lease ID and the Stall ID.
// R = fails on the old source by assertion.
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import TenantDetail from "./TenantDetail";

global.IS_REACT_ACT_ENVIRONMENT = true;

const mockLease = {
  id: 1,
  lease_code: "LSE-0007",
  status: "ACTIVE",
  stall: { stall_number: "WD-B-007", stall_code: "STL-0012", zone: "Wet" },
  lease_type: "MONTHLY",
  start_date: "2026-01-01",
  end_date: "2026-12-31",
  lease_amount: "900.00",
  payment_schedule: "MONTHLY",
};
jest.mock("../api/tenants", () => ({
  getTenantLeases: () => Promise.resolve([mockLease]),
  getTenantLeaseholderRights: () => Promise.resolve([]),
  getTenantInvoices: () => Promise.resolve([]),
  getTenantPayments: () => Promise.resolve([]),
}));

const TENANT = {
  id: 1,
  tenant_id: "TEN-0001",
  full_name: "Ana Cruz",
  mobile_phone: "09171234567",
  status: "ACTIVE",
  verification_status: "VERIFIED",
  outstanding_balance: "0.00",
  lease_count: 1,
};

let roots = [];
afterEach(async () => {
  await act(async () => roots.splice(0).forEach((r) => r.unmount()));
  document.body.innerHTML = "";
});

it("the lease table has Lease ID and Stall ID columns with the lease's codes", async () => {
  // R
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  await act(async () => {
    root.render(
      <MaterialUIControllerProvider>
        <ThemeProvider theme={theme}>
          <MemoryRouter>
            <TenantDetail tenant={TENANT} user={{ role: "admin_staff" }} showEdit={false} />
          </MemoryRouter>
        </ThemeProvider>
      </MaterialUIControllerProvider>
    );
  });
  const row = [...host.querySelectorAll("tbody tr")].find((r) =>
    r.textContent.includes("WD-B-007")
  );
  const table = row ? row.closest("table") : null;
  const headers = table ? [...table.querySelectorAll("thead th")].map((h) => h.textContent) : [];
  expect(headers).toEqual(expect.arrayContaining(["Lease ID", "Stall ID"]));
  expect(row ? row.textContent : "").toContain("LSE-0007");
  expect(row ? row.textContent : "").toContain("STL-0012");
});
