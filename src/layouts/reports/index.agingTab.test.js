// W-90 (MDU-089): the Aging tab of Reports reads the answer of GET /api/finance/aging/ (by_bucket): the total, the
// number of tenants and the four buckets, labelled as on the Aging page's chart.
import { act, Simulate } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import Reports from "./index";
import { getAging } from "./api/reports";

global.IS_REACT_ACT_ENVIRONMENT = true;

jest.mock("./api/reports", () => ({
  getAging: jest.fn(),
  getCollections: jest.fn(),
  getDelinquent: jest.fn(),
  getOccupancy: jest.fn(),
  getExpiration: jest.fn(),
}));
jest.mock("jwt-decode", () => ({
  jwtDecode: () => ({ role: "finance_head", username: "fh" }),
}));
jest.mock("react-router-dom", () => ({ useNavigate: () => () => {} }));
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

// What GET /api/finance/aging/ gives.
const AGING = {
  as_of: "2026-12-28",
  by_bucket: {
    current: "1000.00",
    d31_60: "250.50",
    d61_90: "75.00",
    d90_plus: "400.25",
    past_due_over_30: "725.75",
    total: "1725.75",
    invoice_count: 6,
    tenant_count: 4,
  },
  by_tenant: [],
};

const roots = [];
afterEach(() => {
  roots.splice(0).forEach((root) => act(() => root.unmount()));
  document.body.innerHTML = "";
});

test("r1 total, tenants and the four amounts come from the server's answer", async () => {
  getAging.mockResolvedValue(AGING);
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  await act(async () => {
    root.render(
      <ThemeProvider theme={theme}>
        <Reports />
      </ThemeProvider>
    );
  });
  const tab = [...host.querySelectorAll('[role="tab"]')].find((t) => t.textContent === "Aging");
  await act(async () => {
    Simulate.click(tab);
  });
  const text = host.textContent.replace(/\s+/g, " ");
  expect(text).toContain("Outstanding ₱1,725.75 · 4 tenants (as of 2026-12-28)");
  const rows = [...host.querySelectorAll("tbody tr")].map((tr) =>
    [...tr.querySelectorAll("td")].map((td) => td.textContent)
  );
  expect(rows).toEqual([
    ["Current", "₱1,000.00"],
    ["31–60 Days", "₱250.50"],
    ["61–90 Days", "₱75.00"],
    ["90+ Days", "₱400.25"],
  ]);
});
