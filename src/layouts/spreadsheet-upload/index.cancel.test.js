// BUG-162 (D162-4): Cancel Upload calls the endpoint, saves nothing and clears the screen (N: new behaviour).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import SpreadsheetUpload from "./index";

global.IS_REACT_ACT_ENVIRONMENT = true;

const mockCalls = { inspect: [], cancel: [], commit: [] };
let mockCancelFails = false;

// eslint-disable-next-line react/prop-types
jest.mock("examples/LayoutContainers/DashboardLayout", () => ({ children }) => (
  <div>{children}</div>
));
jest.mock("examples/Navbars/DashboardNavbar", () => () => null);
jest.mock("hooks/useUploadDomains", () => () => ({
  domains: ["monthly_invoice_upload"],
  loading: false,
}));
jest.mock("./components/ImportHistoryTable", () => () => null);
jest.mock("./components/TemplatesDropdown", () => () => null);
jest.mock("./components/ResultsScreen", () => () => null);
// eslint-disable-next-line react/prop-types
jest.mock("./components/FileDropzone", () => ({ onChange }) => (
  <button type="button" onClick={() => onChange({ name: "Invoices_Dec.xlsx" })}>
    pick file
  </button>
));
jest.mock("api/csvImport", () => ({
  getMyUploadMarkets: () =>
    Promise.resolve({ mode: "fixed", market: { code: "ECM", name: "El Camino" } }),
  inspectWorkbook: (file, code) => {
    mockCalls.inspect.push([file.name, code]);
    return Promise.resolve({
      sheets: [
        {
          domain: "monthly_invoice_upload",
          total: 2,
          valid: 2,
          rejected: 0,
          total_amount: "140.25",
          errors: [],
          warnings: [],
        },
      ],
      unrecognized_sheets: [],
    });
  },
  commitWorkbook: (...args) => {
    mockCalls.commit.push(args);
    return Promise.resolve({});
  },
  cancelUpload: (payload) => {
    mockCalls.cancel.push(payload);
    return mockCancelFails
      ? Promise.reject(new Error("offline"))
      : Promise.resolve({ cancelled: true });
  },
}));

const roots = [];
async function open() {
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
  return host;
}
const button = (host, label) =>
  [...host.querySelectorAll("button")].find((b) => b.textContent.includes(label));

beforeEach(() => {
  mockCalls.inspect = [];
  mockCalls.cancel = [];
  mockCalls.commit = [];
  mockCancelFails = false;
});
afterEach(() => {
  roots.splice(0).forEach((r) => act(() => r.unmount()));
  document.body.innerHTML = "";
});

describe("Cancel Upload", () => {
  test("after a check, the review shows the total and both buttons", async () => {
    const host = await open();
    await act(async () => {
      button(host, "pick file").click();
    });
    expect(host.textContent).toContain("₱140.25");
    expect(host.textContent).toContain(
      "This action will affect financial records. Please review before confirming."
    );
    expect(button(host, "Confirm and Import")).toBeTruthy();
    expect(button(host, "Cancel Upload")).toBeTruthy();
  });

  test("Cancel calls the endpoint with the file, market and sheet summary, saves nothing and clears the screen", async () => {
    const host = await open();
    await act(async () => {
      button(host, "pick file").click();
    });
    await act(async () => {
      button(host, "Cancel Upload").click();
    });
    expect(mockCalls.cancel).toEqual([
      {
        fileName: "Invoices_Dec.xlsx",
        marketCode: "ECM",
        sheets: [
          {
            domain: "monthly_invoice_upload",
            total: 2,
            valid: 2,
            rejected: 0,
            total_amount: "140.25",
            errors: [],
            warnings: [],
          },
        ],
      },
    ]);
    expect(mockCalls.commit).toHaveLength(0);
    expect(button(host, "Confirm and Import")).toBeUndefined();
    expect(host.textContent).not.toContain("₱140.25");
  });

  test("the screen is cleared even when the record could not be sent", async () => {
    mockCancelFails = true;
    const host = await open();
    await act(async () => {
      button(host, "pick file").click();
    });
    await act(async () => {
      button(host, "Cancel Upload").click();
    });
    expect(mockCalls.cancel).toHaveLength(1);
    expect(button(host, "Confirm and Import")).toBeUndefined();
  });

  test("checking a file and leaving sends no cancel and saves nothing", async () => {
    const host = await open();
    await act(async () => {
      button(host, "pick file").click();
    });
    expect(mockCalls.cancel).toHaveLength(0);
    expect(mockCalls.commit).toHaveLength(0);
  });
});
