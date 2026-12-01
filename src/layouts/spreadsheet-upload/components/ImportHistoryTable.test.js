// BUG-161 (Heart MDU-042): Import History shows each job's file name in a "File" column.
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import ImportHistoryTable from "./ImportHistoryTable";

global.IS_REACT_ACT_ENVIRONMENT = true;

// CRA sets resetMocks, which would blank jest.fn() implementations: the API mock is a plain function.
let mockGetImportJobs;
jest.mock("api/csvImport", () => ({ getImportJobs: (...args) => mockGetImportJobs(...args) }));

const job = (over = {}) => ({
  job_id: 1,
  domain: "payment",
  market: "ECM",
  status: "COMPLETED",
  total_rows: 10,
  rows_created: 8,
  rows_updated: 1,
  rows_rejected: 1,
  started_at: "2026-12-01T08:00:00Z",
  filename: "Collections_ECM_Dec.xlsx",
  ...over,
});

async function render(getJobs) {
  mockGetImportJobs = getJobs;
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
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

const withJobs = (jobs) => () => Promise.resolve({ count: jobs.length, results: jobs });
const fileCellOf = (host, rowIndex) =>
  host.querySelectorAll("tbody tr")[rowIndex].querySelectorAll("td")[1];

afterEach(() => {
  document.body.innerHTML = "";
});

describe("ImportHistoryTable File column (BUG-161)", () => {
  it("shows the file name", async () => {
    const host = await render(withJobs([job()]));
    expect([...host.querySelectorAll("thead th")].map((th) => th.textContent)[1]).toBe("File");
    expect(fileCellOf(host, 0).textContent).toBe("Collections_ECM_Dec.xlsx");
  });

  it("gives a long name its full text as hover text", async () => {
    const long = `${"Very_Long_Collections_Workbook_".repeat(6)}.xlsx`;
    const host = await render(withJobs([job({ filename: long })]));
    const cell = fileCellOf(host, 0);
    expect(cell.getAttribute("title")).toBe(long);
    expect(cell.textContent).toBe(long);
  });

  it.each([
    ["empty", { filename: "" }],
    ["null", { filename: null }],
    ["missing", { filename: undefined }],
    ["blank", { filename: "   " }],
  ])("shows a dash for an %s file name", async (_label, over) => {
    const host = await render(withJobs([job(over)]));
    const cell = fileCellOf(host, 0);
    expect(cell.textContent).toBe("—");
    expect(cell.hasAttribute("title")).toBe(false);
  });

  it("shows HTML-like text literally and creates no element from it", async () => {
    const name = "<b>x</b>.xlsx";
    const host = await render(withJobs([job({ filename: name })]));
    const cell = fileCellOf(host, 0);
    expect(cell.textContent).toBe(name);
    expect(cell.getAttribute("title")).toBe(name);
    expect(host.querySelector("tbody b")).toBeNull();
    expect(cell.children.length).toBe(0);
    expect(host.querySelector("tbody a")).toBeNull(); // no link
  });

  it("keeps the header and every body row at 10 cells", async () => {
    const host = await render(
      withJobs([job(), job({ job_id: 2, filename: "" }), job({ job_id: 3, filename: null })])
    );
    expect(host.querySelectorAll("thead th").length).toBe(10);
    const rows = host.querySelectorAll("tbody tr");
    expect(rows.length).toBe(3);
    rows.forEach((row) => expect(row.querySelectorAll("td").length).toBe(10));
    expect(host.querySelector("[colspan]")).toBeNull();
  });

  it("still shows Loading... while the request is pending", async () => {
    const host = await render(() => new Promise(() => {}));
    expect(host.textContent).toContain("Loading...");
    expect(host.querySelector("table")).toBeNull();
  });

  it("still shows 'No imports yet.' for an empty list", async () => {
    const host = await render(withJobs([]));
    expect(host.textContent).toContain("No imports yet.");
    expect(host.querySelector("table")).toBeNull();
  });

  it("still shows 'No imports yet.' when the request fails", async () => {
    const host = await render(() => Promise.reject(new Error("boom")));
    expect(host.textContent).toContain("No imports yet.");
    expect(host.querySelector("table")).toBeNull();
  });
});
