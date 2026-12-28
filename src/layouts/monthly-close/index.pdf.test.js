// W-88 (MDU-091): the PDF of a closed month opens with the login, as W-69 did for the statement.
// The real page and the real api/periodClose; only api/axios, the layout parts, the router, window.open and
// URL.createObjectURL are mocked.
import { act, Simulate } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import MonthlyClosePage from "./index";

global.IS_REACT_ACT_ENVIRONMENT = true;

if (!Blob.prototype.text) {
  // jsdom may have no Blob.text()
  // eslint-disable-next-line no-extend-native
  Blob.prototype.text = function text() {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsText(this);
    });
  };
}

const NOT_AVAILABLE = "The PDF of this month isn't available.";
const mockGets = [];
let mockFile; // (config) => Promise for the file request
jest.mock("api/axios", () => ({
  __esModule: true,
  default: {
    get: (url, config) => {
      mockGets.push([url, config]);
      if (url === "/finance/period-close/7/") {
        return Promise.resolve({
          data: {
            id: 7,
            market: "W88",
            status: "CLOSED",
            period_start: "2026-01-01",
            period_end: "2026-01-31",
          },
        });
      }
      if (url === "/finance/period-close/7/pdf/") return mockFile(config);
      return Promise.reject(new Error(`unexpected request ${url}`));
    },
  },
}));
jest.mock("jwt-decode", () => ({
  jwtDecode: () => ({ role: "accounts_receivable", username: "ar" }),
}));
jest.mock("react-router-dom", () => ({
  // eslint-disable-next-line react/prop-types
  Navigate: ({ to }) => <div>redirect to {to}</div>,
  useParams: () => ({ id: "7" }),
  useNavigate: () => () => {},
}));
jest.mock("layouts/profile/hooks/useProfile", () => () => ({ userProfile: null, loading: false }));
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

const pdf = () => new Blob(["%PDF-1.4 test"], { type: "application/pdf" });
const fileFails = (message, status, body) =>
  Promise.reject(
    Object.assign(new Error(message), {
      response: status ? { status, data: new Blob([body]) } : undefined,
    })
  );
const fileRequests = () => mockGets.filter(([url]) => url === "/finance/period-close/7/pdf/");

let tab;
const roots = [];
async function show() {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  await act(async () => {
    root.render(
      <ThemeProvider theme={theme}>
        <MonthlyClosePage />
      </ThemeProvider>
    );
  });
  return host;
}
const button = (host, text) =>
  [...host.querySelectorAll("button")].find((b) => b.textContent.includes(text));
async function click(el) {
  await act(async () => {
    Simulate.click(el);
  });
}
const flush = () =>
  act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });

beforeEach(() => {
  mockGets.length = 0;
  mockFile = () => Promise.resolve({ data: pdf(), headers: {} });
  tab = { location: { href: "" }, close: jest.fn() };
  window.open = jest.fn(() => tab);
  window.URL.createObjectURL = jest.fn(() => "blob:the-pdf");
  window.URL.revokeObjectURL = jest.fn();
});

afterEach(() => {
  roots.splice(0).forEach((root) => act(() => root.unmount()));
  document.body.innerHTML = "";
});

test("p1 the tab is opened in the click, then the PDF is asked through apiClient as a file and the tab gets it", async () => {
  let answer;
  mockFile = () =>
    new Promise((resolve) => {
      answer = resolve;
    });
  const blob = pdf();
  const host = await show();
  await click(button(host, "Download PDF"));
  expect(window.open).toHaveBeenCalledTimes(1);
  expect(window.open).toHaveBeenCalledWith("", "_blank");
  expect(tab.location.href).toBe("");
  expect(fileRequests()).toEqual([
    ["/finance/period-close/7/pdf/", expect.objectContaining({ responseType: "blob" })],
  ]);
  await act(async () => {
    answer({ data: blob, headers: {} });
  });
  await flush();
  expect(window.URL.createObjectURL).toHaveBeenCalledWith(blob);
  expect(tab.location.href).toBe("blob:the-pdf");
  expect(tab.close).not.toHaveBeenCalled();
  expect(window.open).toHaveBeenCalledTimes(1);
});

test("p2 the server refuses: the tab is closed and the page shows the server's text", async () => {
  mockFile = () =>
    fileFails("Request failed with status code 400", 400, JSON.stringify({ error: NOT_AVAILABLE }));
  const host = await show();
  await click(button(host, "Download PDF"));
  await flush();
  expect(tab.close).toHaveBeenCalledTimes(1);
  expect(tab.location.href).toBe("");
  expect(document.body.textContent).toContain(NOT_AVAILABLE);
});

test("p3 the browser blocks the tab: the page shows a text and no file is asked for", async () => {
  window.open = jest.fn(() => null);
  const host = await show();
  await click(button(host, "Download PDF"));
  await flush();
  expect(document.body.textContent).toContain(
    "Your browser blocked the new tab. Allow pop-ups for this page."
  );
  expect(document.body.textContent).not.toContain("PDF button");
  expect(fileRequests()).toHaveLength(0);
});
