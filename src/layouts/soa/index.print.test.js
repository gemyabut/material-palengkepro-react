// W-69 (MDU-034, BUG-153): Print opens the market's Billing Statement PDF, the one the PDF button gives.
// The real page and the real api/soa; only api/axios, the layout parts, window.open, window.print and
// URL.createObjectURL are mocked.
import { act, Simulate } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import SoaPage from "./index";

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

const NOT_SET_UP = "The Billing Statement isn't set up for this market yet.";
const mockGets = [];
let mockStalls;
let mockFile; // (config) => Promise for the file request
let mockRole;
jest.mock("api/axios", () => ({
  __esModule: true,
  default: {
    get: (url, config) => {
      mockGets.push([url, config?.params]);
      if (url === "/finance/statements/stalls/")
        return Promise.resolve({ data: { results: mockStalls } });
      if (url === "/finance/statements/stall-month/") {
        const { tenant, stall, month } = config.params;
        return Promise.resolve({ data: mockStatement(tenant, stall, month) });
      }
      if (url === "/finance/statements/stall-month-file/") return mockFile(config);
      return Promise.reject(new Error(`unexpected request ${url}`));
    },
  },
}));
jest.mock("jwt-decode", () => ({
  jwtDecode: () => ({ role: mockRole, username: "ar" }),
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

const zero = {
  previous_balance: "0.00",
  current_due: "0.00",
  paid: "0.00",
  to_be_paid_immediately: "0.00",
  total_balance: "0.00",
};
function mockStatement(tenant, stall, month) {
  return {
    tenant_id: Number(tenant),
    tenant_code: "TEN-0005",
    tenant_name: "Ana Reyes",
    stall_id: Number(stall),
    stall_number: Number(stall) === 9 ? "WD-A-012" : "WD-A-013",
    month,
    period_start: `${month}-01`,
    period_end: `${month}-28`,
    cutoff: "2026-01-31",
    statement_date: `${month}-28`,
    rows: [{ code: "RENT", label: "RENT", ...zero }],
    totals: zero,
    other_details: [],
    invoices: [],
  };
}

const pdf = () => new Blob(["%PDF-1.4 test"], { type: "application/pdf" });
const fileOk = (blob = pdf(), name = "Billing_Statement.pdf") =>
  Promise.resolve({
    data: blob,
    headers: { "content-disposition": `attachment; filename="${name}"` },
  });
const fileFails = (message, status, body) =>
  Promise.reject(
    Object.assign(new Error(message), {
      response: status ? { status, data: new Blob([body]) } : undefined,
    })
  );
const fileRequests = () =>
  mockGets.filter(([url]) => url === "/finance/statements/stall-month-file/");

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
        <SoaPage />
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
const threeEnabled = (host) => ["Print", "PDF", "Excel"].map((t) => !button(host, t).disabled);

beforeEach(() => {
  mockGets.length = 0;
  mockStalls = [{ stall_id: 9, stall_number: "WD-A-012" }];
  mockFile = () => fileOk();
  mockRole = "accounts_receivable";
  tab = { location: { href: "" }, close: jest.fn() };
  window.open = jest.fn(() => tab);
  window.print = jest.fn();
  window.URL.createObjectURL = jest.fn(() => "blob:the-pdf");
  window.URL.revokeObjectURL = jest.fn();
});

afterEach(() => {
  roots.splice(0).forEach((root) => act(() => root.unmount()));
  document.body.innerHTML = "";
});

test("p1 Print sends exactly one request for the statement on the screen, as a PDF, and does not call window.print", async () => {
  const host = await show();
  mockGets.length = 0;
  await click(button(host, "Print"));
  await flush();
  expect(fileRequests()).toEqual([
    [
      "/finance/statements/stall-month-file/",
      expect.objectContaining({ tenant: 5, stall: 9, type: "pdf" }),
    ],
  ]);
  expect(fileRequests()[0][1].month).toMatch(/^\d{4}-\d{2}$/);
  expect(mockGets).toHaveLength(1);
  expect(window.print).not.toHaveBeenCalled();
});

test("p2 the tab is opened in the click, and gets the object URL of exactly that PDF", async () => {
  let answer;
  mockFile = () =>
    new Promise((resolve) => {
      answer = resolve;
    });
  const blob = pdf();
  const host = await show();
  await click(button(host, "Print"));
  expect(window.open).toHaveBeenCalledTimes(1);
  expect(window.open).toHaveBeenCalledWith("", "_blank");
  expect(tab.location.href).toBe("");
  await act(async () => {
    answer({ data: blob, headers: {} });
  });
  await flush();
  expect(window.URL.createObjectURL).toHaveBeenCalledTimes(1);
  expect(window.URL.createObjectURL).toHaveBeenCalledWith(blob);
  expect(tab.location.href).toBe("blob:the-pdf");
  expect(window.URL.revokeObjectURL).not.toHaveBeenCalled();
  expect(tab.close).not.toHaveBeenCalled();
});

test("p3 the second stall and another month on the screen: Print asks for that stall and that month", async () => {
  mockStalls = [
    { stall_id: 9, stall_number: "WD-A-012" },
    { stall_id: 10, stall_number: "WD-A-013" },
  ];
  const host = await show();
  await act(async () => {
    Simulate.change(host.querySelector("input.MuiSelect-nativeInput"), { target: { value: 10 } });
  });
  await act(async () => {
    Simulate.change(host.querySelector('input[type="month"]'), { target: { value: "2026-03" } });
  });
  await click(button(host, "Generate"));
  expect(host.textContent).toContain("WD-A-013");
  mockGets.length = 0;
  await click(button(host, "Print"));
  await flush();
  expect(fileRequests()).toEqual([
    [
      "/finance/statements/stall-month-file/",
      { tenant: 5, stall: 10, month: "2026-03", type: "pdf" },
    ],
  ]);
});

test("p4 the server refuses: its text is on the page, the tab is closed, nothing is printed", async () => {
  mockFile = () =>
    fileFails("Request failed with status code 400", 400, JSON.stringify({ error: NOT_SET_UP }));
  const host = await show();
  await click(button(host, "Print"));
  await flush();
  expect(host.textContent).toContain(NOT_SET_UP);
  expect(tab.close).toHaveBeenCalledTimes(1);
  expect(window.print).not.toHaveBeenCalled();
});

test("p5 the browser blocks the tab: the message is on the page and no file request is sent", async () => {
  window.open = jest.fn(() => null);
  const host = await show();
  mockGets.length = 0;
  await click(button(host, "Print"));
  await flush();
  expect(host.textContent).toContain(
    "Your browser blocked the new tab. Allow pop-ups for this page, or use the PDF button."
  );
  expect(fileRequests()).toHaveLength(0);
  expect(window.print).not.toHaveBeenCalled();
});

test("p6 while the PDF is on its way Print, PDF and Excel are disabled, afterwards all three work again", async () => {
  let answer;
  mockFile = () =>
    new Promise((resolve) => {
      answer = resolve;
    });
  const host = await show();
  expect(threeEnabled(host)).toEqual([true, true, true]);
  await click(button(host, "Print"));
  expect(threeEnabled(host)).toEqual([false, false, false]);
  await act(async () => {
    answer({ data: pdf(), headers: {} });
  });
  await flush();
  expect(threeEnabled(host)).toEqual([true, true, true]);
});

test("p8 the request fails: a message is on the page, the tab is closed, nothing is printed, the buttons work again", async () => {
  const cases = [
    ["no connection", () => fileFails("Network Error"), "Network Error"],
    [
      "500, not JSON",
      () => fileFails("Request failed with status code 500", 500, "<html>oops</html>"),
      "Request failed with status code 500",
    ],
    [
      "404 with the server's text",
      () =>
        fileFails(
          "Request failed with status code 404",
          404,
          JSON.stringify({ error: "tenant not found." })
        ),
      "tenant not found.",
    ],
    [
      "403",
      () =>
        fileFails(
          "Request failed with status code 403",
          403,
          JSON.stringify({ detail: "No permission." })
        ),
      "Request failed with status code 403",
    ],
  ];
  for (const [name, file, text] of cases) {
    mockFile = file;
    tab = { location: { href: "" }, close: jest.fn() };
    window.open = jest.fn(() => tab);
    const host = await show();
    await click(button(host, "Print"));
    await flush();
    expect([name, host.textContent.includes(text)]).toEqual([name, true]);
    expect([name, tab.close.mock.calls.length]).toEqual([name, 1]);
    expect(window.print).not.toHaveBeenCalled();
    expect([name, threeEnabled(host)]).toEqual([name, [true, true, true]]);
    roots.splice(0).forEach((root) => act(() => root.unmount()));
    document.body.innerHTML = "";
  }
});

test("p9 a role without the right sees the page's warning and no Print button", async () => {
  mockRole = "collector";
  const host = await show();
  expect(host.textContent).toContain("You don't have access to SOA reports.");
  expect(button(host, "Print")).toBeUndefined();
});

test("p7 the PDF and the Excel button still download the file with the server's name, and open no tab", async () => {
  const names = [];
  const click0 = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function click() {
    names.push([this.download, this.href]);
  };
  try {
    mockFile = (config) =>
      fileOk(pdf(), config.params.type === "pdf" ? "Billing_Statement.pdf" : "Statement.xlsx");
    const host = await show();
    await click(button(host, "PDF"));
    await click(button(host, "Excel"));
    await flush();
  } finally {
    HTMLAnchorElement.prototype.click = click0;
  }
  expect(names).toEqual([
    ["Billing_Statement.pdf", "blob:the-pdf"],
    ["Statement.xlsx", "blob:the-pdf"],
  ]);
  expect(window.open).not.toHaveBeenCalled();
  expect(window.print).not.toHaveBeenCalled();
});
