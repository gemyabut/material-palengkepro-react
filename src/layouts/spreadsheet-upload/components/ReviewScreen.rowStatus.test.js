// BUG-162 part B (D162-1, D162-2): a row table with a status per row, a filter and a count per status (N).
import { act, Simulate } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import ReviewScreen from "./ReviewScreen";

global.IS_REACT_ACT_ENVIRONMENT = true;

const SHEET = {
  domain: "payment",
  total: 5,
  valid: 4,
  rejected: 1,
  skipped: 0,
  errors: [],
  warnings: [],
  rows_cut: false,
  status_counts: { Error: 1, Duplicate: 2, Warning: 1, Valid: 1 },
  rows: [
    { row: 2, status: "Error", reason: "receipt_number: already used" },
    { row: 3, status: "Duplicate", reason: "already saved (PAY-0007)" },
    { row: 4, status: "Duplicate", reason: "same as row 5" },
    { row: 5, status: "Warning", reason: "charge_period: not a month" },
    { row: 6, status: "Valid", reason: "" },
  ],
};

const roots = [];
function show(sheet) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => {
    root.render(
      <MaterialUIControllerProvider>
        <ThemeProvider theme={theme}>
          <ReviewScreen
            inspectResult={{ sheets: [sheet], unrecognized_sheets: [] }}
            perSheetActions={{}}
            onActionChange={() => {}}
            onAttachmentChange={() => {}}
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

const rowsShown = (host) =>
  [...host.querySelectorAll('[data-testid="row-status"] tbody tr')].map((tr) =>
    [...tr.querySelectorAll("td")].map((td) => td.textContent)
  );
const chip = (host, name) => host.querySelector(`[data-filter="${name}"]`);

test("every row is listed with its status and reason, and each filter has its count", () => {
  const host = show(SHEET);
  expect(rowsShown(host)).toHaveLength(5);
  expect(rowsShown(host)[1]).toEqual(["3", "Duplicate", "already saved (PAY-0007)"]);
  expect(chip(host, "All").textContent).toBe("All: 5");
  expect(chip(host, "Error").textContent).toBe("Error: 1");
  expect(chip(host, "Duplicate").textContent).toBe("Duplicate: 2");
  expect(chip(host, "Warning").textContent).toBe("Warning: 1");
  expect(chip(host, "Valid").textContent).toBe("Valid: 1");
});

test("a filter shows only the rows of that status, and All brings them back", () => {
  const host = show(SHEET);
  act(() => Simulate.click(chip(host, "Duplicate")));
  expect(rowsShown(host).map((r) => r[0])).toEqual(["3", "4"]);
  act(() => Simulate.click(chip(host, "Warning")));
  expect(rowsShown(host)).toEqual([["5", "Warning", "charge_period: not a month"]]);
  act(() => Simulate.click(chip(host, "All")));
  expect(rowsShown(host)).toHaveLength(5);
});

test("a sheet without a row list shows no table", () => {
  const { rows, status_counts: counts, ...bare } = SHEET; // eslint-disable-line no-unused-vars
  expect(show(bare).querySelector('[data-testid="row-status"]')).toBeNull();
});

test("says when only the first rows are listed", () => {
  const host = show({ ...SHEET, rows_cut: true });
  expect(host.querySelector('[data-testid="row-status"]').textContent).toContain(
    "Rows — the first ones only"
  );
});
