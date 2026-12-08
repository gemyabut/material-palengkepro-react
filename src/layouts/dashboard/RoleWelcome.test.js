// BUG-181 (D181-1), the new welcome card itself (N: it tests the new file).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import RoleWelcome, { ROLES_WITH_OWN_DASHBOARD, sidebarLinksForRole } from "./RoleWelcome";

global.IS_REACT_ACT_ENVIRONMENT = true;

const ROUTES = [
  {
    type: "collapse",
    name: "Dashboard",
    route: "/dashboard",
    sidenavGroup: null,
    allowedRoles: ["leasing_officer"],
  },
  {
    type: "collapse",
    name: "Leases",
    route: "/leases",
    sidenavGroup: "CRM",
    allowedRoles: ["leasing_officer", "executive"],
  },
  { type: "collapse", name: "Open to all", route: "/all", sidenavGroup: "CRM" },
  { type: "collapse", name: "No group", route: "/nogroup", allowedRoles: ["leasing_officer"] },
  {
    type: "route",
    name: "Detail",
    route: "/detail",
    sidenavGroup: "CRM",
    allowedRoles: ["leasing_officer"],
  },
  {
    type: "collapse",
    name: "Other",
    route: "/other",
    sidenavGroup: "CRM",
    allowedRoles: ["cashier"],
  },
];

describe("sidebarLinksForRole", () => {
  it("lists the sidebar entries of the role, without the Dashboard, hidden or detail routes", () => {
    expect(sidebarLinksForRole(ROUTES, "leasing_officer")).toEqual([
      { name: "Leases", route: "/leases" },
      { name: "Open to all", route: "/all" },
    ]);
    expect(sidebarLinksForRole(undefined, "x")).toEqual([]);
  });

  it("the roles with their own Dashboard branch are not offered the welcome", () => {
    [
      "admin",
      "executive",
      "market_manager",
      "finance_head",
      "collector",
      "cashier",
      "tenant",
      "guest",
    ].forEach((r) => expect(ROLES_WITH_OWN_DASHBOARD).toContain(r));
    [
      "accounts_receivable",
      "accounts_payable",
      "accounting_staff",
      "leasing_officer",
      "system_administrator",
    ].forEach((r) => expect(ROLES_WITH_OWN_DASHBOARD).not.toContain(r));
  });
});

describe("RoleWelcome", () => {
  it("shows the name, the links, and calls onOpen with the route", async () => {
    const opened = [];
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => {
      root.render(
        <MaterialUIControllerProvider>
          <ThemeProvider theme={theme}>
            <RoleWelcome
              name="Ben"
              links={[{ name: "Leases", route: "/leases" }]}
              onOpen={(r) => opened.push(r)}
            />
          </ThemeProvider>
        </MaterialUIControllerProvider>
      );
    });
    expect(host.textContent).toContain("Welcome, Ben");
    await act(async () => {
      host.querySelector("button").click();
    });
    expect(opened).toEqual(["/leases"]);
    act(() => root.unmount());
  });

  it("with no name it says just 'Welcome'", async () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => {
      root.render(
        <MaterialUIControllerProvider>
          <ThemeProvider theme={theme}>
            <RoleWelcome onOpen={() => {}} />
          </ThemeProvider>
        </MaterialUIControllerProvider>
      );
    });
    expect(host.textContent).toContain("Welcome");
    expect(host.textContent).not.toContain("Welcome,");
    act(() => root.unmount());
  });
});
