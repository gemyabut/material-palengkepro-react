// BUG-258 (D258): the result after Save shows the reasons of the rejected rows (new test file). f1, f2, f4 and f5 = R (p),
// f3 = "=" (p).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import ResultsScreen from "./ResultsScreen";

global.IS_REACT_ACT_ENVIRONMENT = true;

jest.mock("api/csvImport", () => ({ downloadResultsWorkbook: jest.fn() }));

const roots = [];
function show(result) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => {
    root.render(
      <MaterialUIControllerProvider>
        <ThemeProvider theme={theme}>
          <ResultsScreen
            result={result}
            sourceWasXlsx={false}
            onTryAgain={() => {}}
            onUploadAnother={() => {}}
            onViewHistory={() => {}}
          />
        </ThemeProvider>
      </MaterialUIControllerProvider>
    );
  });
  return host;
}
afterEach(() => {
  roots.splice(0).forEach((r) => act(() => r.unmount()));
  document.body.innerHTML = "";
});

const SHEET = {
  domain: "payment",
  created: 0,
  updated: 0,
  skipped: 0,
  rejected: 1,
  save_mode: "commit",
};
const reasonRows = (host) =>
  [...host.querySelectorAll("tbody tr")]
    .map((tr) => [...tr.querySelectorAll("td")].map((td) => td.textContent))
    .filter((cells) => cells.length === 3);
const reasons = (n, rowOf = (i) => i + 2) =>
  Array.from({ length: n }, (_, i) => ({
    row: rowOf(i),
    field: "_commit",
    message: `reason ${i}`,
  }));
const SENTENCE = "Only the first 50 reasons are listed; a row can have more than one.";

test("f1: a stopped upload shows the plain sentence and the row, field and reason", () => {
  const host = show({
    aborted: true,
    abort_reason: "Chunk at rows 2–2: 1/1 rejected (100.0% > 5%). Import aborted.",
    sheets: [SHEET],
    rejected_rows: [
      { row: 2, field: "_commit", message: "tenant_id T-2 does not match lease_id LSE-1" },
    ],
    rows_rejected: 1,
    reasons_cut: false,
  });
  expect(host.textContent).toContain(
    "Stopped: too many rows were rejected in rows 2–2 (1 of 1, more than 5%)."
  );
  expect(host.textContent).toContain("1 row was rejected.");
  expect(reasonRows(host)).toContainEqual([
    "2",
    "_commit",
    "tenant_id T-2 does not match lease_id LSE-1",
  ]);
});

test("f2: a finished upload with rejected rows shows the reasons", () => {
  const host = show({
    aborted: false,
    overall_acceptance_rate: 98,
    sheets: [{ ...SHEET, created: 40, rejected: 2 }],
    rejected_rows: reasons(2),
    rows_rejected: 2,
    reasons_cut: false,
  });
  expect(host.textContent).toContain("2 rows were rejected.");
  expect(reasonRows(host)).toEqual([
    ["2", "_commit", "reason 0"],
    ["3", "_commit", "reason 1"],
  ]);
  expect(host.textContent).not.toContain("first 50 reasons");
});

test.each([
  ["no rejected rows", { rejected_rows: [], rows_rejected: 0, reasons_cut: false }],
  ["a result without the new fields (an older backend)", {}],
])("f3: %s: no table, today's text", (_label, extra) => {
  const host = show({
    aborted: false,
    overall_acceptance_rate: 100,
    sheets: [{ ...SHEET, created: 3, rejected: 0 }],
    ...extra,
  });
  expect(host.textContent).toContain("Import complete.");
  expect(host.textContent).not.toContain("rejected.");
  expect(reasonRows(host)).toEqual([]);
});

test.each([
  ["60 rows / 50 reasons listed", 60, 50, (i) => i + 2],
  ["30 rows / 50 listed of 60", 30, 50, (i) => Math.floor(i / 2) + 2],
])("f4: the cut list, %s", (_label, rows, listed, rowOf) => {
  const host = show({
    aborted: true,
    abort_reason: "Chunk at rows 2–61: 60/60 rejected (100.0% > 5%). Import aborted.",
    sheets: [{ ...SHEET, rejected: rows }],
    rejected_rows: reasons(listed, rowOf),
    rows_rejected: rows,
    reasons_cut: true,
  });
  expect(host.textContent).toContain(`${rows} rows were rejected.`);
  expect(host.textContent).toContain(SENTENCE);
  expect(host.textContent).not.toContain("50 of");
  expect(reasonRows(host)).toHaveLength(50);
});

test("f5: one row with three reasons: '1 row was rejected.', three lines, no 'first 50 reasons' sentence", () => {
  const host = show({
    aborted: false,
    overall_acceptance_rate: 95,
    sheets: [{ ...SHEET, rejected: 1 }],
    rejected_rows: [
      { row: 2, field: "payment_date", message: "not a date" },
      { row: 2, field: "method", message: "unknown method" },
      { row: 2, field: "total_amount", message: "not a number" },
    ],
    rows_rejected: 1,
    reasons_cut: false,
  });
  expect(host.textContent).toContain("1 row was rejected.");
  expect(reasonRows(host)).toHaveLength(3);
  expect(host.textContent).not.toContain("first 50 reasons");
});
