// BUG-181 (D181-3): a role the Tenants screen has no view for sees "Your role doesn't include Tenants.", not the bare
// "No access to tenant module". Roles that have a view are unchanged.
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import Tenants from "./index";

global.IS_REACT_ACT_ENVIRONMENT = true;

let mockRole;
// eslint-disable-next-line react/prop-types
jest.mock("examples/LayoutContainers/DashboardLayout", () => ({ children }) => (
  <div>{children}</div>
));
jest.mock("examples/Navbars/DashboardNavbar", () => () => null);
jest.mock("context/AuthContext", () => ({ useAuth: () => ({ userProfile: { role: mockRole } }) }));
jest.mock("./pages/MasterTenantList", () => () => <div>MASTER-LIST</div>);
jest.mock("./pages/OfficerTenantList", () => () => <div>OFFICER-LIST</div>);
jest.mock("./pages/CashierTenantList", () => () => <div>CASHIER-LIST</div>);
jest.mock("./pages/TenantSelfPortal", () => () => <div>SELF-PORTAL</div>);
jest.mock("./components/TenantSummaryBand", () => () => null);

const roots = [];
async function renderAs(role) {
  mockRole = role;
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  await act(async () => {
    root.render(
      <MaterialUIControllerProvider>
        <ThemeProvider theme={theme}>
          <Tenants />
        </ThemeProvider>
      </MaterialUIControllerProvider>
    );
  });
  return host;
}
afterEach(() => {
  act(() => roots.splice(0).forEach((r) => r.unmount()));
  document.body.innerHTML = "";
});

describe("Tenants screen, roles without a view (BUG-181)", () => {
  it.each(["accounting_staff", "accounts_payable", "system_administrator"])(
    "%s sees the new text (R)",
    async (role) => {
      const host = await renderAs(role);
      expect(host.textContent).toContain("Your role doesn't include Tenants.");
      expect(host.textContent).not.toContain("No access to tenant module");
    }
  );

  it("roles with a view keep it (=)", async () => {
    expect((await renderAs("executive")).textContent).toContain("MASTER-LIST");
    expect((await renderAs("leasing_officer")).textContent).toContain("OFFICER-LIST");
    expect((await renderAs("cashier")).textContent).toContain("CASHIER-LIST");
    expect((await renderAs("tenant")).textContent).toContain("SELF-PORTAL");
  });
});
