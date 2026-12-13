// A-93 (D153-6, R: fails on the old source by assertion): the Statement of Account screen asks for last month, and in January that is December of the year before.
import { act, Simulate } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";

global.IS_REACT_ACT_ENVIRONMENT = true;

// The month is worked out when the screen's file loads, so the clock is set first.
jest.useFakeTimers("modern");
jest.setSystemTime(new Date(2027, 0, 10, 12, 0, 0));
const SoaPage = require("./index").default;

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
    return Promise.resolve({
      tenant_id: 5,
      stall_id: 9,
      month,
      rows: [],
      totals: {},
      other_details: [],
      invoices: [],
    });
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

beforeEach(() => {
  mockCalls.length = 0;
  mockStalls = [{ stall_id: 9, stall_number: "WD-A-012" }];
  mockDownloadError = null;
});

test("opened for a tenant with one stall, it asks for last month: December of the year before in January", async () => {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      <ThemeProvider theme={theme}>
        <SoaPage />
      </ThemeProvider>
    );
  });
  expect(mockCalls.filter((c) => c[0] === "statement")).toEqual([["statement", 5, 9, "2026-12"]]);
  expect(host.querySelector('input[type="month"]').value).toBe("2026-12");
  await act(async () => root.unmount());
  document.body.innerHTML = "";
});
