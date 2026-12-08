// BUG-171 (D171-5, D171-6): the details of one import job (N: tests the new component).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import ImportJobDetails, { saveModeText, statusText } from "./ImportJobDetails";

global.IS_REACT_ACT_ENVIRONMENT = true;

let mockJob;
let mockDownloaded;
jest.mock("api/csvImport", () => ({
  getImportJob: () =>
    mockJob instanceof Error ? Promise.reject(mockJob) : Promise.resolve(mockJob),
  downloadResultsWorkbook: (id) => {
    mockDownloaded.push(id);
    return Promise.resolve();
  },
}));

const JOB = {
  job_id: 41,
  filename: "Payments_Dec.xlsx",
  domain: "payment",
  market: "ECM",
  uploader: "Ana Cruz",
  started_at: "2026-12-01T08:00:00Z",
  completed_at: "2026-12-01T08:01:00Z",
  status: "ABORTED",
  save_mode: "all_or_nothing",
  check_only: false,
  abort_reason: "all_or_nothing: 1 row(s) rejected across the workbook. Entire import rolled back.",
  total_rows: 20,
  rows_saved: 0,
  rows_rejected: 1,
  rejected_rows: [{ row: 5, field: "_commit", message: "Tenant 'TEN-9' not found in market ECM" }],
  rejected_rows_cut: false,
  can_download_results: true,
};

const roots = [];
async function open(job) {
  mockJob = job;
  mockDownloaded = [];
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  await act(async () => {
    root.render(
      <MaterialUIControllerProvider>
        <ThemeProvider theme={theme}>
          <ImportJobDetails jobId={41} onClose={() => {}} />
        </ThemeProvider>
      </MaterialUIControllerProvider>
    );
  });
}
afterEach(() => {
  act(() => roots.splice(0).forEach((r) => r.unmount()));
  document.body.innerHTML = "";
});
const text = () => document.body.querySelector('[role="dialog"]')?.textContent || "";
const button = (label) =>
  [...document.body.querySelectorAll("button")].find((b) => b.textContent === label);

describe("ImportJobDetails", () => {
  it("shows the file, type, market, uploader, times, save mode, status with its reason, and the counts", async () => {
    await open(JOB);
    const t = text();
    ["Import job #41", "Payments_Dec.xlsx", "payment", "ECM", "Ana Cruz", "All or nothing"].forEach(
      (s) => expect(t).toContain(s)
    );
    expect(t).toContain(
      "Stopped: 1 row(s) were rejected, so the whole upload was rolled back. Nothing was saved."
    );
    expect(t).toMatch(/Rows in the file:\s*20.*Saved:\s*0.*Rejected:\s*1/);
  });

  it("lists each rejected row with its row, field and reason as plain text; no note when not cut", async () => {
    await open(JOB);
    const cells = [...document.body.querySelectorAll("tbody td")].map((c) => c.textContent);
    expect(cells).toEqual(["5", "_commit", "Tenant 'TEN-9' not found in market ECM"]);
    expect(text()).not.toContain("Showing the first");
  });

  it("says when the list is cut", async () => {
    await open({ ...JOB, rows_rejected: 60, rejected_rows_cut: true });
    expect(text()).toContain("Showing the first 1 of 60 rejected rows.");
  });

  it("an old job says the save mode is not recorded; a check-only job says nothing was saved", async () => {
    await open({
      ...JOB,
      save_mode: null,
      check_only: null,
      status: "COMPLETED",
      abort_reason: "",
    });
    expect(text()).toContain("Save mode: not recorded");
    expect(saveModeText({ save_mode: null, check_only: null })).toBe("Save mode: not recorded");
    expect(saveModeText({ check_only: true, save_mode: "commit" })).toBe(
      "Check only, nothing saved"
    );
    expect(statusText({ status: "COMPLETED", check_only: true })).toBe(
      "Check finished. Nothing was saved."
    );
    expect(statusText({ status: "COMPLETED", save_mode: "commit", check_only: false })).toBe(
      "Finished"
    );
    expect(
      statusText({ status: "ABORTED", save_mode: "commit", abort_reason: "Chunk 1: 1/1 rejected." })
    ).toBe("Stopped. Reason: Chunk 1: 1/1 rejected.");
    expect(statusText({ status: "RUNNING" })).toBe("Still running");
  });

  it("shows Download results workbook only when the server says this user may, and downloads that job", async () => {
    await open(JOB);
    expect(button("Download results workbook")).toBeTruthy();
    await act(async () => {
      button("Download results workbook").click();
    });
    expect(mockDownloaded).toEqual([41]);
  });

  it("has no download button when not allowed", async () => {
    await open({ ...JOB, can_download_results: false });
    expect(button("Download results workbook")).toBeUndefined();
    expect(button("Close")).toBeTruthy();
  });

  it("shows an error when the job can't be loaded", async () => {
    await open(new Error("Network down"));
    expect(text()).toContain("Network down");
  });

  it("shows a loading bar before the job arrives", async () => {
    mockJob = new Promise(() => {});
    mockDownloaded = [];
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    roots.push(root);
    // a job that never arrives: the progress bar shows
    await act(async () => {
      root.render(
        <MaterialUIControllerProvider>
          <ThemeProvider theme={theme}>
            <ImportJobDetails jobId={41} onClose={() => {}} />
          </ThemeProvider>
        </MaterialUIControllerProvider>
      );
    });
    expect(document.body.querySelector('[role="progressbar"]')).toBeTruthy();
  });

  describe("the stop reason in plain words (F2)", () => {
    const CHUNK = "Chunk at rows 2–22: 21/21 rejected (100.0% > 5%). Import aborted.";
    const WHOLE =
      "all_or_nothing: 3 row(s) rejected across the workbook. Entire import rolled back.";
    const aborted = (abort_reason, save_mode) =>
      statusText({ status: "ABORTED", abort_reason, save_mode });

    it("the 5% stop names the rows and the counts", () => {
      expect(aborted(CHUNK, "commit")).toBe(
        "Stopped: too many rows were rejected in rows 2–22 (21 of 21, more than 5%)."
      );
    });

    it("the whole-upload stop says the rollback once and, for all-or-nothing, that nothing was saved once", () => {
      expect(aborted(WHOLE, "all_or_nothing")).toBe(
        "Stopped: 3 row(s) were rejected, so the whole upload was rolled back. Nothing was saved."
      );
    });

    it("the 5% stop in an all-or-nothing upload adds 'Nothing was saved.' once", () => {
      expect(aborted(CHUNK, "all_or_nothing")).toBe(
        "Stopped: too many rows were rejected in rows 2–22 (21 of 21, more than 5%). Nothing was saved."
      );
    });

    it("any other text is shown as the reason; no text says none was recorded", () => {
      expect(aborted("Something else broke", "commit")).toBe(
        "Stopped. Reason: Something else broke"
      );
      expect(aborted("Something else broke", "all_or_nothing")).toBe(
        "Stopped. Reason: Something else broke Nothing was saved."
      );
      expect(aborted("", "commit")).toBe("Stopped. No reason was recorded.");
      expect(aborted(undefined, undefined)).toBe("Stopped. No reason was recorded.");
    });

    it("no sentence appears twice and the engine words are gone", () => {
      [aborted(CHUNK, "all_or_nothing"), aborted(WHOLE, "all_or_nothing")].forEach((t) => {
        const sentences = t.split(/(?<=\.)\s+/);
        expect(new Set(sentences).size).toBe(sentences.length);
        expect(t).not.toContain("all_or_nothing:");
        expect(t).not.toContain("Import aborted");
        expect(t.match(/rolled back/g) || []).toHaveLength(t.includes("whole upload") ? 1 : 0);
      });
    });
  });
});
