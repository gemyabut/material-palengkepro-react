// BUG-181 (D181-4): Market Users says that a changed role shows only after the person signs in again (text only).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import MarketUsersPage from "./index";

global.IS_REACT_ACT_ENVIRONMENT = true;

jest.mock("jwt-decode", () => ({ jwtDecode: () => ({ role: "executive" }) }));
// eslint-disable-next-line react/prop-types
jest.mock("examples/LayoutContainers/DashboardLayout", () => ({ children }) => (
  <div>{children}</div>
));
jest.mock("examples/Navbars/DashboardNavbar", () => () => null);
jest.mock("context/AuthContext", () => ({
  useAuthProfile: () => ({ userProfile: { primary_market: 1 } }),
}));
jest.mock("api/markets", () => ({ getMarket: (id) => Promise.resolve({ id, code: "ECM" }) }));
jest.mock("api/csvImport", () => ({ downloadStaffRosterExport: () => Promise.resolve() }));
jest.mock("api/marketUsers", () => ({
  listMarketUsers: () => Promise.resolve([]),
  getMarketUser: jest.fn(),
  updateMarketUser: jest.fn(),
  resetMarketUserPassword: jest.fn(),
  deactivateMarketUser: jest.fn(),
  reactivateMarketUser: jest.fn(),
  checkMarketUserDeactivation: jest.fn(),
  lockMarketUser: jest.fn(),
  unlockMarketUser: jest.fn(),
  getMarketUserHistory: jest.fn(),
}));

it("Market Users tells the Owner a role change shows after the person signs in again (R)", async () => {
  localStorage.setItem("access_token", "x");
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      <MaterialUIControllerProvider>
        <ThemeProvider theme={theme}>
          <MarketUsersPage />
        </ThemeProvider>
      </MaterialUIControllerProvider>
    );
  });
  expect(host.textContent).toContain("Market Users");
  expect(host.textContent).toContain("After a role change, the person signs in again to see it.");
  await act(async () => root.unmount());
  document.body.innerHTML = "";
  localStorage.clear();
});
