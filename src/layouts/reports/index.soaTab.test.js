// W-33 step 2 (D153-3): the Reports SOA tab only points to the Statement of Account screen (N: new behaviour).
import { act, Simulate } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Routes, Route, useLocation } from "react-router-dom";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import Reports from "./index";

global.IS_REACT_ACT_ENVIRONMENT = true;

jest.mock("jwt-decode", () => ({ jwtDecode: () => ({ role: "accounts_receivable" }) }));
jest.mock("examples/LayoutContainers/DashboardLayout", () => {
  // eslint-disable-next-line react/prop-types
  return function Layout({ children }) {
    return <div>{children}</div>;
  };
});
jest.mock("examples/Navbars/DashboardNavbar", () => () => null);
jest.mock("./api/reports", () => ({
  getAging: jest.fn(),
  getCollections: jest.fn(),
  getDelinquent: jest.fn(),
  getOccupancy: jest.fn(),
  getExpiration: jest.fn(),
}));

function Where() {
  const loc = useLocation();
  return <div data-testid="where" data-path={loc.pathname} />;
}

const roots = [];
async function show() {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={["/reports"]}>
        <MaterialUIControllerProvider>
          <ThemeProvider theme={theme}>
            <Routes>
              <Route path="/reports" element={<Reports />} />
              <Route path="/soa" element={<div>SOA-SCREEN</div>} />
            </Routes>
            <Where />
          </ThemeProvider>
        </MaterialUIControllerProvider>
      </MemoryRouter>
    );
  });
  return host;
}

beforeEach(() => {
  localStorage.setItem("access_token", "token");
});

afterEach(() => {
  roots.splice(0).forEach((root) => act(() => root.unmount()));
  document.body.innerHTML = "";
  localStorage.clear();
});

test("the SOA tab says statements are on the Statement of Account screen and its button opens it", async () => {
  const host = await show();
  expect(host.textContent).toContain("Statements are on the Statement of Account screen.");
  // the old tenant / period form is gone
  ["Tenant ID", "Period start", "Period end", "Generate"].forEach((t) =>
    expect(host.textContent).not.toContain(t)
  );
  const open = [...host.querySelectorAll("button")].find((b) =>
    b.textContent.includes("Open Statement of Account")
  );
  await act(async () => {
    Simulate.click(open);
  });
  expect(host.querySelector('[data-testid="where"]').dataset.path).toBe("/soa");
});
