// BUG-165 item 5: a legacy lowercase status shows the right chip; an unknown value shows its raw text.
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import TenantTable from "./TenantTable";
import TenantDetail from "./TenantDetail";

global.IS_REACT_ACT_ENVIRONMENT = true;

jest.mock("../api/tenants", () => ({
  getTenantLeases: () => Promise.resolve([]),
  getTenantLeaseholderRights: () => Promise.resolve([]),
  getTenantInvoices: () => Promise.resolve([]),
  getTenantPayments: () => Promise.resolve([]),
}));

const tenant = (status) => ({
  id: 1,
  tenant_id: "TEN-0001",
  full_name: "Ana Cruz",
  mobile_phone: "09171234567",
  status,
  verification_status: "VERIFIED",
  outstanding_balance: "0.00",
  lease_count: 0,
});
const USER = { role: "admin_staff" };

let roots = [];
async function mount(node) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  await act(async () => {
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
afterEach(async () => {
  await act(async () => roots.splice(0).forEach((r) => r.unmount()));
  document.body.innerHTML = "";
});

const chipTexts = (host) => [...host.querySelectorAll(".MuiChip-label")].map((c) => c.textContent);

describe.each([
  ["TenantTable", (s) => <TenantTable tenants={[tenant(s)]} user={USER} selectedIds={[]} />],
  ["TenantDetail", (s) => <TenantDetail tenant={tenant(s)} user={USER} showEdit={false} />],
])("%s status chip", (_name, make) => {
  it("shows Inactive for a legacy lowercase 'inactive'", async () => {
    const host = await mount(make("inactive"));
    expect(chipTexts(host)).toContain("Inactive");
  });

  it("shows Inactive for ' Inactive ' with spaces", async () => {
    const host = await mount(make(" Inactive "));
    expect(chipTexts(host)).toContain("Inactive");
  });

  it("shows the raw text for an unknown value", async () => {
    const host = await mount(make("PAUSED"));
    expect(chipTexts(host)).toContain("PAUSED");
    expect(chipTexts(host)).not.toContain("Inactive");
  });
});
