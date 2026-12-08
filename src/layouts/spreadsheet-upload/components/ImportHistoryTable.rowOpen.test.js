// BUG-171 (D171-5): a row of Import History opens that job's details, by mouse or by Enter; Close closes them.
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import ImportHistoryTable from "./ImportHistoryTable";

global.IS_REACT_ACT_ENVIRONMENT = true;

// CRA sets resetMocks: the API mocks are plain functions.
let mockGetImportJobs;
let mockOpened;
jest.mock("api/csvImport", () => ({
  getImportJobs: (...a) => mockGetImportJobs(...a),
  getImportJob: (id) => {
    mockOpened.push(id);
    return Promise.resolve({
      job_id: id,
      filename: `file_${id}.xlsx`,
      domain: "payment",
      market: "ECM",
      status: "COMPLETED",
      total_rows: 3,
      rows_saved: 3,
      rows_rejected: 0,
      rejected_rows: [],
    });
  },
  downloadResultsWorkbook: jest.fn(),
}));

const job = (id, over = {}) => ({
  job_id: id,
  domain: "payment",
  market: "ECM",
  status: "COMPLETED",
  total_rows: 10,
  rows_created: 8,
  rows_updated: 1,
  rows_rejected: 1,
  started_at: "2026-12-01T08:00:00Z",
  filename: `Collections_${id}.xlsx`,
  ...over,
});

const roots = [];
async function render(jobs) {
  mockOpened = [];
  mockGetImportJobs = () => Promise.resolve({ count: jobs.length, results: jobs });
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  await act(async () => {
    root.render(
      <MaterialUIControllerProvider>
        <ThemeProvider theme={theme}>
          <ImportHistoryTable canSeeAll refreshKey={0} />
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

const rows = (host) => [...host.querySelectorAll("tbody tr")];
const dialogText = () => document.body.querySelector('[role="dialog"]')?.textContent || "";

describe("Import History rows (BUG-171)", () => {
  it("clicking a row opens the details of that job (R)", async () => {
    const host = await render([job(7), job(8)]);
    await act(async () => {
      rows(host)[1].click();
    });
    expect(mockOpened).toEqual([8]);
    expect(dialogText()).toContain("Import job #8");
    expect(dialogText()).toContain("file_8.xlsx");
  });

  it("pressing Enter on a focused row opens it; a row is reachable by keyboard (R)", async () => {
    const host = await render([job(7)]);
    const row = rows(host)[0];
    expect(row.getAttribute("tabindex")).toBe("0");
    await act(async () => {
      row.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    });
    expect(mockOpened).toEqual([7]);
    expect(dialogText()).toContain("Import job #7");
  });

  it("Close closes the details (R)", async () => {
    const host = await render([job(7)]);
    await act(async () => {
      rows(host)[0].click();
    });
    expect(dialogText()).toContain("Import job #7");
    const close = [...document.body.querySelectorAll("button")].find(
      (b) => b.textContent === "Close"
    );
    await act(async () => {
      close.click();
    });
    expect(dialogText()).toBe("");
  });

  it("the File column, the other columns and the page control are unchanged (=)", async () => {
    const many = Array.from({ length: 3 }, (_, i) => job(i + 1));
    const host = await render(many);
    const cells = rows(host)[0].querySelectorAll("td");
    expect(cells[1].textContent).toBe("Collections_1.xlsx");
    expect(cells[2].textContent).toBe("payment");
    expect(cells[9].textContent).toBe("1");
    expect(host.querySelector(".MuiPagination-root")).toBeTruthy();
  });
});
