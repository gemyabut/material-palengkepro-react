// BUG-151 Part 1: the upload screen shows the panel and the option only to the four roles, and sends the flag only
// with All or nothing (N: new behaviour).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import SpreadsheetUpload from "./index";

global.IS_REACT_ACT_ENVIRONMENT = true;

const mockCommits = [];
// eslint-disable-next-line react/prop-types
jest.mock("examples/LayoutContainers/DashboardLayout", () => ({ children }) => (
  <div>{children}</div>
));
jest.mock("examples/Navbars/DashboardNavbar", () => () => null);
jest.mock("hooks/useUploadDomains", () => () => ({ domains: ["payment"], loading: false }));
jest.mock("./components/ImportHistoryTable", () => () => null);
jest.mock("./components/TemplatesDropdown", () => () => null);
jest.mock("./components/ResultsScreen", () => () => null);
jest.mock(
  "./components/FileDropzone",
  () =>
    (
      { onChange } // eslint-disable-line react/prop-types
    ) =>
      (
        <button type="button" onClick={() => onChange({ name: "Payments.xlsx" })}>
          pick file
        </button>
      )
);
jest.mock("api/csvImport", () => ({
  getMyUploadMarkets: () =>
    Promise.resolve({ mode: "fixed", market: { code: "ECM", name: "El Camino" } }),
  inspectWorkbook: () =>
    Promise.resolve({
      sheets: [{ domain: "payment", total: 1, valid: 1, rejected: 0, errors: [], warnings: [] }],
      unrecognized_sheets: [],
    }),
  commitWorkbook: (file, options) => {
    mockCommits.push(options);
    return Promise.resolve({});
  },
  cancelUpload: () => Promise.resolve({}),
  previewHistoricalPosting: () =>
    Promise.resolve({ count: 0, total: "0.00", window: ["", ""], payments: [] }),
  confirmHistoricalPosting: () => Promise.resolve({}),
}));

function tokenFor(role) {
  const part = (o) => btoa(JSON.stringify(o)).replace(/=+$/, "");
  return `${part({ alg: "none" })}.${part({ role })}.sig`;
}

const roots = [];
async function open(role) {
  localStorage.setItem("access_token", tokenFor(role));
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  await act(async () => {
    root.render(
      <MaterialUIControllerProvider>
        <ThemeProvider theme={theme}>
          <SpreadsheetUpload />
        </ThemeProvider>
      </MaterialUIControllerProvider>
    );
  });
  await act(async () => {
    [...host.querySelectorAll("button")].find((b) => b.textContent.includes("pick file")).click();
  });
  return host;
}
const button = (host, label) =>
  [...host.querySelectorAll("button")].find((b) => b.textContent.includes(label));

beforeEach(() => {
  mockCommits.length = 0;
});
afterEach(() => {
  roots.splice(0).forEach((r) => act(() => r.unmount()));
  document.body.innerHTML = "";
  localStorage.clear();
});

describe("historical posting on the upload screen", () => {
  test("an Accounts Receivable user sees the panel and the option", async () => {
    const host = await open("accounts_receivable");
    expect(host.querySelector('[data-testid="historical-panel"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="historical-option"]')).not.toBeNull();
  });

  test("a collector sees neither", async () => {
    const host = await open("collector");
    expect(host.querySelector('[data-testid="historical-panel"]')).toBeNull();
    expect(host.querySelector('[data-testid="historical-option"]')).toBeNull();
  });

  test("the option is sent only with All or nothing", async () => {
    const host = await open("finance_head");
    const box = () => host.querySelector('[data-testid="historical-option"] input');
    expect(box().disabled).toBe(true);
    const radio = [...host.querySelectorAll('input[type="radio"]')].find(
      (r) => r.value === "all_or_nothing"
    );
    await act(async () => {
      radio.click();
    });
    expect(box().disabled).toBe(false);
    await act(async () => {
      box().click();
    });
    await act(async () => {
      button(host, "Confirm and Import").click();
    });
    expect(mockCommits[0].postHistorical).toBe(true);
  });

  test("an ordinary save sends no historical flag", async () => {
    const host = await open("executive");
    await act(async () => {
      button(host, "Confirm and Import").click();
    });
    expect(mockCommits[0].postHistorical).toBe(false);
  });
});
